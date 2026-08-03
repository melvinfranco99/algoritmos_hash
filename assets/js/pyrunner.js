/**
 * pyrunner.js — construye bloques de código Python con resaltado, botón de
 * copiar y ejecución en vivo mediante Pyodide (cargado perezosamente desde su
 * CDN oficial la primera vez que se pulsa "Ejecutar"). Un único intérprete
 * Pyodide se comparte entre todos los bloques de la página.
 */
window.PyRunner = (function () {
  "use strict";

  const PYODIDE_CDN = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";
  let pyodidePromise = null;
  let activeOutputEl = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error("No se pudo cargar Pyodide (¿sin conexión?)"));
      document.head.appendChild(s);
    });
  }

  async function getPyodide() {
    if (!pyodidePromise) {
      pyodidePromise = (async () => {
        await loadScript(PYODIDE_CDN);
        const py = await loadPyodide({ indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/" });
        py.setStdout({ batched: (msg) => { if (activeOutputEl) appendOut(activeOutputEl, msg, false); } });
        py.setStderr({ batched: (msg) => { if (activeOutputEl) appendOut(activeOutputEl, msg, true); } });
        return py;
      })();
    }
    return pyodidePromise;
  }

  function appendOut(outEl, msg, isErr) {
    const span = document.createElement("div");
    if (isErr) span.className = "stderr";
    span.textContent = msg;
    outEl.appendChild(span);
    outEl.scrollTop = outEl.scrollHeight;
  }

  function el(tag, attrs, children) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === "class") e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (children || []).forEach((c) => e.appendChild(typeof c === "string" ? document.createTextNode(c) : c));
    return e;
  }

  /**
   * Construye un bloque de código dentro de `container`.
   * opts: { title, code, runnable=true }
   */
  function codeBlock(container, opts) {
    const block = el("div", { class: "code-block" });
    const head = el("div", { class: "code-head" }, [
      el("span", {}, [opts.title || "python"]),
      (() => { const b = el("button", { class: "copy-btn" }, ["Copiar"]); return b; })(),
    ]);
    block.appendChild(head);

    const pre = el("pre");
    const code = el("code", { class: "language-python" });
    code.textContent = opts.code.trim();
    pre.appendChild(code);
    block.appendChild(pre);

    const copyBtn = head.querySelector(".copy-btn");
    copyBtn.addEventListener("click", () => {
      navigator.clipboard.writeText(opts.code.trim()).then(() => {
        const old = copyBtn.textContent;
        copyBtn.textContent = "¡Copiado!";
        setTimeout(() => (copyBtn.textContent = old), 1500);
      });
    });

    if (opts.runnable !== false) {
      const runBtn = el("button", { class: "run-btn" }, ["▶ Ejecutar en el navegador"]);
      const hint = el("span", { class: "run-hint" }, ["1ª vez: descarga Pyodide (~10-20 MB), necesita internet"]);
      const runRow = el("div", { class: "run-row" }, [runBtn, hint]);
      block.appendChild(runRow);

      const out = el("pre", { class: "py-output" });
      block.appendChild(out);

      runBtn.addEventListener("click", async () => {
        runBtn.disabled = true;
        out.classList.add("show");
        out.innerHTML = "";
        const loadingMsg = pyodidePromise ? "Ejecutando…" : "Cargando Pyodide (puede tardar unos segundos)…";
        appendOut(out, loadingMsg, false);
        try {
          const py = await getPyodide();
          out.innerHTML = "";
          activeOutputEl = out;
          await py.runPythonAsync(opts.code);
        } catch (err) {
          appendOut(out, String(err), true);
        } finally {
          activeOutputEl = null;
          runBtn.disabled = false;
        }
      });
    }

    container.appendChild(block);
    if (window.hljs) window.hljs.highlightElement(code);
    return block;
  }

  return { codeBlock, getPyodide };
})();
