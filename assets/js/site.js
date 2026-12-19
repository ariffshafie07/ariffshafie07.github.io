/* MO.ARIFF AI Studio — small site script.
   No dependencies. Language switching uses data-ms attributes on the English source text. */

(function () {
  "use strict";

  /* ---------------------------------------------------------------
     Release integration.
     Flip `enabled` to true only after the owner approves the APK and
     the GitHub release asset exists. The URL must stay on github.com.
     --------------------------------------------------------------- */
  var RELEASE = {
    enabled: false,
    version: "1.0.2",
    versionCode: 19,
    bytes: 57101398,
    sha256: "04077286a100a9aa116bf9c7985e8e917ab9a528bef6a1a0a370d3fb7a1e74cf",
    url: "https://github.com/ariffshafie07/ariffshafie07.github.io/releases/download/v1.0.2-code19/MO-Scanner-v1.0.2-code19-owner-signed-live.apk",
    sizeLabel: "57.1 MB"
  };
  window.MOARIFF_RELEASE = RELEASE;

  var STORE_KEY = "moariff-lang";

  function text(node, value) {
    if (typeof value === "string" && value.length) node.textContent = value;
  }

  function applyLanguage(lang) {
    var isMs = lang === "ms";
    document.documentElement.lang = isMs ? "ms" : "en";

    document.querySelectorAll("[data-ms]").forEach(function (node) {
      if (!node.hasAttribute("data-en")) node.setAttribute("data-en", node.textContent);
      text(node, isMs ? node.getAttribute("data-ms") : node.getAttribute("data-en"));
    });

    document.querySelectorAll("[data-ms-aria-label]").forEach(function (node) {
      if (!node.hasAttribute("data-en-aria-label")) return;
      var key = isMs ? "data-ms-aria-label" : "data-en-aria-label";
      node.setAttribute("aria-label", node.getAttribute(key));
    });


    document.querySelectorAll("[data-ms-placeholder][data-en-placeholder]").forEach(function (node) {
      node.setAttribute("placeholder", node.getAttribute(isMs ? "data-ms-placeholder" : "data-en-placeholder"));
    });

    document.querySelectorAll("[data-ms-title]").forEach(function (node) {
      var en = node.getAttribute("data-en-title") || document.title;
      if (!node.hasAttribute("data-en-title")) node.setAttribute("data-en-title", en);
      document.title = isMs ? node.getAttribute("data-ms-title") : node.getAttribute("data-en-title");
    });

    document.querySelectorAll("[data-lang]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.getAttribute("data-lang") === (isMs ? "ms" : "en")));
    });

    try { localStorage.setItem(STORE_KEY, isMs ? "ms" : "en"); } catch (e) { /* private mode */ }
  }

  function initialLanguage() {
    try {
      var saved = localStorage.getItem(STORE_KEY);
      if (saved === "ms" || saved === "en") return saved;
    } catch (e) { /* private mode */ }
    return "en";
  }

  /* Navigation */
  function setupNav() {
    var toggle = document.querySelector("[data-menu]");
    var nav = document.querySelector("[data-nav]");
    if (!toggle || !nav) return;
    toggle.addEventListener("click", function () {
      var open = nav.getAttribute("data-open") === "true";
      nav.setAttribute("data-open", String(!open));
      toggle.setAttribute("aria-expanded", String(!open));
    });
    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) {
        nav.setAttribute("data-open", "false");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* Scroll reveal */
  function setupReveal() {
    var items = document.querySelectorAll(".reveal");
    if (!items.length) return;
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  }

  /* Download buttons. Disabled until the owner approves the release. */
  function setupDownloads() {
    var buttons = document.querySelectorAll("[data-download]");
    if (!buttons.length) return;

    buttons.forEach(function (btn) {
      var locked = !RELEASE.enabled;
      btn.setAttribute("aria-disabled", String(locked));
      if (locked) {
        btn.setAttribute("role", "button");
        btn.setAttribute("tabindex", "0");
        btn.addEventListener("click", function (event) {
          event.preventDefault();
          var note = document.getElementById(btn.getAttribute("aria-describedby") || "");
          if (note) note.focus();
        });
        btn.addEventListener("keydown", function (event) {
          if (event.key === " ") {
            event.preventDefault();
            btn.click();
          }
        });
      } else {
        btn.removeAttribute("aria-describedby");
        btn.setAttribute("href", RELEASE.url);
        btn.setAttribute("rel", "noopener");
        btn.setAttribute("download", "");
        var label = btn.querySelector("[data-download-label]");
        if (label) label.textContent = RELEASE.sizeLabel;
      }
    });
  }

  /* Screenshot dialog */
  function setupGallery() {
    var dialog = document.querySelector("[data-shot-dialog]");
    if (!dialog || typeof dialog.showModal !== "function") return;

    var triggers = Array.prototype.slice.call(document.querySelectorAll("[data-shot]"));
    if (!triggers.length) return;

    var image = dialog.querySelector("[data-shot-image]");
    var caption = dialog.querySelector("[data-shot-caption]");
    var counter = dialog.querySelector("[data-shot-count]");
    var index = 0;
    var origin = null;

    function show(i) {
      index = (i + triggers.length) % triggers.length;
      var trigger = triggers[index];
      var img = trigger.querySelector("img");
      image.src = trigger.getAttribute("data-full") || img.src;
      image.alt = img ? img.alt : "";
      var isMs = document.documentElement.lang === "ms";
      caption.textContent = (isMs && trigger.getAttribute("data-caption-ms")) || trigger.getAttribute("data-caption") || "";
      counter.textContent = (index + 1) + " / " + triggers.length;
    }

    triggers.forEach(function (trigger, i) {
      trigger.addEventListener("click", function () {
        origin = trigger;
        show(i);
        dialog.showModal();
      });
    });

    dialog.querySelectorAll("[data-shot-step]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        show(index + Number(btn.getAttribute("data-shot-step")));
      });
    });

    dialog.addEventListener("keydown", function (event) {
      if (event.key === "ArrowRight") { event.preventDefault(); show(index + 1); }
      if (event.key === "ArrowLeft") { event.preventDefault(); show(index - 1); }
    });

    dialog.addEventListener("close", function () {
      image.removeAttribute("src");
      if (origin && origin.focus) origin.focus();
    });
  }

  /* Copy the checksum */
  function setupCopyHash() {
    var buttons = document.querySelectorAll("[data-copy-hash]");
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var value = btn.getAttribute("data-copy-hash");
        var done = function () {
          btn.textContent = document.documentElement.lang === "ms" ? "Disalin" : "Copied";
          setTimeout(function () { btn.textContent = btn.getAttribute("data-label") || "Copy"; }, 1600);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(value).then(done, function () {});
        } else {
          var input = document.createElement("input");
          input.value = value;
          document.body.appendChild(input);
          input.select();
          try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ }
          document.body.removeChild(input);
        }
      });
    });
  }

  function setupYear() {
    document.querySelectorAll("[data-year]").forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });
  }

  function init() {
    document.querySelectorAll("[data-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () { applyLanguage(btn.getAttribute("data-lang")); });
    });
    applyLanguage(initialLanguage());
    setupNav();
    setupReveal();
    setupDownloads();
    setupGallery();
    setupCopyHash();
    setupYear();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
