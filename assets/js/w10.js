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

    function cleanup() {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    }
    function finish() {
      document.documentElement.classList.remove("intro-pending");
      try { sessionStorage.setItem("moariff-intro-w101", "1"); } catch (e) {}
      intro.setAttribute("hidden", "");
      if (mark) mark.style.transform = "";
    }
    function onScroll() { close(true); }
    function onKey(event) {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") close(true);
    }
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
        target.width > 0 && box.width > 0;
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
        }, 620);
      } else {
        intro.classList.add("quick");
        setTimeout(finish, 260);
      }
    }

    var skip = intro.querySelector("[data-intro-skip]");
    if (skip) skip.addEventListener("click", function (event) {
      event.stopPropagation();
      close(false);
    });
    intro.addEventListener("click", function () { close(true); });
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    setTimeout(function () { close(true); }, 1500);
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
     9. MO. Assistant.
        A local, rule-based guide. It scores keywords against a small
        knowledge base and answers with text that is already published
        on this site. It never generates new facts and never calls a
        network service.
     --------------------------------------------------------------- */
  var KB = [
    {
      id: "scanner",
      en: ["scanner", "mo scanner", "scan", "document", "pdf", "ocr", "paper"],
      ms: ["pengimbas", "imbas", "dokumen", "kertas", "teks"],
      reply: {
        en: "MO. SCANNER is our Android document app. It scans paper into clean PDFs, runs OCR offline for editable text, and includes 16 document tools plus signing and a local MC wallet. Version 1.0.2 (code 19) is signed and checked. The download link is not open yet.",
        ms: "MO. SCANNER ialah aplikasi dokumen Android kami. Ia mengimbas kertas menjadi PDF bersih, menjalankan OCR di luar talian untuk teks yang boleh disunting, dan mempunyai 16 alat dokumen, tandatangan serta dompet MC setempat. Versi 1.0.2 (kod 19) telah ditandatangani dan disemak. Pautan muat turun belum dibuka."
      },
      links: [{ en: "Product page", ms: "Halaman produk", href: "/apps/mo-scanner/" }]
    },
    {
      id: "install",
      en: ["install", "apk", "download", "sideload", "unknown sources", "when can i get"],
      ms: ["pasang", "pemasangan", "memasang", "dipasang", "pasangkan", "muat turun", "muat", "sumber tidak diketahui"],
      reply: {
        en: "The installation guide explains the steps: allow installs from your browser or file manager, open the APK, confirm the update, then open the app. The public download is still closed, so the guide is there for when the signed build is approved.",
        ms: "Panduan pemasangan menerangkan langkahnya: benarkan pemasangan daripada pelayar atau pengurus fail, buka APK, sahkan kemas kini, kemudian buka aplikasi. Muat turun awam masih ditutup, jadi panduan itu tersedia untuk apabila binaan bertandatangan diluluskan."
      },
      links: [{ en: "Installation guide", ms: "Panduan pemasangan", href: "/apps/mo-scanner/install/" }]
    },
    {
      id: "trouble",
      en: ["problem", "error", "crash", "not working", "bug", "stuck", "slow", "cannot open"],
      ms: ["masalah", "ralat", "terhenti", "tidak berfungsi", "pepijat", "tersekat", "lambat", "tidak boleh buka"],
      reply: {
        en: "Try these first: close and reopen the app, check free storage, and restart the phone. If the problem stays, send the app version (1.0.2, code 19), your Android version, the phone model and the exact error text. Use the Support page or the enquiry box on this page.",
        ms: "Cuba ini dahulu: tutup dan buka semula aplikasi, semak ruang storan, dan mulakan semula telefon. Jika masalah kekal, hantar versi aplikasi (1.0.2, kod 19), versi Android, model telefon dan teks ralat yang tepat. Gunakan halaman Sokongan atau kotak pertanyaan di halaman ini."
      },
      links: [{ en: "Support", ms: "Sokongan", href: "/support/" }]
    },
    {
      id: "price",
      en: ["price", "cost", "free", "pay", "subscription", "coin", "mc"],
      ms: ["harga", "kos", "percuma", "bayar", "langganan", "syiling"],
      reply: {
        en: "MO. SCANNER installs without an account and without a subscription. Some optional tools use MC coins kept in a local wallet. This website shows no prices for unreleased apps, and no date is promised for them.",
        ms: "MO. SCANNER boleh dipasang tanpa akaun dan tanpa langganan. Sesetengah alat pilihan menggunakan syiling MC dalam dompet setempat. Laman ini tidak menyiarkan harga untuk aplikasi yang belum dikeluarkan, dan tiada tarikh dijanjikan."
      }
    },
    {
      id: "privacy",
      en: ["privacy", "data", "upload", "safe", "personal", "gdpr", "pdpa", "cookie"],
      ms: ["privasi", "data", "muat naik", "selamat", "peribadi", "kuki"],
      reply: {
        en: "Documents stay on your device: scanning, OCR and export happen locally, with no account and no upload to us. The website uses Monetag advertising cookies on the homepage only. Where prior consent is required, ads wait for your choice. You can change it in Cookie settings in the footer.",
        ms: "Dokumen kekal pada peranti anda: imbasan, OCR dan eksport berlaku secara setempat, tanpa akaun dan tanpa muat naik kepada kami. Laman web menggunakan kuki iklan Monetag di halaman utama sahaja. Di kawasan yang memerlukan persetujuan, iklan menunggu pilihan anda. Anda boleh menukarnya di Tetapan kuki di kaki halaman."
      },
      links: [{ en: "Privacy policy", ms: "Dasar privasi", href: "/apps/mo-scanner/privacy/" }]
    },
    {
      id: "ads",
      en: ["ad", "ads", "advert", "monetag", "banner", "popup"],
      ms: ["iklan", "pengiklanan"],
      reply: {
        en: "The Cloudflare site can show Monetag In-Page Push ads on the homepage only. No popunders, no redirects and no push notification requests. In regions where prior consent is required, ads load only after you accept. Your saved choice is always respected.",
        ms: "Laman Cloudflare boleh memaparkan iklan In-Page Push Monetag di halaman utama sahaja. Tiada popunder, tiada ubah hala dan tiada permintaan notifikasi tolak. Di kawasan yang memerlukan persetujuan, iklan dimuatkan hanya selepas anda menerima. Pilihan anda sentiasa dihormati."
      }
    },
    {
      id: "services",
      en: ["service", "hire", "quote", "project", "build for me", "custom", "business", "invoice", "website"],
      ms: ["perkhidmatan", "upah", "sebut harga", "projek", "tersuai", "perniagaan", "invois", "laman web"],
      reply: {
        en: "The studio takes on custom Android apps, business work systems, product design and maintenance. The services section lists each one, with a four-step process: talk, plan, build and test, launch and care. Use the enquiry box below it to start.",
        ms: "Studio menerima projek aplikasi Android tersuai, sistem kerja perniagaan, reka bentuk produk dan penyelenggaraan. Bahagian perkhidmatan menyenaraikan setiap satu, dengan proses empat langkah: perbincangan, pelan, bina dan uji, lancar dan jaga. Gunakan kotak pertanyaan di bawahnya untuk bermula."
      },
      links: [{ en: "Services", ms: "Perkhidmatan", href: "#services" }, { en: "Enquiries", ms: "Pertanyaan", href: "#contact" }]
    },
    {
      id: "apps",
      en: ["app", "apps", "catalogue", "catalog", "product", "release", "biz", "browser", "blocker", "ara"],
      ms: ["aplikasi", "katalog", "produk", "keluaran", "pelayar", "penyekat"],
      reply: {
        en: "One app is ready for release: MO. SCANNER. Five more are in development: MO. BIZ, ARA Personal, ARA Business, MO. BROWSER and MO. AD BLOCKER. No build or date is published for those five.",
        ms: "Satu aplikasi sedia untuk dikeluarkan: MO. SCANNER. Lima lagi dalam pembangunan: MO. BIZ, ARA Personal, ARA Business, MO. BROWSER dan MO. AD BLOCKER. Tiada binaan atau tarikh diterbitkan untuk lima itu."
      },
      links: [{ en: "Catalogue", ms: "Katalog", href: "/apps/" }]
    },
    {
      id: "tools",
      en: ["tool", "tools", "utility", "utilities", "image", "qr", "compress", "convert", "online"],
      ms: ["alat", "utiliti", "imej", "kod qr", "mampat", "tukar"],
      reply: {
        en: "No browser tool is available yet. PDF utilities are in build; image conversion, image compression, QR generation and business productivity tools are planned. The utilities section marks each one honestly.",
        ms: "Belum ada alat pelayar yang tersedia. Alatan PDF sedang dibina; penukaran imej, mampatan imej, penjana kod QR dan alat produktiviti perniagaan masih dalam rancangan. Bahagian utiliti menandakan setiap satu dengan jujur."
      },
      links: [{ en: "Utilities", ms: "Alatan", href: "#tools" }]
    },
    {
      id: "contact",
      en: ["contact", "email", "reach", "talk", "message", "enquiry", "inquiry", "support"],
      ms: ["hubungi", "e-mel", "berhubung", "mesej", "pertanyaan", "sokongan"],
      reply: {
        en: "No official email address is published yet, and we will not show one that nobody monitors. Use the enquiry box on this page to open a GitHub issue with your message, or the Support page for help with the app.",
        ms: "Tiada alamat e-mel rasmi diterbitkan lagi, dan kami tidak akan menyiarkan alamat yang tidak dipantau. Gunakan kotak pertanyaan di halaman ini untuk membuka isu GitHub dengan mesej anda, atau halaman Sokongan untuk bantuan aplikasi."
      },
      links: [{ en: "Enquiries", ms: "Pertanyaan", href: "#contact" }, { en: "Support", ms: "Sokongan", href: "/support/" }]
    },
    {
      id: "studio",
      en: ["studio", "who", "company", "team", "about", "malaysia", "brand"],
      ms: ["studio", "siapa", "syarikat", "pasukan", "tentang", "jenama"],
      reply: {
        en: "MO.ARIFF AI Studio is a digital product studio based in Malaysia. We design and build Android apps and simple business systems. Our tagline is: CINEMATIC MARKETING. POWERED BY AI.",
        ms: "MO.ARIFF AI Studio ialah studio produk digital yang berpangkalan di Malaysia. Kami mereka dan membina aplikasi Android serta sistem perniagaan yang ringkas. Slogan kami: CINEMATIC MARKETING. POWERED BY AI."
      },
      links: [{ en: "About the studio", ms: "Tentang studio", href: "#studio" }]
    },
    {
      id: "thanks",
      en: ["thank", "thanks", "terima kasih"],
      ms: ["terima kasih", "thanks"],
      reply: {
        en: "You are welcome. Ask again any time.",
        ms: "Sama-sama. Tanya lagi bila-bila masa."
      }
    }
  ];

  var FALLBACK = {
    en: "I did not find that in the published information. I can help with MO. SCANNER, installation, troubleshooting, privacy, prices, services, the app catalogue, browser tools and contact options. For anything else, use the enquiry box on this page.",
    ms: "Saya tidak menemui perkara itu dalam maklumat yang diterbitkan. Saya boleh membantu tentang MO. SCANNER, pemasangan, penyelesaian masalah, privasi, harga, perkhidmatan, katalog aplikasi, alatan pelayar dan cara menghubungi. Untuk perkara lain, gunakan kotak pertanyaan di halaman ini."
  };

  var SUGGESTIONS = {
    en: ["What is MO. SCANNER?", "How do I install it?", "Is my data private?", "Can I hire the studio?"],
    ms: ["Apa itu MO. SCANNER?", "Bagaimana memasangnya?", "Adakah data saya peribadi?", "Bolehkah saya upah studio?"]
  };

  function score(entry, query) {
    var q = " " + query.toLowerCase().replace(/[^a-z0-9\u00c0-\u024f\s]/g, " ").replace(/\s+/g, " ") + " ";
    var points = 0;
    entry.en.concat(entry.ms).forEach(function (word) {
      if (q.indexOf(" " + word + " ") !== -1) points += word.indexOf(" ") === -1 ? 2 : 3;
      else if (word.length > 3 && q.indexOf(word) !== -1) points += 1;
    });
    return points;
  }

  function answer(query) {
    var best = null, bestScore = 0;
    KB.forEach(function (entry) {
      var s = score(entry, query);
      if (s > bestScore) { bestScore = s; best = entry; }
    });
    if (!best || bestScore < 2) return { text: FALLBACK[lang()], links: [] };
    return { text: best.reply[lang()] || best.reply.en, links: best.links || [] };
  }

  function setupChat() {
    var panel = document.querySelector("[data-chat]");
    var fab = document.querySelector("[data-chat-open]");
    if (!panel || !fab) return;
    var log = panel.querySelector("[data-chat-log]");
    var form = panel.querySelector("[data-chat-form]");
    var input = panel.querySelector("[data-chat-input]");
    var suggest = panel.querySelector("[data-chat-suggest]");
    var closeBtn = panel.querySelector("[data-chat-close]");
    var history = [];
    var opened = false;

    try {
      var saved = sessionStorage.getItem("moariff-chat-w10");
      if (saved) history = JSON.parse(saved) || [];
    } catch (e) {}

    function save() {
      try { sessionStorage.setItem("moariff-chat-w10", JSON.stringify(history.slice(-20))); } catch (e) {}
    }

    function add(role, text, links) {
      var div = document.createElement("div");
      div.className = "msg " + (role === "me" ? "me" : "bot");
      div.textContent = text;
      if (links && links.length) {
        var ul = document.createElement("ul");
        links.forEach(function (l) {
          var li = document.createElement("li");
          var a = document.createElement("a");
          a.href = l.href;
          a.textContent = l[lang()] || l.en;
          if (l.href.charAt(0) === "#") a.addEventListener("click", function () { close(); });
          li.appendChild(a); ul.appendChild(li);
        });
        div.appendChild(ul);
      }
      log.appendChild(div);
      log.scrollTop = log.scrollHeight;
      return div;
    }

    function reply(query) {
      var res = answer(query);
      add("bot", res.text, res.links);
      history.push({ r: "bot", t: res.text });
      save();
    }

    function send(query) {
      var q = (query || "").trim();
      if (!q) return;
      add("me", q);
      history.push({ r: "me", t: q });
      save();
      setTimeout(function () { reply(q); }, 260);
    }

    function chips() {
      suggest.textContent = "";
      SUGGESTIONS[lang()].forEach(function (q) {
        var b = document.createElement("button");
        b.type = "button"; b.textContent = q;
        b.addEventListener("click", function () { send(q); });
        suggest.appendChild(b);
      });
    }

    function open() {
      panel.hidden = false;
      fab.setAttribute("aria-expanded", "true");
      if (!opened) {
        opened = true;
        if (history.length) {
          history.forEach(function (m) { add(m.r, m.t); });
        } else {
          add("bot", lang() === "ms"
            ? "Hai. Saya MO. Assistant, panduan setempat untuk laman ini. Saya menjawab daripada maklumat yang diterbitkan di sini sahaja. Saya bukan AI generatif dan saya tidak mencipta fakta baharu. Apa yang boleh saya bantu?"
            : "Hello. I am MO. Assistant, a local guide for this site. I answer from information already published here. I am not a generative AI and I do not create new facts. What can I help with?");
        }
      }
      if (input) setTimeout(function () { input.focus(); }, 60);
    }

    function close() {
      panel.hidden = true;
      fab.setAttribute("aria-expanded", "false");
      fab.focus();
    }

    fab.addEventListener("click", function () { panel.hidden ? open() : close(); });
    if (closeBtn) closeBtn.addEventListener("click", close);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) close(); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      send(input.value);
      input.value = "";
    });

    chips();
    document.querySelectorAll("[data-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () { setTimeout(chips, 0); });
    });
  }

  /* ---------------------------------------------------------------
     10. Keep the chat button clear of the cookie banner when it shows.
     --------------------------------------------------------------- */
  function setupConsentClearance() {
    var box = document.querySelector("[data-consent]");
    if (!box) return;
    function sync() { document.body.classList.toggle("consent-open", !box.hidden); }
    new MutationObserver(sync).observe(box, { attributes: true, attributeFilter: ["hidden"] });
    sync();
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
    setupChat();
    setupConsentClearance();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
