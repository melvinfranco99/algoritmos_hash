/* algoritmos_hash — utilidades compartidas: tema, navegación, copiar código, render de fórmulas */
(function () {
  "use strict";

  /* ---------- tema claro/oscuro ---------- */
  var root = document.documentElement;
  var stored = localStorage.getItem("theme");
  if (stored) root.setAttribute("data-theme", stored);

  function currentTheme() {
    var attr = root.getAttribute("data-theme");
    if (attr) return attr;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function updateToggleLabel(btn) {
    if (!btn) return;
    btn.textContent = currentTheme() === "dark" ? "☀️ Claro" : "🌙 Oscuro";
  }

  window.addEventListener("DOMContentLoaded", function () {
    var btn = document.getElementById("theme-toggle");
    updateToggleLabel(btn);
    if (btn) {
      btn.addEventListener("click", function () {
        var next = currentTheme() === "dark" ? "light" : "dark";
        root.setAttribute("data-theme", next);
        localStorage.setItem("theme", next);
        updateToggleLabel(btn);
      });
    }

    /* resaltar el enlace de navegación activo */
    var here = location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll("nav.mainnav a").forEach(function (a) {
      var href = a.getAttribute("href");
      if (href === here) a.classList.add("active");
    });

    /* botones de copiar código */
    document.querySelectorAll(".code-block").forEach(function (block) {
      var btn = block.querySelector(".copy-btn");
      var pre = block.querySelector("pre code, pre");
      if (!btn || !pre) return;
      btn.addEventListener("click", function () {
        navigator.clipboard.writeText(pre.textContent).then(function () {
          var old = btn.textContent;
          btn.textContent = "¡Copiado!";
          setTimeout(function () { btn.textContent = old; }, 1500);
        });
      });
    });

    /* resaltado de sintaxis */
    if (window.hljs) {
      document.querySelectorAll("pre code").forEach(function (el) {
        window.hljs.highlightElement(el);
      });
    }

    /* fórmulas KaTeX: $$...$$ en bloque, \(...\) en línea */
    if (window.renderMathInElement) {
      window.renderMathInElement(document.body, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "\\(", right: "\\)", display: false },
        ],
        throwOnError: false,
      });
    }
  });
})();
