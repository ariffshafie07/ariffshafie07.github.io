/* MO.ARIFF AI Studio service worker (W11).
   Safe, versioned cache for first-party static content only.
   Never caches: advertisements, ad scripts, consent choices, country
   detection, or third-party tracking. Bump VERSION to invalidate. */
var VERSION = "moariff-w15-web04-9-v1";
var STATIC_CACHE = VERSION + "-static";
var RUNTIME_CACHE = VERSION + "-runtime";

var CORE = [
  "/",
  "/index.html",
  "/apps/",
  "/apps/index.html",
  "/apps/mo-scanner/",
  "/apps/mo-scanner/index.html",
  "/apps/mo-scanner/install/",
  "/apps/mo-scanner/install/index.html",
  "/apps/mo-scanner/privacy/",
  "/apps/mo-scanner/privacy/index.html",
  "/support/",
  "/support/index.html",
  "/about/",
  "/about/index.html",
  "/contact/",
  "/contact/index.html",
  "/privacy/",
  "/privacy/index.html",
  "/assets/css/web04.css?v=web04.7",
  "/knowledge/",
  "/knowledge/index.html",
  "/journal/",
  "/journal/index.html",
  "/apps/mo-biz/",
  "/apps/mo-biz/index.html",
  "/apps/mo-pdf-tools/",
  "/apps/mo-pdf-tools/index.html",
  "/apps/mo-pdf-tools/privacy/",
  "/apps/mo-pdf-tools/privacy/index.html",
  "/apps/mo-image-tools/",
  "/apps/mo-image-tools/index.html",
  "/apps/mo-image-tools/privacy/",
  "/apps/mo-image-tools/privacy/index.html",
  "/apps/mo-qr/",
  "/apps/mo-qr/index.html",
  "/apps/mo-qr/privacy/",
  "/apps/mo-qr/privacy/index.html",
  "/assets/css/knowledge.css?v=web04.7",
  "/offline/",
  "/offline/index.html",
  "/assets/css/site.css?v=web04.7",
  "/assets/css/w10.css?v=web04.7",
  "/assets/css/w11.css?v=web04.7",
  "/assets/css/w111.css?v=web04.7",
  "/assets/js/site.js?v=web04.7",
  "/assets/js/w10.js?v=web04.7",
  "/assets/js/w11.js?v=web04.7",
  "/assets/js/w111.js?v=web04.7",
  "/assets/img/mo-ariff-logo-900.jpg",
  "/assets/img/mo-ariff-logo-256.png",
  "/assets/img/mo-ariff-icon-192.png",
  "/assets/img/mo-ariff-icon-512.png",
  "/assets/img/mo-ariff-maskable-512.png",
  "/assets/img/mo-ariff-touch-180.png",
  "/assets/img/mo-ariff-favicon-64.png",
  "/assets/img/mo-ariff-favicon-32.png",
  "/assets/img/mo-scanner-icon-512.png",
  "/assets/js/w114.js?v=web04.7",
  "/assets/css/w114.css?v=web04.7",
  "/assets/css/web043.css?v=web04.7",
  "/assets/css/web044.css?v=web04.7",
  "/tools/",
  "/tools/index.html",
  "/tutorials/",
  "/tutorials/index.html",
  "/assets/css/web045-tools.css?v=web04.7",
  "/assets/js/web045-pdf.js?v=web04.7",
  "/assets/js/web045-qr.js?v=web04.7",
  "/assets/js/web045-tools.js?v=web04.7",
  "/assets/js/web044-moci.js?v=web04.7",
  "/assets/js/web047-consent.js?v=web04.7",
  "/assets/css/web048-apps.css?v=web04.7",
  "/assets/js/web048-apps.js?v=web04.7",
  "/assets/shots/web047-image-to-pdf.webp",
  "/assets/shots/web047-image-compress.webp",
  "/assets/shots/web047-qr-code.webp",
  "/assets/shots/web047-pdf-merge.webp",
  "/assets/moci-v1.1.3/sdk-web/mosdk.js?v=web04.7",
  "/assets/moci-v1.1.3/sdk-web/moci.js",
  "/assets/moci-v1.1.3/magic/index.js",
  "/assets/moci-v1.1.3/magic/magic.js?v=web04.7",
  "/assets/moci-v1.1.3/magic/palettes.js",
  "/assets/moci-v1.1.3/magic/settings.js",
  "/assets/moci-v1.1.3/magic/sound.js",
  "/assets/moci-v1.1.3/character/pose.js",
  "/assets/moci-v1.1.3/character/renderer.js",
  "/assets/moci-v1.1.3/emotions/emotions.js",
  "/assets/moci-v1.1.3/brain/brain.js",
  "/assets/moci-v1.1.3/guide/guide.js",
  "/assets/moci-v1.1.3/audio/sound.js",
  "/assets/moci-v1.1.3/assets/moci_arm.webp",
  "/assets/moci-v1.1.3/assets/moci_body.webp",
  "/assets/moci-v1.1.3/assets/moci_hand.webp",
  "/assets/moci-v1.1.3/assets/moci_head.webp",
  "/assets/moci-v1.1.3/assets/moci_hover.webp",
  "/assets/moci-v1.1.3/audio/magic/mo_sound_coin.wav",
  "/assets/moci-v1.1.3/audio/magic/mo_sound_error.wav",
  "/assets/moci-v1.1.3/audio/magic/mo_sound_mouse.wav",
  "/assets/moci-v1.1.3/audio/magic/mo_sound_navigation.wav",
  "/assets/moci-v1.1.3/audio/magic/mo_sound_robot.wav",
  "/assets/moci-v1.1.3/audio/magic/mo_sound_selection.wav",
  "/assets/moci-v1.1.3/audio/magic/mo_sound_startup.wav",
  "/assets/moci-v1.1.3/audio/magic/mo_sound_success.wav",
  "/assets/moci-v1.1.3/audio/magic/mo_sound_tap.wav",
  "/assets/moci-v1.1.3/audio/magic/mo_sound_toggle_off.wav",
  "/assets/moci-v1.1.3/audio/magic/mo_sound_toggle_on.wav",
  "/assets/img/mo-scanner-icon-256.png",
  "/manifest.webmanifest"
];

