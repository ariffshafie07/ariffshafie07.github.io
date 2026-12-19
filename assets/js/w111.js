/* WEB04.4.3 — Legacy W11.3 silver effect layer retired.
   MO. MAGIC TOUCH, TRAIL and SOUND now run from the MOCI Core v1.1.3 SDK
   (see web044-moci.js). This file keeps only the shared language button
   sync used by the header and the More sheet, so no effect runs twice. */
(function () {
  "use strict";

  function syncLangButtons() {
    var lang = document.documentElement.lang === "ms" ? "ms" : "en";
    document.querySelectorAll("[data-lang]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-lang") === lang ? "true" : "false");
    });
  }
  if (window.MutationObserver) {
    new MutationObserver(syncLangButtons).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }
  syncLangButtons();
})();
