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

  /* ---------------------------------------------------------------
     Monetag advertising (W06/W07/W09). ONE switch for the whole site.
     Zone 12469359 was confirmed by the owner in the Monetag
     dashboard on 11 Dec 2026: In-Page Push ("Incredible tag").
     It is NOT Multitag. Zones 12469367 and 12469358 are Direct
     Links and stay disabled.

     W09 activation state (11 Dec 2026):
       1. This site runs on the new Cloudflare Pages host.
       2. The Cloudflare domain is registered and verified as a
          NEW site in Monetag, with its own In-Page Push zone.
          Zone 12469359 belongs to the github.io site. Do not
          run it on the new domain without Monetag approval.
       3. The owner sets `approvedAdHosts` to the verified
          Cloudflare hostname(s) only.
       4. The visitor accepts the bilingual consent banner.
     GitHub Pages stays live for the APK privacy, update-feed,
     support, and app-ads.txt URLs. Live ads never run there.
     When enabled, ads load only on the homepage, only outside
     an iframe, and never on install, privacy, support,
     download, or checkout flows.
     --------------------------------------------------------------- */
  var ADS = {
    adsEnabled: true,
    mockAds: false,
    zoneId: "12469556",
    approvedAdHosts: ["moariff-ai.pages.dev"],
    /* W09-AUTO (11 Dec 2026): ads load automatically where the law
       allows it. The consent banner shows, and ads wait for an
       explicit "accepted", only in regions where prior consent is
       mandatory (Monetag Publisher Agreement Section 9: EU opt-in;
       extended here to EEA/UK/Switzerland). An explicit "declined"
       saved by the visitor is always honoured and never overridden.
       Malaysia (PDPA): no cookie-specific opt-in rule; the privacy
       page gives notice and the footer withdraw control gives the
       choice, so ads run automatically for Malaysian visitors. */
    consentEnabled: true,
    autoLoadWhereAllowed: true,
    /* ISO country codes where prior consent is mandatory.
       Detection uses the Cloudflare country signal (/cdn-cgi/trace),
       not browser language/timezone. Unknown country = consent
       required (safe default). */
    consentRequiredCountries: ["DE","FR","IT","ES","NL","BE","PL","SE","AT","DK","FI","IE","PT","CZ","HU","RO","BG","GR","HR","SK","SI","LT","LV","EE","LU","MT","CY","GB","UK","CH","NO","IS","LI"],
    countryTraceUrl: "/cdn-cgi/trace",
    consentKey: "moariff-ad-consent",
    directLinksEnabled: false,
    directLinks: [
      "https://uplcm.com/4/12469367",
      "https://uplcm.com/4/12469358"
    ]
  };
  window.MOARIFF_ADS = ADS;

  /* Original Monetag code for zone 12469556 (W09, owner-supplied). Do not edit this line. */
  /* Original Monetag loader code, unchanged. It is inserted with
     createElement + textContent (W09-FIX): a script set through
     innerHTML never runs in a browser, so the loader must be built
     as a real script element. The code inside is word for word the
     owner-supplied Monetag code. */
  var MONETAG_LOADER = "(function(s){s.dataset.zone='12469556',s.src='https://nap5k.com/tag.min.js'})([document.documentElement, document.body].filter(Boolean).pop().appendChild(document.createElement('script')))";

  function storedChoice() {
    try { return localStorage.getItem(ADS.consentKey); }
    catch (e) { return null; }
  }

  function consentGiven() {
    return storedChoice() === "accepted";
  }

  /* Country signal from Cloudflare (W09-GEO). The trace endpoint
     replies with "loc=XX" (ISO country code) for the visitor's
     connection. Until the country is known, consent is required:
     no banner yet, no ads yet. If the trace fails or the country
     is missing/unknown, consent stays required (safe default).
     A saved "declined" always blocks ads. A saved "accepted"
     always allows ads. With no saved choice, ads load automatically
     only when the known country is not on the consent-required
     list. No consent is ever written except by a visitor click. */
  var visitorCountry = null; /* null = not known yet */
  var countryKnown = false;

  function consentRequiredHere() {
    if (!countryKnown || !visitorCountry) return true;
    return ADS.consentRequiredCountries.indexOf(visitorCountry) !== -1;
  }

  function adsAllowed() {
    var choice = storedChoice();
    if (choice === "declined") return false;
    if (choice === "accepted") return true;
    if (!ADS.autoLoadWhereAllowed) return false;
    if (!countryKnown || !visitorCountry) return false;
    return !consentRequiredHere();
  }

  function whenCountryKnown(cb) {
    var done = false;
    function finish(cc) {
      if (done) return;
      done = true;
      if (cc) visitorCountry = cc.toUpperCase();
      countryKnown = true;
      cb();
    }
    try {
      fetch(ADS.countryTraceUrl, { credentials: "omit" })
        .then(function (r) { return r.text(); })
        .then(function (t) {
          var m = /(?:^|\n)loc=([A-Z]{2})/i.exec(t || "");
          finish(m ? m[1] : null);
        })
        .catch(function () { finish(null); });
    } catch (e) { finish(null); }
    /* Hard stop: if the trace hangs, treat country as unknown. */
    setTimeout(function () { finish(null); }, 2500);
  }

  function setupConsent() {
    if (!ADS.consentEnabled) return;

    /* Cookie settings (footer). Opens the banner panel so the
       visitor can change the choice at any time. In automatic
       regions the chosen state starts from the current choice;
       turning advertising cookies off saves "declined". */
    document.querySelectorAll("[data-consent-withdraw]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var b = document.querySelector("[data-consent]");
        if (!b) return;
        var panel = b.querySelector("[data-cookie-panel]");
        var adsBox = b.querySelector("[data-cookie-ads]");
        if (adsBox) adsBox.checked = storedChoice() === "accepted";
        b.hidden = false;
        if (panel) panel.hidden = false;
        b.scrollIntoView({ block: "end" });
      });
    });

    var box = document.querySelector("[data-consent]");
    if (!box) return;
    var stored = storedChoice();
    if (stored) box.hidden = true;
    /* No saved choice: wait for the Cloudflare country, then show
       the banner only where prior consent is mandatory. Unknown
       country counts as mandatory. Elsewhere the banner stays
       hidden and ads load automatically. */
    whenCountryKnown(function () {
      if (storedChoice() || (box.querySelector("[data-cookie-panel]") && !box.querySelector("[data-cookie-panel]").hidden)) return;
      box.hidden = !consentRequiredHere();
    });
    box.hidden = true;
    var panel = box.querySelector("[data-cookie-panel]");
    var adsBox = box.querySelector("[data-cookie-ads]");
    box.querySelectorAll("[data-cookie-settings]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (adsBox) adsBox.checked = storedChoice() === "accepted";
        if (panel) panel.hidden = !panel.hidden;
      });
    });
    box.querySelectorAll("[data-cookie-save]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var choice = adsBox && adsBox.checked ? "accepted" : "declined";
        try { localStorage.setItem(ADS.consentKey, choice); } catch (e) { /* private mode */ }
        box.hidden = true;
        window.location.reload();
      });
    });
    box.querySelectorAll("[data-consent-choice]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var choice = btn.getAttribute("data-consent-choice");
        try { localStorage.setItem(ADS.consentKey, choice); } catch (e) { /* private mode */ }
        box.hidden = true;
        if (choice === "accepted" && storedChoice() === choice) setupAds();
        else if (choice === "declined" && storedChoice() === choice && window.moariffZone12469556Started) window.location.reload();
      });
    });
  }

  function setupAds() {
    var slots = document.querySelectorAll("[data-ad-slot]");
    if (!slots.length) return;

    var path = window.location.pathname;
    var blockedPath = path !== "/" || !/^$|^#(?:home|main)$/.test(location.hash) || /\/(install|privacy|support)(\/|$)/.test(path) || path.indexOf("download") !== -1;
    var inIframe = window.self !== window.top;

    var hostApproved = ADS.approvedAdHosts.indexOf(window.location.hostname) !== -1;

    if (ADS.adsEnabled && hostApproved && adsAllowed() && !blockedPath && !inIframe) {
      if (window.moariffZone12469556Started || document.querySelector('script[data-zone="12469556"]')) return;
      window.moariffZone12469556Started = true;
      var loader = document.createElement("script");
      loader.textContent = MONETAG_LOADER;
      document.head.appendChild(loader);
      [].forEach.call(slots, function (slot) { slot.hidden = true; });
      return;
    }

    /* Mock ads for local layout testing only. No network request. */
    if (ADS.mockAds && !blockedPath) {
      [].forEach.call(slots, function (slot) {
        slot.hidden = false;
        slot.setAttribute("aria-hidden", "true");
      });
    }
  }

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
          var note = document.querySelector("[data-download-note]");
          if (note) {
            note.textContent = document.documentElement.lang === "ms"
              ? "Pautan muat turun rasmi akan dibuka di sini tidak lama lagi. Versi 1.0.2 telah ditandatangani dan disemak. Tiada akaun diperlukan."
              : "The official download link will open here soon. Version 1.0.2 is signed and checked. No account is needed.";
            note.focus && note.focus();
          }
        });
      } else {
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
    setupConsent();
    whenCountryKnown(function () { setupAds(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