var BLOCKED_HOSTS = ["nap5k.com", "uplcm.com", "monetag.com", "cdn-cgi", "googletagmanager.com", "google-analytics.com", "doubleclick.net"];
var BLOCKED_PATHS = ["/cdn-cgi/", "tag.min.js", "ad-provider", "ads.txt?"];

function blocked(url) {
  for (var i = 0; i < BLOCKED_HOSTS.length; i++) {
    if (url.hostname.indexOf(BLOCKED_HOSTS[i]) !== -1) return true;
  }
  for (var j = 0; j < BLOCKED_PATHS.length; j++) {
    if (url.pathname.indexOf(BLOCKED_PATHS[j]) !== -1) return true;
  }
  return false;
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(function (cache) {
      return cache.addAll(CORE);
    }).then(function () {
      return self.skipWaiting();
    }).catch(function () {
      /* If one file fails, the worker still serves what it can. */
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (/^moariff-w\d/.test(key) && key !== STATIC_CACHE && key !== RUNTIME_CACHE) return caches.delete(key);
        return null;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url;
  try { url = new URL(request.url); } catch (e) { return; }

  // Block retired advertising endpoints for older pages controlled by this worker.
  if (/(^|\.)(nap5k\.com|uplcm\.com|monetag\.com|oa\.opera\.com|adx\.opera\.com|googlesyndication\.com|doubleclick\.net)$/.test(url.hostname)) {
    event.respondWith(Response.error());
    return;
  }

  // Advertising assets and authorization files bypass the PWA cache.
  if (url.pathname === "/ads.txt" || url.pathname === "/app-ads.txt") return;
  if (url.origin !== self.location.origin) return;
  if (blocked(url)) return;
  if (request.headers.has("x-moariff-no-cache")) return;

  /* Pages: network-first, then cache, then offline page. */
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request, { cache: "no-cache" }).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(RUNTIME_CACHE).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () {
        return caches.match(request, { ignoreSearch: true }).then(function (cached) {
          if (cached) return cached;
          return caches.match("/offline/index.html");
        });
      })
    );
    return;
  }

  /* Static assets: cache-first, then network and store a copy. */
  if (url.pathname.indexOf("/assets/") === 0 || url.pathname === "/manifest.webmanifest" || url.pathname === "/sw.js") {
    event.respondWith(
      caches.match(request, { ignoreSearch: false }).then(function (cached) {
        if (cached) return cached;
        return fetch(request).then(function (response) {
          if (response && response.ok && response.type === "basic") {
            var copy2 = response.clone();
            caches.open(STATIC_CACHE).then(function (cache) { cache.put(request, copy2); });
          }
          return response;
        }).catch(function () {
          return caches.match(request, { ignoreSearch: true });
        });
      })
    );
  }
});
