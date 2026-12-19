/* WEB04.7 — consent readiness for future Google AdSense (ads remain OFF).
   Website-only. No network calls, no cookies, no ad script is loaded here.

   What this file prepares:
   1. Google Consent Mode v2 defaults set to DENIED for advertising and
      analytics storage before any future Google tag could load.
   2. One local consent record (moariff-consent-v1) that only a
      Google-certified consent management platform (CMP) may update.
   3. A hard advertising gate that stays closed while website ads are OFF.

   Before advertising can start, the owner must activate a Google-certified
   CMP (for example Google's own CMP in AdSense → Privacy & messaging, or
   another IAB TCF v2.2 certified CMP) and add its code only after approval.
   That CMP must call:
       window.MOARIFF_CONSENT.set({ ads: "granted" | "denied" }) 
   from its own consent callback. A first-party banner is NOT a Google-
   certified CMP and must not be used to grant consent for EEA/UK/Swiss ads. */
(function () {
  "use strict";

  var KEY = "moariff-consent-v1";
  var ADS_ENABLED = false; /* production ads stay OFF; change only with CEO approval */
  var ADS_CLIENT = "ca-pub-2910646253277082";
  var CERTIFIED_SOURCE = "google-certified-cmp";

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  if (typeof window.gtag !== "function") window.gtag = gtag;

  /* Consent Mode v2 defaults are denied. Functionality and security storage
     are granted because the site needs them for basic features. */
  try {
    gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
      functionality_storage: "granted",
      security_storage: "granted",
      wait_for_update: 500
    });
  } catch (e) {}

  function blankChoice() {
    return {
      version: 1,
      source: null,
      ads: "denied",
      analytics: "denied",
      updated: null
    };
  }

  function read() {
    var out = blankChoice();
    try {
      var raw = null;
      var ls = window.localStorage;
      if (ls) raw = ls.getItem(KEY);
      if (!raw) return out;
      var p = JSON.parse(raw);
      if (!p || typeof p !== "object") return out;
      /* Only a certified CMP callback may create a granted record. */
      if (p.source === CERTIFIED_SOURCE) {
        out.source = CERTIFIED_SOURCE;
        out.ads = p.ads === "granted" ? "granted" : "denied";
        out.analytics = p.analytics === "granted" ? "granted" : "denied";
        out.updated = typeof p.updated === "string" ? p.updated : null;
      }
    } catch (e) {}
    return out;
  }

  function pushConsent(choice) {
    try {
      gtag("consent", "update", {
        ad_storage: choice.ads === "granted" ? "granted" : "denied",
        ad_user_data: choice.ads === "granted" ? "granted" : "denied",
        ad_personalization: choice.ads === "granted" ? "granted" : "denied",
        analytics_storage: choice.analytics === "granted" ? "granted" : "denied"
      });
    } catch (e) {}
  }

  /* Called only by a Google-certified CMP integration. */
  function set(choice) {
    choice = choice || {};
    var next = {
      version: 1,
      source: CERTIFIED_SOURCE,
      ads: choice.ads === "granted" ? "granted" : "denied",
      analytics: choice.analytics === "granted" ? "granted" : "denied",
      updated: new Date().toISOString()
    };
    try { window.localStorage && localStorage.setItem(KEY, JSON.stringify(next)); } catch (e) {}
    pushConsent(next);
    return next;
  }

  /* Remove a stored consent choice (for example from a CMP withdraw action). */
  function clear() {
    try { window.localStorage && localStorage.removeItem(KEY); } catch (e) {}
    var next = blankChoice();
    pushConsent(next);
    return next;
  }

  /* Future ad loader gate. It is closed while ADS_ENABLED is false and also
     closed until a certified CMP has recorded consent. No loader exists here. */
  function canLoadAds() {
    if (!ADS_ENABLED) return false;
    var c = read();
    return c.source === CERTIFIED_SOURCE && c.ads === "granted";
  }

  window.MOARIFF_CONSENT = {
    key: KEY,
    certifiedSource: CERTIFIED_SOURCE,
    adsClient: ADS_CLIENT,
    adsEnabled: ADS_ENABLED,
    state: read,
    set: set,
    clear: clear,
    canLoadAds: canLoadAds
  };
})();
