/**
 * widgets.js — componentes interactivos reutilizables en todas las páginas:
 * HashPlayground, BitGrid, MiningGame, BruteForceGame, BirthdayGame y
 * pequeñas ayudas de gráficos SVG (barras, líneas en escala log).
 * Depende de hashutils.js (ya cargado) y opcionalmente de bruteforce.worker.js.
 */
(function () {
  "use strict";

  const H = window.HashUtils;

  function el(tag, attrs, children) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === "class") e.className = attrs[k];
      else if (k === "html") e.innerHTML = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (children || []).forEach((c) => e.appendChild(typeof c === "string" ? document.createTextNode(c) : c));
    return e;
  }

  function fmtNum(n) {
    return n.toLocaleString("es-ES", { maximumFractionDigits: 0 });
  }

  function debounce(fn, ms) {
    let t;
    return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  }

  /* ================= HashPlayground ================= */
  function HashPlayground(container, opts) {
    opts = opts || {};
    const algos = opts.algos || H.ALGORITHMS;
    const initial = opts.initial !== undefined ? opts.initial : "Hola mundo";

    container.classList.add("playground");
    const ta = el("textarea", { rows: opts.rows || 2, placeholder: "Escribe un texto..." });
    ta.value = initial;
    container.appendChild(el("label", { html: "<b>Entrada</b> (cámbiala y observa cómo cambia cada hash)" }));
    container.appendChild(ta);

    const rows = {};
    algos.forEach((a) => {
      const out = el("span", { class: "hash-out" }, ["calculando…"]);
      const row = el("div", { class: "hash-row" }, [
        el("span", { class: "algo-badge badge-" + a.id }, [a.label]),
        out,
      ]);
      container.appendChild(row);
      rows[a.id] = out;
    });

    let prevHashes = {};

    function renderDiff(el_, hex, prevHex) {
      if (!prevHex || prevHex.length !== hex.length) { el_.textContent = hex; return; }
      el_.innerHTML = "";
      for (let i = 0; i < hex.length; i++) {
        if (hex[i] !== prevHex[i]) {
          el_.appendChild(el("b", { class: "bitflip" }, [hex[i]]));
        } else {
          el_.appendChild(document.createTextNode(hex[i]));
        }
      }
    }

    async function recompute() {
      const text = ta.value;
      for (const a of algos) {
        const hex = await a.fn(text);
        renderDiff(rows[a.id], hex, prevHashes[a.id]);
        prevHashes[a.id] = hex;
      }
    }

    ta.addEventListener("input", debounce(recompute, 120));
    recompute();
    return { recompute, textarea: ta };
  }

  /* ================= BitGrid (visual de avalancha) ================= */
  function bitsOf(hex) { return H.hexToBinary(hex); }

  function renderBitGrid(container, hexA, hexB) {
    container.innerHTML = "";
    const a = bitsOf(hexA);
    const b = hexB ? bitsOf(hexB) : null;
    const grid = el("div", { class: "bitgrid" });
    for (let i = 0; i < a.length; i++) {
      const on = a[i] === "1";
      const flipped = b && b[i] !== a[i];
      grid.appendChild(el("div", { class: "bit" + (on ? " on" : "") + (flipped ? " flipped" : "") }));
    }
    container.appendChild(grid);
    if (b) {
      let diff = 0;
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
      return { diff, total: a.length, pct: (100 * diff / a.length) };
    }
    return { diff: 0, total: a.length, pct: 0 };
  }

  /* AvalancheCompare: dos inputs (base / modificado) comparando los 5 algoritmos con BitGrid */
  function AvalancheCompare(container, opts) {
    opts = opts || {};
    const algos = opts.algos || H.ALGORITHMS;
    const wrap = el("div", { class: "playground" });
    const baseInput = el("input", { type: "text", value: opts.base || "Hola Mundo 2026" });
    const modInput = el("input", { type: "text", value: opts.modified || "Hola Mundo 2027" });
    wrap.appendChild(el("label", { html: "<b>Mensaje original</b>" }));
    wrap.appendChild(baseInput);
    wrap.appendChild(el("label", { html: "<b>Mensaje modificado</b> (cambia un solo carácter)", style: "margin-top:.6rem;display:block" }));
    wrap.appendChild(modInput);
    container.appendChild(wrap);

    const results = el("div", { class: "grid-2" });
    container.appendChild(results);

    async function recompute() {
      results.innerHTML = "";
      for (const a of algos) {
        const [hexA, hexB] = await Promise.all([a.fn(baseInput.value), a.fn(modInput.value)]);
        const card = el("div", { class: "card" });
        const color = getComputedStyle(document.documentElement).getPropertyValue(a.colorVar).trim();
        card.appendChild(el("div", { class: "algo-badge badge-" + a.id, style: "margin-bottom:.5rem" }, [a.label]));
        const gridHolder = el("div");
        card.appendChild(gridHolder);
        const stats = renderBitGrid(gridHolder, hexA, hexB);
        card.appendChild(el("div", { class: "meter", style: "margin-top:.5rem" }, [
          el("span", { style: `width:${stats.pct}%;background:${color}` }),
        ]));
        card.appendChild(el("p", { style: "margin:.4rem 0 0;font-size:.85rem;color:var(--text-secondary)" }, [
          `${stats.diff} de ${stats.total} bits cambiaron (${stats.pct.toFixed(1)} %)`,
        ]));
        results.appendChild(card);
      }
    }
    baseInput.addEventListener("input", debounce(recompute, 150));
    modInput.addEventListener("input", debounce(recompute, 150));
    recompute();
    return { recompute };
  }

  /* ================= Worker helper ================= */
  function makeWorker() {
    return new Worker("assets/js/bruteforce.worker.js");
  }

  function humanTime(seconds) {
    if (!isFinite(seconds)) return "∞";
    const units = [
      ["siglos", 100 * 365.25 * 24 * 3600],
      ["años", 365.25 * 24 * 3600],
      ["días", 24 * 3600],
      ["horas", 3600],
      ["minutos", 60],
      ["segundos", 1],
    ];
    if (seconds < 0.001) return (seconds * 1e6).toFixed(1) + " µs";
    if (seconds < 1) return (seconds * 1000).toFixed(1) + " ms";
    for (const [name, size] of units) {
      if (seconds >= size) {
        const v = seconds / size;
        if (v > 1e15) return v.toExponential(2) + " " + name;
        return fmtNum(Math.round(v * 10) / 10) + " " + name;
      }
    }
    return seconds.toFixed(1) + " s";
  }

  /* ================= MiningGame ================= */
  function MiningGame(container, opts) {
    opts = opts || {};
    const algo = opts.algo || "sha256";
    const wrap = el("div", { class: "playground" });
    const prefixInput = el("input", { type: "text", value: opts.prefix || "bloque-numero-" });
    const diffSelect = el("select", { class: "btn" });
    [1, 2, 3, 4, 5].forEach((z) => diffSelect.appendChild(el("option", { value: z }, [`${z} cero(s) hex — dificultad ${Math.pow(16, z).toLocaleString("es-ES")}`])));
    diffSelect.value = opts.zeros || 4;

    wrap.appendChild(el("label", { html: "<b>Prefijo del bloque</b>" }));
    wrap.appendChild(prefixInput);
    const row = el("div", { style: "display:flex;gap:.6rem;align-items:center;margin-top:.6rem;flex-wrap:wrap" });
    row.appendChild(diffSelect);
    const startBtn = el("button", { class: "btn primary" }, ["⛏️ Empezar a minar"]);
    const stopBtn = el("button", { class: "btn" }, ["Detener"]);
    stopBtn.disabled = true;
    row.appendChild(startBtn);
    row.appendChild(stopBtn);
    wrap.appendChild(row);

    const stats = el("div", { class: "stat-row", style: "margin-top:1rem" });
    const tAttempts = el("div", { class: "stat-value" }, ["0"]);
    const tRate = el("div", { class: "stat-value" }, ["0"]);
    const tTime = el("div", { class: "stat-value" }, ["0 s"]);
    [["Intentos", tAttempts], ["Hashes/seg", tRate], ["Tiempo", tTime]].forEach(([label, val]) => {
      stats.appendChild(el("div", { class: "stat-tile" }, [val, el("div", { class: "stat-label" }, [label])]));
    });
    wrap.appendChild(stats);

    const result = el("div");
    wrap.appendChild(result);
    container.appendChild(wrap);

    let worker = null;
    startBtn.addEventListener("click", () => {
      result.innerHTML = "";
      startBtn.disabled = true;
      stopBtn.disabled = false;
      worker = makeWorker();
      worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === "progress") {
          tAttempts.textContent = fmtNum(m.attempts);
          tRate.textContent = fmtNum(Math.round(m.rate));
          tTime.textContent = (m.elapsedMs / 1000).toFixed(1) + " s";
        } else if (m.type === "found") {
          tAttempts.textContent = fmtNum(m.attempts);
          tTime.textContent = (m.elapsedMs / 1000).toFixed(1) + " s";
          result.innerHTML = "";
          result.appendChild(el("div", { class: "callout good" }, [
            el("span", { class: "label" }, ["¡Bloque minado!"]),
            el("p", { style: "margin:0;font-family:var(--font-mono);word-break:break-all" }, [
              `entrada: ${m.candidate}`,
            ]),
            el("p", { style: "margin:.3rem 0 0;font-family:var(--font-mono);word-break:break-all" }, [
              `hash: ${m.hash}`,
            ]),
          ]));
          startBtn.disabled = false;
          stopBtn.disabled = true;
          worker.terminate();
        } else if (m.type === "stopped") {
          startBtn.disabled = false;
          stopBtn.disabled = true;
        }
      };
      worker.postMessage({ type: "mine", algo, prefix: prefixInput.value, zeros: Number(diffSelect.value) });
    });
    stopBtn.addEventListener("click", () => {
      if (worker) worker.postMessage({ type: "stop" });
      startBtn.disabled = false;
      stopBtn.disabled = true;
    });
  }

  /* ================= BruteForceGame (preimagen contrarreloj) ================= */
  function BruteForceGame(container, opts) {
    opts = opts || {};
    const algo = opts.algo || "sha256";
    const wrap = el("div", { class: "playground" });

    const bitsSelect = el("select", { class: "btn" });
    [12, 16, 20, 24].forEach((b) => bitsSelect.appendChild(el("option", { value: b }, [`${b} bits (espacio de ${Math.pow(2, b).toLocaleString("es-ES")})`])));
    bitsSelect.value = opts.bits || 16;

    wrap.appendChild(el("p", { class: "lede", style: "margin-top:0" }, [
      "Se genera un hash secreto truncado a N bits. Tu ordenador (en un hilo aparte) intentará encontrar CUALQUIER texto cuyo hash coincida — eso es un ataque de preimagen por fuerza bruta.",
    ]));
    const row = el("div", { style: "display:flex;gap:.6rem;align-items:center;flex-wrap:wrap" });
    row.appendChild(bitsSelect);
    const startBtn = el("button", { class: "btn primary" }, ["🎯 Generar reto y buscar"]);
    const stopBtn = el("button", { class: "btn" }, ["Detener"]);
    stopBtn.disabled = true;
    row.appendChild(startBtn);
    row.appendChild(stopBtn);
    wrap.appendChild(row);

    const targetLine = el("p", { style: "font-family:var(--font-mono);margin:.8rem 0 0" }, [""]);
    wrap.appendChild(targetLine);

    const stats = el("div", { class: "stat-row" });
    const tAttempts = el("div", { class: "stat-value" }, ["0"]);
    const tRate = el("div", { class: "stat-value" }, ["0"]);
    const tTime = el("div", { class: "stat-value" }, ["0 s"]);
    [["Intentos", tAttempts], ["Hashes/seg", tRate], ["Tiempo", tTime]].forEach(([label, val]) => {
      stats.appendChild(el("div", { class: "stat-tile" }, [val, el("div", { class: "stat-label" }, [label])]));
    });
    wrap.appendChild(stats);

    const result = el("div");
    wrap.appendChild(result);
    const extrapolation = el("div");
    wrap.appendChild(extrapolation);
    container.appendChild(wrap);

    let worker = null;

    function renderExtrapolation(rate) {
      const bitsList = [16, 24, 32, 40, 48, 64, 80, 96, 128, 160, 224, 256];
      let rows = "";
      bitsList.forEach((b) => {
        const avgTries = Math.pow(2, b - 1);
        const seconds = avgTries / rate;
        rows += `<tr><td class="num">${b}</td><td class="num">2^${b - 1}</td><td class="num">${humanTime(seconds)}</td></tr>`;
      });
      extrapolation.innerHTML = `
        <p style="margin-top:1.2rem"><b>Extrapolación</b> a otros tamaños con tu velocidad medida (${fmtNum(Math.round(rate))} hashes/seg, un solo hilo):</p>
        <div class="table-wrap"><table>
          <thead><tr><th>Bits del hash</th><th class="num">Intentos promedio</th><th class="num">Tiempo estimado</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>`;
    }

    startBtn.addEventListener("click", async () => {
      startBtn.disabled = true;
      stopBtn.disabled = false;
      result.innerHTML = "";
      extrapolation.innerHTML = "";
      const bits = Number(bitsSelect.value);
      const secret = Math.random().toString(36).slice(2) + Date.now();
      const target = await H.computeTruncated(algo, secret, bits);
      targetLine.textContent = `hash objetivo (${bits} bits): ${target}`;

      worker = makeWorker();
      worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === "progress") {
          tAttempts.textContent = fmtNum(m.attempts);
          tRate.textContent = fmtNum(Math.round(m.rate));
          tTime.textContent = (m.elapsedMs / 1000).toFixed(1) + " s";
        } else if (m.type === "found") {
          tAttempts.textContent = fmtNum(m.attempts);
          tTime.textContent = (m.elapsedMs / 1000).toFixed(1) + " s";
          const rate = m.attempts / (m.elapsedMs / 1000 || 1);
          result.innerHTML = "";
          result.appendChild(el("div", { class: "callout good" }, [
            el("span", { class: "label" }, ["¡Preimagen encontrada!"]),
            el("p", { style: "margin:0;font-family:var(--font-mono);word-break:break-all" }, [`candidato: ${m.candidate}`]),
          ]));
          renderExtrapolation(rate);
          startBtn.disabled = false;
          stopBtn.disabled = true;
          worker.terminate();
        } else if (m.type === "stopped") {
          startBtn.disabled = false;
          stopBtn.disabled = true;
        }
      };
      worker.postMessage({ type: "preimage", algo, bits, target });
    });
    stopBtn.addEventListener("click", () => {
      if (worker) worker.postMessage({ type: "stop" });
      startBtn.disabled = false;
      stopBtn.disabled = true;
    });
  }

  /* ================= BirthdayGame (colisiones) ================= */
  function BirthdayGame(container, opts) {
    opts = opts || {};
    const algo = opts.algo || "sha256";
    const wrap = el("div", { class: "playground" });

    const bitsSelect = el("select", { class: "btn" });
    [12, 16, 20, 24, 28].forEach((b) => bitsSelect.appendChild(el("option", { value: b }, [`${b} bits`])));
    bitsSelect.value = opts.bits || 20;

    wrap.appendChild(el("p", { class: "lede", style: "margin-top:0" }, [
      "Se generan entradas aleatorias y se comparan sus hashes truncados a N bits hasta que dos coincidan (una colisión). La teoría predice ≈1.25·√(2ᴺ) intentos.",
    ]));
    const row = el("div", { style: "display:flex;gap:.6rem;align-items:center;flex-wrap:wrap" });
    row.appendChild(bitsSelect);
    const startBtn = el("button", { class: "btn primary" }, ["🎲 Buscar colisión"]);
    const stopBtn = el("button", { class: "btn" }, ["Detener"]);
    stopBtn.disabled = true;
    row.appendChild(startBtn);
    row.appendChild(stopBtn);
    wrap.appendChild(row);

    const stats = el("div", { class: "stat-row" });
    const tAttempts = el("div", { class: "stat-value" }, ["0"]);
    const tExpected = el("div", { class: "stat-value" }, ["—"]);
    const tTime = el("div", { class: "stat-value" }, ["0 s"]);
    [["Intentos", tAttempts], ["Esperado (teoría)", tExpected], ["Tiempo", tTime]].forEach(([label, val]) => {
      stats.appendChild(el("div", { class: "stat-tile" }, [val, el("div", { class: "stat-label" }, [label])]));
    });
    wrap.appendChild(stats);

    const result = el("div");
    wrap.appendChild(result);
    container.appendChild(wrap);

    let worker = null;
    startBtn.addEventListener("click", () => {
      startBtn.disabled = true;
      stopBtn.disabled = false;
      result.innerHTML = "";
      const bits = Number(bitsSelect.value);
      tExpected.textContent = fmtNum(Math.round(1.25 * Math.sqrt(Math.pow(2, bits))));

      worker = makeWorker();
      worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === "progress") {
          tAttempts.textContent = fmtNum(m.attempts);
          tTime.textContent = (m.elapsedMs / 1000).toFixed(1) + " s";
        } else if (m.type === "found") {
          tAttempts.textContent = fmtNum(m.attempts);
          tTime.textContent = (m.elapsedMs / 1000).toFixed(1) + " s";
          result.innerHTML = "";
          result.appendChild(el("div", { class: "callout good" }, [
            el("span", { class: "label" }, ["¡Colisión encontrada!"]),
            el("p", { style: "margin:0;font-family:var(--font-mono);word-break:break-all" }, [`a = ${m.a}`]),
            el("p", { style: "margin:.2rem 0 0;font-family:var(--font-mono);word-break:break-all" }, [`b = ${m.b}`]),
            el("p", { style: "margin:.2rem 0 0;font-family:var(--font-mono);word-break:break-all" }, [`hash común (${bits} bits) = ${m.hash}`]),
          ]));
          startBtn.disabled = false;
          stopBtn.disabled = true;
          worker.terminate();
        } else if (m.type === "stopped") {
          startBtn.disabled = false;
          stopBtn.disabled = true;
        }
      };
      worker.postMessage({ type: "birthday", algo, bits });
    });
    stopBtn.addEventListener("click", () => {
      if (worker) worker.postMessage({ type: "stop" });
      startBtn.disabled = false;
      stopBtn.disabled = true;
    });
  }

  /* ================= Gráficos SVG (barras y línea log) ================= */
  const NS = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  function arrowDefs(svg) {
    const defs = svgEl("defs", {});
    const marker = svgEl("marker", { id: "arrowhead", markerWidth: 8, markerHeight: 8, refX: 6, refY: 3, orient: "auto" });
    const path = svgEl("path", { d: "M0,0 L6,3 L0,6 Z", class: "arrowhead-fill" });
    marker.appendChild(path);
    defs.appendChild(marker);
    svg.appendChild(defs);
  }

  /* ---------- diagrama Merkle–Damgård (SHA-1 / SHA-2) ---------- */
  function renderMerkleDamgard(container, opts) {
    opts = opts || {};
    const blocks = opts.blocks || 3;
    const W = 110, H = 70, gap = 56, startX = 70, y = 60;
    const totalW = startX + blocks * (W + gap) + 90;
    const svg = svgEl("svg", { viewBox: `0 0 ${totalW} 170`, class: "diagram", role: "img", "aria-label": "Diagrama de la construcción Merkle-Damgård" });
    arrowDefs(svg);

    let x = startX;
    // IV
    svg.appendChild(svgEl("rect", { x: 0, y: y + H / 2 - 18, width: 56, height: 36, rx: 6, class: "box" }));
    const ivt = svgEl("text", { x: 28, y: y + H / 2 + 5, "text-anchor": "middle", "font-size": 13 }); ivt.textContent = "IV"; svg.appendChild(ivt);
    svg.appendChild(svgEl("line", { x1: 56, x2: x, y1: y + H / 2, y2: y + H / 2, class: "arrow" }));

    for (let i = 0; i < blocks; i++) {
      // message block on top
      svg.appendChild(svgEl("rect", { x, y: 0, width: W, height: 34, rx: 6, class: "box" }));
      const mt = svgEl("text", { x: x + W / 2, y: 22, "text-anchor": "middle", "font-size": 12.5 }); mt.textContent = `M${i + 1}`; svg.appendChild(mt);
      svg.appendChild(svgEl("line", { x1: x + W / 2, x2: x + W / 2, y1: 34, y2: y, class: "arrow" }));

      // compression function box
      svg.appendChild(svgEl("rect", { x, y, width: W, height: H, rx: 8, class: "accent-box" }));
      const ft = svgEl("text", { x: x + W / 2, y: y + H / 2 + 5, "text-anchor": "middle", "font-size": 14, "font-weight": 700 }); ft.textContent = "f"; svg.appendChild(ft);

      const nextX = x + W + gap;
      svg.appendChild(svgEl("line", { x1: x + W, x2: (i === blocks - 1 ? nextX - 30 : nextX), y1: y + H / 2, y2: y + H / 2, class: "arrow" }));
      const label = svgEl("text", { x: x + W + gap / 2, y: y + H / 2 - 10, "text-anchor": "middle", "font-size": 11.5, class: "muted-text" });
      label.textContent = i === blocks - 1 ? "H(m)" : `h${i + 1}`;
      svg.appendChild(label);
      x = nextX;
    }
    container.innerHTML = "";
    container.appendChild(svg);
  }

  /* ---------- diagrama de esponja Keccak (SHA-3) ---------- */
  function renderSpongeDiagram(container) {
    const W = 720, Hh = 220;
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${Hh}`, class: "diagram", role: "img", "aria-label": "Diagrama de la construcción esponja de Keccak" });
    arrowDefs(svg);
    const rY = 40, cY = 130, rowH = 34;
    // rate / capacity bands
    svg.appendChild(svgEl("rect", { x: 40, y: rY, width: W - 80, height: rowH, class: "box" }));
    svg.appendChild(svgEl("text", { x: 46, y: rY + rowH / 2 + 4, "font-size": 12 })).textContent = "";
    const rLabel = svgEl("text", { x: 46, y: rY - 8, "font-size": 12, class: "muted-text" }); rLabel.textContent = "tasa (rate, r) — aquí se absorbe/exprime el mensaje"; svg.appendChild(rLabel);
    svg.appendChild(svgEl("rect", { x: 40, y: rY + rowH + 6, width: W - 80, height: rowH * 0.7, fill: "var(--gridline)" }));
    const cLabel = svgEl("text", { x: 46, y: rY + rowH + 6 + rowH * 0.7 + 16, "font-size": 12, class: "muted-text" }); cLabel.textContent = "capacidad (c) — nunca se toca directamente: aquí vive la seguridad"; svg.appendChild(cLabel);

    const permXs = [170, 340, 510];
    permXs.forEach((px, i) => {
      svg.appendChild(svgEl("rect", { x: px, y: rY - 4, width: 90, height: rowH + rowH * 0.7 + 14, rx: 8, class: "accent-box" }));
      const t = svgEl("text", { x: px + 45, y: rY + 34, "text-anchor": "middle", "font-size": 13, "font-weight": 700 }); t.textContent = "Keccak-f"; svg.appendChild(t);
    });

    // input arrows (absorción)
    [0, 1].forEach((i) => {
      const px = permXs[i];
      svg.appendChild(svgEl("line", { x1: px - 40, x2: px - 4, y1: rY + rowH / 2, y2: rY + rowH / 2, class: "arrow" }));
      const mt = svgEl("text", { x: px - 42, y: rY + rowH / 2 - 10, "text-anchor": "end", "font-size": 11.5 }); mt.textContent = `bloque ${i + 1}`; svg.appendChild(mt);
    });
    // output arrow (exprimido) after last permutation
    const lastX = permXs[2] + 90;
    svg.appendChild(svgEl("line", { x1: lastX + 4, x2: lastX + 60, y1: rY + rowH / 2, y2: rY + rowH / 2, class: "arrow" }));
    const outT = svgEl("text", { x: lastX + 8, y: rY + rowH / 2 - 10, "font-size": 11.5 }); outT.textContent = "salida (squeeze)"; svg.appendChild(outT);

    container.innerHTML = "";
    container.appendChild(svg);
  }

  /* ---------- árbol Merkle (BLAKE3) ---------- */
  function renderMerkleTree(container, leafCount) {
    leafCount = leafCount || 4;
    const W = 560, levelH = 62, leafY = 170;
    const svg = svgEl("svg", { viewBox: `0 0 ${W} 210`, class: "diagram", role: "img", "aria-label": "Árbol Merkle usado por BLAKE3" });
    arrowDefs(svg);
    const leafW = W / leafCount;
    const leafXs = [];
    for (let i = 0; i < leafCount; i++) {
      const cx = leafW * i + leafW / 2;
      leafXs.push(cx);
      svg.appendChild(svgEl("rect", { x: cx - 45, y: leafY, width: 90, height: 30, rx: 6, class: "box" }));
      const t = svgEl("text", { x: cx, y: leafY + 20, "text-anchor": "middle", "font-size": 11.5 }); t.textContent = `fragmento ${i + 1}`; svg.appendChild(t);
    }
    // pairwise combine up to root
    let level = leafXs.slice();
    let y = leafY;
    while (level.length > 1) {
      const next = [];
      const ny = y - levelH;
      for (let i = 0; i < level.length; i += 2) {
        const a = level[i], b = level[i + 1] !== undefined ? level[i + 1] : level[i];
        const cx = (a + b) / 2;
        svg.appendChild(svgEl("line", { x1: a, x2: cx, y1: y, y2: ny + 15, class: "arrow" }));
        if (b !== a) svg.appendChild(svgEl("line", { x1: b, x2: cx, y1: y, y2: ny + 15, class: "arrow" }));
        svg.appendChild(svgEl("rect", { x: cx - 40, y: ny, width: 80, height: 30, rx: 6, class: "accent-box" }));
        const t = svgEl("text", { x: cx, y: ny + 20, "text-anchor": "middle", "font-size": 11 }); t.textContent = ny === leafY - levelH * (Math.ceil(Math.log2(leafCount))) ? "raíz" : "nodo"; svg.appendChild(t);
        next.push(cx);
      }
      level = next;
      y = ny;
    }
    const rootLabel = svgEl("text", { x: level[0], y: y - 8, "text-anchor": "middle", "font-size": 12, "font-weight": 700 }); rootLabel.textContent = "hash raíz = BLAKE3(mensaje)"; svg.appendChild(rootLabel);
    container.innerHTML = "";
    container.appendChild(svg);
  }

  /** Gráfico de barras horizontales. data: [{label, value, color}], unit: sufijo textual */
  function renderBarChart(container, data, opts) {
    opts = opts || {};
    const W = opts.width || 640, rowH = 34, padL = opts.padLeft || 130, padR = 70, topPad = 10;
    const H_ = data.length * rowH + topPad + 10;
    const max = Math.max(...data.map((d) => d.value)) * 1.12;
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H_}`, class: "diagram", role: "img", "aria-label": opts.ariaLabel || "gráfico de barras" });

    data.forEach((d, i) => {
      const y = topPad + i * rowH;
      const barW = (W - padL - padR) * (d.value / max);
      svg.appendChild(svgEl("line", { x1: padL, x2: W - padR, y1: y + rowH / 2, y2: y + rowH / 2, stroke: "var(--gridline)", "stroke-width": 1 }));
      const rect = svgEl("rect", { x: padL, y: y + 6, width: Math.max(barW, 3), height: rowH - 16, rx: 4, fill: d.color || "var(--seq-450)" });
      svg.appendChild(rect);
      const label = svgEl("text", { x: padL - 10, y: y + rowH / 2 + 4, "text-anchor": "end", "font-size": 12.5 });
      label.textContent = d.label;
      svg.appendChild(label);
      const val = svgEl("text", { x: padL + barW + 8, y: y + rowH / 2 + 4, "font-size": 12, class: "muted-text" });
      val.textContent = (opts.fmt ? opts.fmt(d.value) : d.value) + (opts.unit || "");
      svg.appendChild(val);
    });
    container.innerHTML = "";
    container.appendChild(svg);
  }

  /** Gráfico de líneas en escala log10 para el eje Y (crecimiento 2^n). series: [{label,color,points:[{x,y}]}] */
  function renderLogLineChart(container, series, opts) {
    opts = opts || {};
    const W = opts.width || 640, Hh = opts.height || 320;
    const padL = 46, padB = 30, padT = 14, padR = 14;
    const allX = series.flatMap((s) => s.points.map((p) => p.x));
    const allY = series.flatMap((s) => s.points.map((p) => Math.log10(Math.max(p.y, 1))));
    const xMin = Math.min(...allX), xMax = Math.max(...allX);
    const yMin = 0, yMax = Math.max(...allY) * 1.05;

    const sx = (x) => padL + (W - padL - padR) * ((x - xMin) / (xMax - xMin));
    const sy = (y) => Hh - padB - (Hh - padT - padB) * ((Math.log10(Math.max(y, 1)) - yMin) / (yMax - yMin));

    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${Hh}`, class: "diagram", role: "img", "aria-label": opts.ariaLabel || "gráfico de crecimiento" });

    // gridlines horizontales por potencias de 10
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const yy = padT + (Hh - padT - padB) * (i / steps);
      svg.appendChild(svgEl("line", { x1: padL, x2: W - padR, y1: yy, y2: yy, stroke: "var(--gridline)", "stroke-width": 1 }));
      const logVal = yMax - (yMax - yMin) * (i / steps);
      const t = svgEl("text", { x: 6, y: yy + 4, "font-size": 10.5, class: "muted-text" });
      t.textContent = "10^" + logVal.toFixed(0);
      svg.appendChild(t);
    }

    series.forEach((s) => {
      const pts = s.points.map((p) => `${sx(p.x)},${sy(p.y)}`).join(" ");
      svg.appendChild(svgEl("polyline", { points: pts, fill: "none", stroke: s.color, "stroke-width": 2.4, "stroke-linecap": "round", "stroke-linejoin": "round" }));
      s.points.forEach((p) => {
        svg.appendChild(svgEl("circle", { cx: sx(p.x), cy: sy(p.y), r: 3, fill: s.color }));
      });
      const last = s.points[s.points.length - 1];
      const lbl = svgEl("text", { x: sx(last.x) - 4, y: sy(last.y) - 8, "text-anchor": "end", "font-size": 11.5, fill: s.color, "font-weight": 700 });
      lbl.textContent = s.label;
      svg.appendChild(lbl);
    });

    // eje X
    const xTicks = opts.xTicks || allX;
    xTicks.forEach((x) => {
      const t = svgEl("text", { x: sx(x), y: Hh - 8, "text-anchor": "middle", "font-size": 10.5, class: "muted-text" });
      t.textContent = x;
      svg.appendChild(t);
    });

    container.innerHTML = "";
    container.appendChild(svg);
    if (opts.legend !== false && series.length > 1) {
      const legend = el("div", { class: "legend" });
      series.forEach((s) => legend.appendChild(el("span", { class: "item" }, [
        el("span", { class: "swatch", style: "background:" + s.color }), s.label,
      ])));
      container.appendChild(legend);
    }
  }

  window.Widgets = {
    HashPlayground, renderBitGrid, AvalancheCompare,
    MiningGame, BruteForceGame, BirthdayGame,
    renderBarChart, renderLogLineChart,
    renderMerkleDamgard, renderSpongeDiagram, renderMerkleTree,
    humanTime, fmtNum, el, debounce,
  };
})();
