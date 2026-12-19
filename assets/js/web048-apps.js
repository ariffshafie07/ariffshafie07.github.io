/* WEB04.8 — MO. PDF Tools / MO. Image Tools / MO. QR app shell.
   Small helper only: registers the service worker so the standalone
   apps keep working offline after the first visit. No network calls,
   no analytics, no ads, no file data is handled here. */
(function () {
  "use strict";
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("/sw.js").catch(function () {
      /* Offline support is optional; the tools still work online. */
    });
  });
})();
