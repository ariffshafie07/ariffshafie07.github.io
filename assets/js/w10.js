/* W10 — MO.ARIFF AI Studio premium layer.
   No dependencies. No network calls for the assistant.
   Everything here is progressive: the page works without it. */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function lang() { return document.documentElement.lang === "ms" ? "ms" : "en"; }

  /* ---------------------------------------------------------------
     1. Cinematic introduction. Plays once per session. Any click,
        key, scroll or the Skip button ends it. Content is never
        blocked for more than a moment.
     --------------------------------------------------------------- */
  function setupIntro() {
    var intro = document.querySelector("[data-intro]");
    if (!intro) return;
    if (!document.documentElement.classList.contains("intro-pending")) return;

    var mark = intro.querySelector(".intro-mark");
    var heroImg = document.querySelector(".hero-mark");
    var closed = false;
    var autoTimer = null;

    function cleanup() {
      window.removeEventListener("keydown", onKey);
      if (autoTimer) clearTimeout(autoTimer);
    }
    function finish() {
      document.documentElement.classList.remove("intro-pending");
      intro.setAttribute("hidden", "");
      intro.classList.remove("morph", "quick");
      if (mark) { mark.style.transform = ""; mark.classList.remove("morphing"); }
    }
    function onKey(event) {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") close(false);
    }
    /* Reduced motion: never animate the intro. */
    if (reduceMotion) { finish(); return; }
    /* Morph: the intro logo flies to the exact rect of the homepage logo
       while the intro backdrop fades, so the two logos meet seamlessly.
       The homepage is already loaded and rendered behind the intro. */
    function close(useMorph) {
      if (closed) return;
      closed = true;
      cleanup();
      var target = heroImg ? heroImg.getBoundingClientRect() : null;
      var box = mark ? mark.getBoundingClientRect() : null;
      var canMorph = useMorph && !reduceMotion && target && box &&
        target.width > 0 && box.width > 0 &&
        target.bottom > 0 && target.top < window.innerHeight;
      if (canMorph) {
        var dx = (target.left + target.width / 2) - (box.left + box.width / 2);
        var dy = (target.top + target.height / 2) - (box.top + box.height / 2);
        var scale = target.width / box.width;
        intro.classList.add("morph");
        mark.classList.add("morphing");
        void mark.offsetWidth;
        mark.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px) scale(" + scale.toFixed(3) + ")";
        setTimeout(function () {
          finish();
          var art = document.querySelector(".hero-art");
          if (art) art.classList.add("logo-arrive");
        }, 320);
      } else {
        intro.classList.add("quick");
        setTimeout(function () { finish(); intro.classList.remove("quick"); }, 300);
      }
    }

    var skip = intro.querySelector("[data-intro-skip]");
    if (skip) skip.addEventListener("click", function (event) {
      event.stopPropagation();
      event.preventDefault();
      close(false);
    });
    intro.addEventListener("click", function () { close(true); });
    window.addEventListener("keydown", onKey);
    /* No scroll-to-close: on phones a scroll event fires when the browser
       bar moves, which used to dismiss the intro before it could be seen. */
    autoTimer = setTimeout(function () { close(true); }, 900);
  }

  /* ---------------------------------------------------------------
     2. Pointer parallax on the hero mark. Subtle, cheap, disabled
        for reduced motion.
     --------------------------------------------------------------- */
  function setupTilt() {
    var art = document.querySelector("[data-tilt]");
    if (!art || reduceMotion) return;
    var stage = art.querySelector(".logo-3d");
    if (!stage) return;

    /* Interactive emblem (W10.2). Pointer Events only: mouse, touch and
       stylus share one path. A tap/click fires one soft metallic light
       pulse. A drag tilts the emblem toward the finger. Vertical
       scrolling stays free: touch-action is "pan-y" (CSS), so the
       browser owns vertical pans and pointercancel means "the page is
       scrolling, let go smoothly". Idle sway resumes after ~2.6 s. */
    var tx = 0, ty = 0, cx = 0, cy = 0, frame = null, lastInput = 0;
    var fine = window.matchMedia("(pointer: fine)").matches;
    var activeId = null;       /* pointer currently dragging/down */
    var downX = 0, downY = 0, downT = 0, dragged = false;
    var pulseTimer = null;

    function setVars() {
      stage.style.setProperty("--ry", cx.toFixed(2) + "deg");
      stage.style.setProperty("--rx", cy.toFixed(2) + "deg");
      stage.style.setProperty("--mx", (((cx / 14) + 1) / 2 * 100).toFixed(1) + "%");
      stage.style.setProperty("--my", (((cy / 11) + 1) / 2 * 100).toFixed(1) + "%");
    }
    function applyIdleOrTarget(now) {
      var gx = tx, gy = ty;
      if (activeId === null && now - lastInput > 2600) {
        gx = Math.cos(now / 3200) * 5;   /* ry idle */
        gy = Math.sin(now / 2600) * 4;   /* rx idle */
      }
      cx += (gx - cx) * 0.07;
      cy += (gy - cy) * 0.07;
      setVars();
    }
    function loop(now) {
      frame = null;
      if (document.hidden || art.classList.contains("paused")) return;
      applyIdleOrTarget(now || 0);
      frame = requestAnimationFrame(loop);
    }
    function kick() { if (frame === null && !document.hidden) frame = requestAnimationFrame(loop); }
    function stopLoop() { if (frame !== null) { cancelAnimationFrame(frame); frame = null; } }

    function aimAt(clientX, clientY) {
      var r = art.getBoundingClientRect();
      if (!r.width) return;
      var nx = ((clientX - r.left) / r.width) * 2 - 1;
      var ny = ((clientY - r.top) / r.height) * 2 - 1;
      nx = Math.max(-1.4, Math.min(1.4, nx));
      ny = Math.max(-1.4, Math.min(1.4, ny));
      tx = nx * 14;
      ty = -ny * 11;
      lastInput = performance.now();
      kick();
    }
    function aimFar(clientX, clientY) {
      var r = art.getBoundingClientRect();
      var padX = r.width * 0.45, padY = r.height * 0.45;
      return clientX < r.left - padX || clientX > r.right + padX ||
             clientY < r.top - padY || clientY > r.bottom + padY;
    }

    /* One cinematic pulse per tap/click. Restart-safe: retriggering just
       restarts the same soft animation. No flashing: one slow rise/fall. */
    function pulse() {
      art.classList.remove("pulsing");
      void art.offsetWidth;
      art.classList.add("pulsing");
      if (pulseTimer) clearTimeout(pulseTimer);
      pulseTimer = setTimeout(function () { art.classList.remove("pulsing"); }, 950);
    }

    function onDown(event) {
      if (event.button !== undefined && event.button > 0) return;
      activeId = event.pointerId;
      downX = event.clientX; downY = event.clientY;
      downT = performance.now(); dragged = false;
      aimAt(event.clientX, event.clientY);
    }
    function onMove(event) {
      if (event.pointerType === "mouse") {
        if (activeId !== null && event.pointerId !== activeId) return;
        if (aimFar(event.clientX, event.clientY)) { release(true); return; }
        aimAt(event.clientX, event.clientY);
        return;
      }
      /* Touch / stylus: tilt only while this pointer is down on the emblem. */
      if (activeId === null || event.pointerId !== activeId) return;
      var dx = event.clientX - downX, dy = event.clientY - downY;
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) dragged = true;
      aimAt(event.clientX, event.clientY);
    }
    function onUp(event, viaCancel) {
      if (activeId !== null && event.pointerId !== activeId) return;
      var dist = Math.sqrt(Math.pow(event.clientX - downX, 2) + Math.pow(event.clientY - downY, 2));
      var quick = performance.now() - downT < 350;
      activeId = null;
      if (!viaCancel && !dragged && quick && dist < 14) pulse();
      release(false);
    }
    function release(snapIdle) {
      tx = 0; ty = 0;
      if (snapIdle) lastInput = 0;
      kick();
    }

    if (fine) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerleave", function () { release(true); });
      document.addEventListener("mouseout", function (event) {
        if (!event.relatedTarget && event.pointerType !== "touch") release(true);
      });
    }
    art.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", function (event) { onUp(event, false); });
    window.addEventListener("pointercancel", function (event) { onUp(event, true); });
    art.addEventListener("mouseleave", function () { release(true); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stopLoop(); else kick();
    });
    new MutationObserver(function () {
      if (art.classList.contains("paused")) stopLoop(); else kick();
    }).observe(art, { attributes: true, attributeFilter: ["class"] });
    kick();
  }

  /* ---------------------------------------------------------------
     2b. Living homepage logo (W10.2). CSS does the light work; JS
        only pauses it when the tab is hidden or the emblem is off
        screen, for mobile battery. The original artwork file,
        shape, colours and proportions are unchanged.
     --------------------------------------------------------------- */
  function setupLivingLogo() {
    var art = document.querySelector(".hero-art");
    if (!art || reduceMotion) return;
    art.classList.add("logo-live");
    var visible = true;
    function sync() {
      art.classList.toggle("paused", !(visible && !document.hidden));
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) { visible = entry.isIntersecting; sync(); });
      }, { rootMargin: "60px", threshold: 0.02 }).observe(art);
    }
    document.addEventListener("visibilitychange", sync);
    sync();
  }

  /* ---------------------------------------------------------------
     3. Animated phone preview with the real screenshots.
     --------------------------------------------------------------- */
  function setupPhone() {
    var phone = document.querySelector("[data-phone]");
    if (!phone) return;
    var image = phone.querySelector("[data-phone-img]");
    var dots = Array.prototype.slice.call(phone.querySelectorAll("[data-phone-go]"));
    if (!image || !dots.length) return;
    var current = 0;

    function show(i) {
      var dot = dots[i];
      if (!dot) return;
      if (dot.getAttribute("data-src") === image.getAttribute("src")) { current = i; return; }
      current = i;
      dots.forEach(function (d, k) { d.classList.toggle("on", k === i); });
      image.classList.add("swap");
      setTimeout(function () {
        image.setAttribute("src", dot.getAttribute("data-src"));
        image.setAttribute("alt", dot.getAttribute("data-alt") || "");
        image.classList.remove("swap");
      }, reduceMotion ? 0 : 200);
    }

    dots.forEach(function (dot, i) { dot.addEventListener("click", function () { show(i); }); });
    var timer = null;
    function start() {
      if (reduceMotion) return;
      stop();
      timer = setInterval(function () { show((current + 1) % dots.length); }, 5200);
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    phone.addEventListener("pointerenter", stop);
    phone.addEventListener("pointerleave", start);
    var inView = false;
    function syncPhone() {
      if (inView && !document.hidden) start(); else stop();
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { inView = e.isIntersecting; syncPhone(); });
      }, { threshold: 0.4 }).observe(phone);
    } else { inView = true; syncPhone(); }
    document.addEventListener("visibilitychange", syncPhone);
  }

  /* ---------------------------------------------------------------
     4. Back to top.
     --------------------------------------------------------------- */
  function setupTop() {
    var btn = document.querySelector("[data-top]");
    if (!btn) return;
    var shown = false;
    function check() {
      var want = window.scrollY > 620;
      if (want !== shown) { shown = want; btn.hidden = !want; }
    }
    btn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
    window.addEventListener("scroll", check, { passive: true });
    check();
  }

  /* ---------------------------------------------------------------
     5. Page transitions. Same-site links fade out quickly.
     --------------------------------------------------------------- */
  function setupTransitions() {
    if (reduceMotion) return;
    document.addEventListener("click", function (event) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      var link = event.target.closest("a");
      if (!link) return;
      var href = link.getAttribute("href");
      if (!href || href.charAt(0) === "#" || link.target === "_blank" || link.hasAttribute("download")) return;
      var url;
      try { url = new URL(link.href, location.href); } catch (e) { return; }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      event.preventDefault();
      document.documentElement.classList.add("leaving");
      setTimeout(function () { location.href = url.href; }, 170);
    });
  }

  /* ---------------------------------------------------------------
     6. Mobile navigation: close on Escape and on outside click.
     --------------------------------------------------------------- */
  function setupMenu() {
    var nav = document.querySelector("[data-nav]");
    var toggle = document.querySelector("[data-menu]");
    if (!nav || !toggle) return;
    function close() { nav.setAttribute("data-open", "false"); toggle.setAttribute("aria-expanded", "false"); }
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    document.addEventListener("click", function (e) {
      if (!e.target.closest("[data-nav]") && !e.target.closest("[data-menu]")) close();
    });
    nav.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", close); });
  }

  /* ---------------------------------------------------------------
     7. Screenshot dialog close (the W09 markup had no close button).
     --------------------------------------------------------------- */
  function setupDialogClose() {
    var dialog = document.querySelector("[data-shot-dialog]");
    if (!dialog) return;
    dialog.querySelectorAll("[data-shot-close]").forEach(function (btn) {
      btn.addEventListener("click", function () { dialog.close(); });
    });
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
  }

  /* ---------------------------------------------------------------
     8. Enquiry composer. It never sends anything itself: it builds a
        GitHub issue link and a copyable message. No fake addresses.
     --------------------------------------------------------------- */
  function setupEnquiry() {
    var open = document.querySelector("[data-enquiry-open]");
    var copy = document.querySelector("[data-enquiry-copy]");
    if (!open || !copy) return;
    var topic = document.querySelector("[data-enquiry-topic]");
    var text = document.querySelector("[data-enquiry-text]");
    var note = document.querySelector("[data-enquiry-note]");

    function body() {
      var t = (text && text.value || "").trim();
      var s = (topic && topic.value) || "Enquiry";
      return "**Topic:** " + s + "\n\n" + (t || "(no message written yet)") +
        "\n\n---\nSent from the MO.ARIFF AI Studio website. No private documents were attached.";
    }

    open.addEventListener("click", function () {
      var t = (text && text.value || "").trim();
      if (!t) {
        if (note) note.textContent = lang() === "ms"
          ? "Tulis mesej dahulu, kemudian tekan butang ini."
          : "Write a message first, then press this button.";
        if (text) text.focus();
        return;
      }
      var url = "https://github.com/ariffshafie07/ariffshafie07.github.io/issues/new?title=" +
        encodeURIComponent("[" + ((topic && topic.value) || "Enquiry") + "] Website enquiry") +
        "&body=" + encodeURIComponent(body());
      window.open(url, "_blank", "noopener");
    });

    copy.addEventListener("click", function () {
      var value = body();
      var done = function () {
        copy.textContent = lang() === "ms" ? "Disalin" : "Copied";
        setTimeout(function () { copy.textContent = lang() === "ms" ? "Salin mesej" : "Copy message"; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(done, function () {});
      } else {
        var area = document.createElement("textarea");
        area.value = value; document.body.appendChild(area); area.select();
        try { document.execCommand("copy"); done(); } catch (e) {}
        document.body.removeChild(area);
      }
    });
  }

  /* ---------------------------------------------------------------
     Boot
     --------------------------------------------------------------- */
  function init() {
    setupIntro();
    setupTilt();
    setupLivingLogo();
    setupPhone();
    setupTop();
    setupTransitions();
    setupMenu();
    setupDialogClose();
    setupEnquiry();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
