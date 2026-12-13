/* MO.ARIFF AI Studio — W11.3 Silver Magic Interaction System.
   Expanding silver light ripples with sparkles on intentional taps
   and clicks, a soft silver light that follows the mouse, and a
   silver trail that follows a sliding finger during native scroll.
   Lightweight, no network, no libs. Effects never intercept clicks,
   touches or scrolling, are never applied to advertising slots or
   consent controls, pause when the page is hidden, and are off for
   reduced-motion visitors. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) return;

  var finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
  var coarsePointer = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  var MAX_SPARKS = 12, MAX_TRAIL = 16;

  var layer = document.createElement("div");
  layer.className = "magic-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);

  var sparkPool = [], trailPool = [], ripplePool = [], fingerPool = [];
  var activeSparks = 0, activeTrail = 0, activeRipples = 0, activeFinger = 0;
  var MAX_FINGER_TRAIL = 24;
  var idleRaf = null, rafRunning = false;

  function isExcluded(node) {
    // No effects inside ad slots or the cookie consent banner.
    return !!(node && node.closest && node.closest("[data-ad-slot], [data-consent], .consent-banner, .cookie-panel"));
  }

  function spawnSpark(x, y) {
    if (activeSparks >= MAX_SPARKS) return;
    var el = sparkPool.pop();
    if (!el) {
      if (layer.childElementCount > 64) return;
      el = document.createElement("span");
      el.className = "magic-spark";
    }
    var size = 4 + Math.random() * 5;
    el.style.width = el.style.height = size.toFixed(1) + "px";
    el.style.left = (x + (Math.random() * 44 - 22)).toFixed(0) + "px";
    el.style.top = (y + (Math.random() * 44 - 22)).toFixed(0) + "px";
    var dx = (Math.random() * 36 - 18).toFixed(0);
    var dy = (-(10 + Math.random() * 26)).toFixed(0);
    el.style.setProperty("--sx", dx + "px");
    el.style.setProperty("--sy", dy + "px");
    layer.appendChild(el);
    activeSparks++;
    el.addEventListener("animationend", function end() {
      el.removeEventListener("animationend", end);
      if (el.parentNode) el.parentNode.removeChild(el);
      activeSparks--;
      sparkPool.push(el);
    });
  }

  function spawnTrail(x, y) {
    if (activeTrail >= MAX_TRAIL) return;
    var el = trailPool.pop();
    if (!el) {
      if (layer.childElementCount > 64) return;
      el = document.createElement("span");
      el.className = "magic-spark";
    }
    var size = 3 + Math.random() * 4;
    el.style.width = el.style.height = size.toFixed(1) + "px";
    el.style.left = (x + (Math.random() * 16 - 8)).toFixed(0) + "px";
    el.style.top = (y + (Math.random() * 16 - 8)).toFixed(0) + "px";
    el.style.setProperty("--sx", (Math.random() * 12 - 6).toFixed(0) + "px");
    el.style.setProperty("--sy", (-Math.random() * 12).toFixed(0) + "px");
    layer.appendChild(el);
    activeTrail++;
    el.addEventListener("animationend", function end() {
      el.removeEventListener("animationend", end);
      if (el.parentNode) el.parentNode.removeChild(el);
      activeTrail--;
      trailPool.push(el);
    });
  }

  /* Finger trail (W11.2): small silver sparks left behind a sliding
     finger. Pooled and capped like the mouse trail, so long swipes
     stay cheap on battery and GPU. */
  function spawnFingerTrail(x, y) {
    if (activeFinger >= MAX_FINGER_TRAIL) return;
    var el = fingerPool.pop();
    if (!el) {
      if (layer.childElementCount > 72) return;
      el = document.createElement("span");
      el.className = "magic-trail";
    }
    var size = 5 + Math.random() * 8;
    el.style.width = el.style.height = size.toFixed(1) + "px";
    el.style.left = (x + (Math.random() * 24 - 12)).toFixed(0) + "px";
    el.style.top = (y + (Math.random() * 24 - 12)).toFixed(0) + "px";
    el.style.setProperty("--fx", (Math.random() * 14 - 7).toFixed(0) + "px");
    el.style.setProperty("--fy", (-(4 + Math.random() * 14)).toFixed(0) + "px");
    layer.appendChild(el);
    activeFinger++;
    el.addEventListener("animationend", function end() {
      el.removeEventListener("animationend", end);
      if (el.parentNode) el.parentNode.removeChild(el);
      activeFinger--;
      fingerPool.push(el);
    });
  }

  function spawnRipple(x, y, wide) {
    if (activeRipples >= 3) return;
    var el = ripplePool.pop();
    if (!el) {
      if (layer.childElementCount > 64) return;
      el = document.createElement("span");
      el.className = "magic-ripple";
    }
    if (wide) el.classList.add("wide"); else el.classList.remove("wide");
    var d = wide ? 92 : 64;
    el.style.width = el.style.height = d + "px";
    el.style.left = x + "px";
    el.style.top = y + "px";
    layer.appendChild(el);
    activeRipples++;
    el.addEventListener("animationend", function end() {
      el.removeEventListener("animationend", end);
      if (el.parentNode) el.parentNode.removeChild(el);
      activeRipples--;
      ripplePool.push(el);
    });
  }

  function burst(x, y, count, wide) {
    spawnRipple(x, y, wide);
    for (var i = 0; i < count; i++) spawnSpark(x, y);
  }

  var lastTouchTap = null;

  /* -------- Intentional taps (touch / pen): short, still presses.
     Movement is tracked so a scroll never fires a ripple. A slide
     or swipe instead shows the W11.3 finger light and leaves a
     fading trail. W11.3: native scrolling fires pointercancel and
     stops pointermove, so the finger is also tracked with passive
     touch events (touchstart/touchmove/touchend/touchcancel), which
     keep firing during a native scroll. Nothing calls
     preventDefault, so normal scrolling is never blocked. -------- */
  var fingerGlow = document.createElement("span");
  fingerGlow.className = "magic-finger-glow";
  layer.appendChild(fingerGlow);
  function showFingerGlow(x, y) {
    fingerGlow.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
    fingerGlow.classList.add("on");
  }
  function hideFingerGlow() { fingerGlow.classList.remove("on"); }

  var press = null;
  var touchActive = false;

  function moveFinger(x, y, target) {
    if (!press) return;
    if (press.excluded || isExcluded(target)) { hideFingerGlow(); press.dragging = false; return; }
    if (document.visibilityState !== "visible") return;
    var dx = x - press.x, dy = y - press.y;
    if (!press.dragging && dx * dx + dy * dy <= 144) return; // still a tap so far
    press.dragging = true;
    showFingerGlow(x, y);
    var tx = x - press.lastX, ty = y - press.lastY;
    var now = Date.now();
    if (now - press.lastT > 35 && (tx * tx + ty * ty) > 64) {
      press.lastT = now; press.lastX = x; press.lastY = y;
      spawnFingerTrail(x, y);
    }
  }

  window.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse") return; // mouse handled below
    press = {
      x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId,
      excluded: isExcluded(e.target), dragging: false,
      lastX: e.clientX, lastY: e.clientY, lastT: 0
    };
  }, { passive: true });

  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "mouse" || !press || e.pointerId !== press.id) return;
    moveFinger(e.clientX, e.clientY, e.target);
  }, { passive: true });

  /* W11.3 touch tracking: keeps working after the browser takes
     over the gesture for native scrolling (pointercancel). */
  window.addEventListener("touchstart", function (e) {
    if (!e.touches || e.touches.length !== 1) return;
    var t = e.touches[0];
    touchActive = true;
    if (!press) {
      press = {
        x: t.clientX, y: t.clientY, t: Date.now(), id: -1,
        excluded: isExcluded(e.target), dragging: false,
        lastX: t.clientX, lastY: t.clientY, lastT: 0
      };
    }
  }, { passive: true });

  window.addEventListener("touchmove", function (e) {
    if (!e.touches || e.touches.length < 1) return;
    var t = e.touches[0];
    moveFinger(t.clientX, t.clientY, e.target);
  }, { passive: true });

  window.addEventListener("touchend", function () {
    touchActive = false;
    hideFingerGlow(); // trail sparks fade on their own after release
    /* press stays until pointerup so a tap can still ripple; if no
       pointerup follows a scroll, the next touchstart resets it. */
  }, { passive: true });

  window.addEventListener("touchcancel", function () {
    touchActive = false;
    press = null;
    hideFingerGlow();
  }, { passive: true });

      window.addEventListener("pointerup", function (e) {
    if (e.pointerType === "mouse") return;
    if (!press || e.pointerId !== press.id) { press = null; hideFingerGlow(); return; }
    var dx = e.clientX - press.x, dy = e.clientY - press.y;
    var moved = Math.sqrt(dx * dx + dy * dy);
    var held = Date.now() - press.t;
    press = null;
    hideFingerGlow(); // trail sparks fade on their own after release
    if (moved > 14 || held > 350) return; // a scroll or a long press, not a tap
    if (isExcluded(e.target)) return;
    if (document.visibilityState !== "visible") return;
    lastTouchTap = { x: e.clientX, y: e.clientY, t: Date.now() };
    burst(e.clientX, e.clientY, 5, false);
  }, { passive: true });

  window.addEventListener("pointercancel", function () {
    /* Native scrolling cancels pointer events; touch tracking (if
       active) keeps the trail alive, so do not stop then. */
    if (touchActive) return;
    press = null; hideFingerGlow();
  }, { passive: true });

  /* -------- Mouse: silver light follows the cursor, a gentle
     particle trail behind it, and a light ripple on click.
     Always wired, but only mouse pointer events ever show it, so
     touch-only phones never see a cursor light. This also works on
     hybrid devices that report a coarse primary pointer. -------- */
  {
    var cursorEl = document.createElement("span");
    cursorEl.className = "magic-cursor";
    layer.appendChild(cursorEl);

    var tx = -100, ty = -100, cx = -100, cy = -100, shown = false;
    var lastTrailX = -999, lastTrailY = -999, lastTrailT = 0;

    function loop() {
      rafRunning = true;
      cx += (tx - cx) * 0.18;
      cy += (ty - cy) * 0.18;
      cursorEl.style.transform = "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0)";
      if (Math.abs(tx - cx) > 0.6 || Math.abs(ty - cy) > 0.6) {
        idleRaf = requestAnimationFrame(loop);
      } else {
        rafRunning = false;
        idleRaf = null;
      }
    }
    function kick() { if (!rafRunning && document.visibilityState === "visible") idleRaf = requestAnimationFrame(loop); }

    window.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX; ty = e.clientY;
      if (!shown) { shown = true; cx = tx; cy = ty; cursorEl.classList.add("on"); }
      kick();
      var dx = tx - lastTrailX, dy = ty - lastTrailY;
      var now = Date.now();
      if (now - lastTrailT > 70 && (dx * dx + dy * dy) > 64) {
        lastTrailT = now; lastTrailX = tx; lastTrailY = ty;
        spawnTrail(tx, ty);
      }
    }, { passive: true });

    window.addEventListener("pointerover", function (e) {
      if (e.pointerType !== "mouse") return;
      var hot = e.target && e.target.closest && e.target.closest("a, button, input, select, textarea, summary, [data-tilt], .bn-tab, .card, .search-result");
      cursorEl.classList.toggle("hot", !!hot);
    }, { passive: true });

    window.addEventListener("click", function (e) {
      if (isExcluded(e.target)) return;
      if (document.visibilityState !== "visible") return;
      /* A touch tap also fires a synthetic click; the ripple already
         fired on pointerup, so do not fire it twice. */
      if (lastTouchTap && Date.now() - lastTouchTap.t < 800) {
        var tdx = e.clientX - lastTouchTap.x, tdy = e.clientY - lastTouchTap.y;
        if (tdx * tdx + tdy * tdy < 900) return;
      }
      burst(e.clientX, e.clientY, 3, true);
    }, { passive: true });

    window.addEventListener("pointerleave", function () {
      cursorEl.classList.remove("on"); shown = false;
    }, { passive: true });

    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState !== "visible") { hideFingerGlow(); press = null; touchActive = false; }
      if (document.visibilityState !== "visible" && idleRaf) { cancelAnimationFrame(idleRaf); idleRaf = null; rafRunning = false; }
      else if (document.visibilityState === "visible") kick();
    });
  }

  /* -------- Language row in the More sheet (W11.1).
     On the smallest phones the header language toggle moves into
     the More sheet; both toggles always show the same state. -------- */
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
