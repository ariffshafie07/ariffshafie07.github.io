/* WEB04.4.2–WEB04.6 — MOCI Unified Assistant + MO. MAGIC host layer.
   - Reuses /assets/moci-v1.1.3/ SDK unchanged (MoSdk).
   - MOCI is the only website assistant, bottom-right.
   - Replies are short (1–3 sentences), with action buttons and Read More links.
   - The old site assistant knowledge is merged into MOCI through the SDK brain.
   - MO. MAGIC TOUCH and TRAIL run from the SDK, on by default for new
     visitors, with saved preferences, palette and a small settings panel.
   - WEB04.7: MAGIC SOUND is disabled on this website only. The shared SDK is
     unchanged, so Android and Mini App hosts keep their own sound settings.
   - Reduced motion is respected.
   - EN/BM follows the site language switch. No network calls, no ads. */
import { MoSdk } from "/assets/moci-v1.1.3/sdk-web/mosdk.js?v=web04.7";
import { listPalettes } from "/assets/moci-v1.1.3/magic/palettes.js";

(function () {
  "use strict";

  var SIGNATURE_PALETTE = "cosmicPurple";
  var isStandaloneApp = !!(document.body && document.body.classList.contains("app-body"));

  function lang() {
    return document.documentElement.lang === "ms" ? "ms" : "en";
  }

  /* -----------------------------------------------------------------
     Short, friendly, actionable knowledge. Each topic has:
     - reply: 1–3 short sentences
     - links: action buttons (primary next steps)
     - more: Read More links to detailed guides and pages
     ----------------------------------------------------------------- */
  var KB = [
    {
      id: "identity",
      title: { en: "Who is MOCI?", ms: "Siapa MOCI?" },
      en: ["who are you", "who r u", "what are you", "your name", "who is moci", "about moci", "moci", "are you human", "are you a bot", "are you ai"],
      ms: ["siapa awak", "siapa anda", "siapa kamu", "awak siapa", "anda siapa", "nama awak", "nama anda", "moci", "adakah awak manusia", "adakah anda bot"],
      reply: {
        en: "I am MOCI, the MO.ARIFF AI Studio assistant. I help you find apps, guides and tools on this site. Ask me about MO. SCANNER, MO. MAGIC, web tools or services.",
        ms: "Saya MOCI, pembantu MO.ARIFF AI Studio. Saya bantu anda mencari aplikasi, panduan dan alatan di laman ini. Tanya saya tentang MO. SCANNER, MO. MAGIC, alat web atau perkhidmatan."
      },
      links: [{ en: "Knowledge Hub", ms: "MO. Knowledge Hub", href: "/knowledge/" }, { en: "Web tools", ms: "Alat web", href: "/tools/" }],
      more: [{ en: "Read more: About MO.ARIFF AI Studio", ms: "Baca lagi: Tentang MO.ARIFF AI Studio", href: "/about/" }]
    },
    {
      id: "greeting",
      title: { en: "Say hello", ms: "Ucap hai" },
      en: ["hello", "hi", "hey", "good morning", "good evening", "hi moci"],
      ms: ["hai", "helo", "selamat pagi", "selamat malam", "apa khabar"],
      reply: {
        en: "Hello! I am MOCI, the MO.ARIFF AI Studio assistant. What would you like to do today?",
        ms: "Hai! Saya MOCI, pembantu MO.ARIFF AI Studio. Apa yang anda mahu lakukan hari ini?"
      },
      links: [{ en: "Web tools", ms: "Alat web", href: "/tools/" }, { en: "MO. SCANNER", ms: "MO. SCANNER", href: "/apps/mo-scanner/" }],
      more: []
    },
    {
      id: "scanner",
      title: { en: "What is MO. SCANNER?", ms: "Apa itu MO. SCANNER?" },
      en: ["scanner", "mo scanner", "scan", "document", "pdf", "ocr", "paper"],
      ms: ["pengimbas", "imbas", "dokumen", "kertas", "teks"],
      reply: {
        en: "MO. SCANNER is our Android document app. It scans paper into clean PDFs, runs OCR offline, and adds 16 document tools, signing and a local MC wallet. The verified development milestone is v1.0.17, version code 34, labelled TEST. It is not a public release and the public download is not open yet.",
        ms: "MO. SCANNER ialah aplikasi dokumen Android kami. Ia mengimbas kertas menjadi PDF bersih, menjalankan OCR di luar talian, dan menambah 16 alat dokumen, tandatangan serta dompet MC setempat. Milestone pembangunan yang disahkan ialah v1.0.17, kod versi 34, dilabel TEST. Ia bukan keluaran awam dan muat turun awam belum dibuka."
      },
      links: [{ en: "Product page", ms: "Halaman produk", href: "/apps/mo-scanner/" }, { en: "Installation guide", ms: "Panduan pemasangan", href: "/apps/mo-scanner/install/" }],
      more: [{ en: "Read more: Scan paper documents on Android", ms: "Baca lagi: Imbas dokumen kertas pada Android", href: "/knowledge/android-document-scanning/" }]
    },
    {
      id: "install",
      title: { en: "How do I install it?", ms: "Bagaimana memasangnya?" },
      en: ["install", "apk", "download", "sideload", "unknown sources", "when can i get"],
      ms: ["pasang", "pemasangan", "memasang", "memasangnya", "dipasang", "pasangkan", "muat turun", "muat", "sumber tidak diketahui"],
      reply: {
        en: "The installation guide shows each step: allow installs from your browser, open the APK, confirm the update, then open the app. The public download is still closed until the signed build is approved.",
        ms: "Panduan pemasangan menunjukkan setiap langkah: benarkan pemasangan daripada pelayar, buka APK, sahkan kemas kini, kemudian buka aplikasi. Muat turun awam masih ditutup sehingga binaan bertandatangan diluluskan."
      },
      links: [{ en: "Installation guide", ms: "Panduan pemasangan", href: "/apps/mo-scanner/install/" }, { en: "Download status", ms: "Status muat turun", href: "/#download" }],
      more: []
    },
    {
      id: "trouble",
      title: { en: "Fix an app problem", ms: "Baiki masalah aplikasi" },
      en: ["problem", "error", "crash", "not working", "bug", "stuck", "slow", "cannot open"],
      ms: ["masalah", "ralat", "terhenti", "tidak berfungsi", "pepijat", "tersekat", "lambat", "tidak boleh buka"],
      reply: {
        en: "Try this first: close and reopen the app, check free storage, and restart the phone. If the problem stays, send the app version, your Android version, phone model and the exact error text on the Support page.",
        ms: "Cuba ini dahulu: tutup dan buka semula aplikasi, semak ruang storan, dan mulakan semula telefon. Jika masalah kekal, hantar versi aplikasi, versi Android, model telefon dan teks ralat di halaman Sokongan."
      },
      links: [{ en: "Support", ms: "Sokongan", href: "/support/" }, { en: "Contact us", ms: "Hubungi kami", href: "/contact/" }],
      more: []
    },
    {
      id: "price",
      title: { en: "Price and coins", ms: "Harga dan syiling" },
      en: ["price", "cost", "free", "pay", "subscription", "coin", "mc"],
      ms: ["harga", "kos", "percuma", "bayar", "langganan", "syiling"],
      reply: {
        en: "MO. SCANNER installs without an account or subscription. Some optional tools use MC coins in a local wallet. This site shows no price for apps that are not released yet.",
        ms: "MO. SCANNER boleh dipasang tanpa akaun atau langganan. Sesetengah alat pilihan menggunakan syiling MC dalam dompet setempat. Laman ini tidak menyiarkan harga untuk aplikasi yang belum dikeluarkan."
      },
      links: [{ en: "FAQ", ms: "Soalan lazim", href: "/#faq" }],
      more: [{ en: "Read more: MO. SCANNER privacy", ms: "Baca lagi: Privasi MO. SCANNER", href: "/apps/mo-scanner/privacy/" }]
    },
    {
      id: "privacy",
      title: { en: "Is my data private?", ms: "Adakah data saya peribadi?" },
      en: ["privacy", "data", "upload", "safe", "personal", "gdpr", "pdpa", "cookie"],
      ms: ["privasi", "data", "muat naik", "selamat", "peribadi", "kuki"],
      reply: {
        en: "Scanning, OCR and export happen on your device. Website advertising is off. Web tools also run in your browser and upload nothing.",
        ms: "Imbasan, OCR dan eksport berlaku pada peranti anda. Pengiklanan laman dimatikan. Alat web juga berjalan dalam pelayar anda dan tidak memuat naik apa-apa."
      },
      links: [{ en: "Website privacy", ms: "Privasi laman", href: "/privacy/" }, { en: "App privacy", ms: "Privasi aplikasi", href: "/apps/mo-scanner/privacy/" }],
      more: [{ en: "Read more: Keep scanned documents private", ms: "Baca lagi: Lindungi privasi dokumen diimbas", href: "/knowledge/document-privacy/" }]
    },
    {
      id: "ads",
      title: { en: "Website ads", ms: "Iklan laman web" },
      en: ["ad", "ads", "advert", "advertising", "adsense", "banner", "popup"],
      ms: ["iklan", "pengiklanan"],
      reply: {
        en: "Website advertising is off. Google AdSense is the only planned website provider, and only after approval and consent readiness. No pop-ups and no forced ads.",
        ms: "Pengiklanan laman web dimatikan. Google AdSense ialah satu-satunya penyedia yang dirancang, dan hanya selepas kelulusan serta kesiapan persetujuan. Tiada pop-up dan tiada iklan paksa."
      },
      links: [{ en: "Privacy and cookies", ms: "Privasi dan kuki", href: "/privacy/" }],
      more: []
    },
    {
      id: "services",
      title: { en: "Can I hire the studio?", ms: "Bolehkah saya upah studio?" },
      en: ["service", "services", "hire", "quote", "project", "build for me", "custom", "business", "invoice", "website"],
      ms: ["perkhidmatan", "upah", "sebut harga", "projek", "tersuai", "perniagaan", "invois", "laman web"],
      reply: {
        en: "Yes. The studio takes custom Android apps, business work systems, product design and maintenance. The process is simple: talk, plan, build and test, launch and care. Use the enquiry box to start.",
        ms: "Ya. Studio menerima aplikasi Android tersuai, sistem kerja perniagaan, reka bentuk produk dan penyelenggaraan. Prosesnya ringkas: bincang, rancang, bina dan uji, lancar dan jaga. Gunakan kotak pertanyaan untuk bermula."
      },
      links: [{ en: "Services", ms: "Perkhidmatan", href: "#services" }, { en: "Enquiries", ms: "Pertanyaan", href: "/contact/" }],
      more: []
    },
    {
      id: "apps",
      title: { en: "App catalogue", ms: "Katalog aplikasi" },
      en: ["app", "apps", "catalogue", "catalog", "product", "release", "biz", "browser", "blocker"],
      ms: ["aplikasi", "katalog", "produk", "keluaran", "pelayar", "penyekat"],
      reply: {
        en: "The catalogue lists MO. SCANNER (public download pending approval) and MO. BIZ (development TEST 0.3.1, code 5). No public APK is open yet.",
        ms: "Katalog menyenaraikan MO. SCANNER (muat turun awam menunggu kelulusan) dan MO. BIZ (TEST pembangunan 0.3.1, kod 5). Tiada APK awam dibuka lagi."
      },
      links: [{ en: "Catalogue", ms: "Katalog", href: "/apps/" }],
      more: [{ en: "Read more: Development Journal", ms: "Baca lagi: Jurnal Pembangunan", href: "/journal/" }]
    },
    {
      id: "tools",
      title: { en: "MO. Web Tools", ms: "MO. Web Tools" },
      en: ["tool", "tools", "utility", "utilities", "web tools", "image", "qr", "compress", "convert", "merge", "online", "pdf tool"],
      ms: ["alat", "utiliti", "alat web", "imej", "kod qr", "mampat", "tukar", "gabung", "dalam talian"],
      reply: {
        en: "MO. Web Tools work right here in your browser: image convert, image compress, QR code, image to PDF, PDF merge and PDF compress. Files stay on your device and nothing is uploaded.",
        ms: "MO. Web Tools berfungsi terus dalam pelayar anda: tukar imej, mampat imej, kod QR, imej ke PDF, gabung PDF dan mampat PDF. Fail kekal pada peranti anda dan tiada apa dimuat naik."
      },
      links: [{ en: "Open Web Tools", ms: "Buka Alat Web", href: "/tools/" }],
      more: [{ en: "Read more: Merge and compress PDFs", ms: "Baca lagi: Gabung dan mampat PDF", href: "/knowledge/pdf-merge-compress/" }]
    },
    {
      id: "tutorials",
      title: { en: "MO. Tutorials", ms: "MO. Tutorials" },
      en: ["tutorial", "tutorials", "learn", "how to", "guide", "demo", "walkthrough"],
      ms: ["tutorial", "belajar", "cara", "panduan", "demo"],
      reply: {
        en: "MO. Tutorials shows practical walkthroughs with real screenshots and live web tools. Start with document scanning or image to PDF.",
        ms: "MO. Tutorials menunjukkan panduan praktikal dengan tangkapan skrin sebenar dan alat web langsung. Mulakan dengan imbasan dokumen atau imej ke PDF."
      },
      links: [{ en: "MO. Tutorials", ms: "MO. Tutorials", href: "/tutorials/" }, { en: "Knowledge Hub", ms: "MO. Knowledge Hub", href: "/knowledge/" }],
      more: []
    },
    {
      id: "magic",
      title: { en: "MO. MAGIC effects", ms: "Kesan MO. MAGIC" },
      en: ["magic", "effect", "effects", "sound", "trail", "touch effect", "animation", "volume"],
      ms: ["magik", "kesan", "bunyi", "jejak", "sentuhan", "animasi", "kelantangan"],
      reply: {
        en: "MO. MAGIC adds purple-to-cyan touch ripples and a light trail. Open More and then MO. MAGIC to turn touch or trail on or off, change the strength or pick a palette. Sound is disabled on this website; reduced-motion settings keep effects calm.",
        ms: "MO. MAGIC menambah riak sentuhan ungu-ke-sian dan jejak cahaya. Buka Lain-lain dan MO. MAGIC untuk hidup atau matikan sentuhan atau jejak, ubah kekuatan atau pilih palet. Bunyi dimatikan di laman web ini; tetapan gerakan dikurangkan mengekalkan kesan yang tenang."
      },
      links: [{ en: "Open settings", ms: "Buka tetapan", href: "#magic-prefs" }],
      more: [{ en: "Read more: Designing MO. MAGIC effects", ms: "Baca lagi: Mereka bentuk kesan MO. MAGIC", href: "/knowledge/magic-ux-development/" }]
    },
    {
      id: "knowledge",
      title: { en: "Knowledge Hub", ms: "MO. Knowledge Hub" },
      en: ["knowledge", "knowledge hub", "article", "articles", "journal", "resource"],
      ms: ["pengetahuan", "artikel", "jurnal", "sumber"],
      reply: {
        en: "The Knowledge Hub has bilingual guides on scanning, PDFs, privacy, small-business records and our development work. Each guide is separate from my short answers and goes into more detail.",
        ms: "MO. Knowledge Hub mempunyai panduan dwibahasa tentang imbasan, PDF, privasi, rekod perniagaan kecil dan kerja pembangunan kami. Setiap panduan berasingan daripada jawapan ringkas saya dan lebih terperinci."
      },
      links: [{ en: "Knowledge Hub", ms: "MO. Knowledge Hub", href: "/knowledge/" }, { en: "Tutorials", ms: "Tutorial", href: "/tutorials/" }],
      more: []
    },
    {
      id: "contact",
      title: { en: "Contact and support", ms: "Hubungi dan sokongan" },
      en: ["contact", "email", "reach", "talk", "message", "enquiry", "inquiry", "support"],
      ms: ["hubungi", "e-mel", "berhubung", "mesej", "pertanyaan", "sokongan"],
      reply: {
        en: "No official email is published yet. Use the enquiry box on the Contact page to open a GitHub issue, or the Support page for help with the app.",
        ms: "Tiada e-mel rasmi diterbitkan lagi. Gunakan kotak pertanyaan di halaman Hubungi untuk membuka isu GitHub, atau halaman Sokongan untuk bantuan aplikasi."
      },
      links: [{ en: "Contact us", ms: "Hubungi kami", href: "/contact/" }, { en: "Support", ms: "Sokongan", href: "/support/" }],
      more: []
    },
    {
      id: "studio",
      title: { en: "About the studio", ms: "Tentang studio" },
      en: ["studio", "who", "company", "team", "about us", "about studio", "about the studio", "malaysia", "brand"],
      ms: ["studio", "siapa", "syarikat", "pasukan", "tentang", "jenama"],
      reply: {
        en: "MO.ARIFF AI Studio is a digital product studio in Malaysia. We design and build Android apps and simple business systems. Our tagline: CINEMATIC MARKETING. POWERED BY AI.",
        ms: "MO.ARIFF AI Studio ialah studio produk digital berpangkalan di Malaysia. Kami mereka dan membina aplikasi Android serta sistem perniagaan ringkas. Slogan kami: CINEMATIC MARKETING. POWERED BY AI."
      },
      links: [{ en: "About us", ms: "Tentang kami", href: "/about/" }, { en: "Services", ms: "Perkhidmatan", href: "#services" }],
      more: []
    },
    {
      id: "thanks",
      title: { en: "Say hello", ms: "Ucap hai" },
      en: ["thank", "thanks", "thank you"],
      ms: ["terima kasih", "thanks"],
      reply: {
        en: "You are welcome. Ask again any time.",
        ms: "Sama-sama. Tanya lagi bila-bila masa."
      },
      links: [],
      more: []
    }
  ];

  var FALLBACK = {
    en: "I did not find that in the published information yet. I can help with MO. SCANNER, web tools, privacy, services and contact options.",
    ms: "Saya belum menemui perkara itu dalam maklumat yang diterbitkan. Saya boleh membantu tentang MO. SCANNER, alat web, privasi, perkhidmatan dan cara menghubungi."
  };
  var FALLBACK_LINKS = [
    { en: "Knowledge Hub", ms: "MO. Knowledge Hub", href: "/knowledge/" },
    { en: "Contact us", ms: "Hubungi kami", href: "/contact/" }
  ];

  var SUGGESTIONS = {
    en: ["Who are you?", "What is MO. SCANNER?", "Open web tools", "Is my data private?"],
    ms: ["Siapa awak?", "Apa itu MO. SCANNER?", "Buka alat web", "Adakah data saya peribadi?"]
  };

  if (isStandaloneApp) {
    KB.forEach(function (entry) {
      if (entry.id !== "magic") return;
      entry.reply.en = "MO. MAGIC adds purple-to-cyan touch ripples and a light trail. Use the MO. MAGIC settings panel on this page to turn touch or trail on or off, change the strength or pick a palette. Sound is disabled on this website; reduced-motion settings keep effects calm.";
      entry.reply.ms = "MO. MAGIC menambah riak sentuhan ungu-ke-sian dan jejak cahaya. Gunakan panel tetapan MO. MAGIC pada halaman ini untuk hidup atau matikan sentuhan atau jejak, ubah kekuatan atau pilih palet. Bunyi dimatikan di laman web ini; tetapan gerakan dikurangkan mengekalkan kesan yang tenang.";
    });
  }

  var KNOWLEDGE = KB.map(function (entry) {
    return {
      id: entry.id,
      title: entry.title,
      keywords: entry.en.concat(entry.ms),
      screen: "home",
      answer: entry.reply
    };
  });

  var FAQS = [
    {
      q: { en: "Does this site show ads?", ms: "Adakah laman ini menunjukkan iklan?" },
      keywords: ["ads", "iklan", "adsense", "advert"],
      a: {
        en: "No. Website advertising is off. Google AdSense is planned only after approval and consent readiness.",
        ms: "Tidak. Pengiklanan laman dimatikan. Google AdSense dirancang hanya selepas kelulusan dan kesiapan persetujuan."
      }
    }
  ];

  function score(entry, query) {
    var q = " " + query.toLowerCase().replace(/[^a-z0-9\u00c0-\u024f\s]/g, " ").replace(/\s+/g, " ") + " ";
    var points = 0, seen = {};
    entry.en.concat(entry.ms).forEach(function (word) {
      if (seen[word]) return;
      seen[word] = 1;
      if (q.indexOf(" " + word + " ") !== -1) points += word.indexOf(" ") === -1 ? 2 : 4;
      else if (word.length > 3 && q.indexOf(word) !== -1) points += 1;
    });
    return points;
  }

  function answerFor(query) {
    var L = lang();
    var best = null, bestScore = 0;
    KB.forEach(function (entry) {
      var s = score(entry, query);
      if (s > bestScore) { bestScore = s; best = entry; }
    });
    if (!best || bestScore < 2) return { id: "fallback", text: FALLBACK[L], links: FALLBACK_LINKS, more: [] };
    return {
      id: best.id,
      text: best.reply[L] || best.reply.en,
      links: best.links || [],
      more: best.more || []
    };
  }

  /* Early API so the bottom navigation can request MOCI before the SDK is ready. */
  var moci = null, sdk = null, apiReady = false, pendingOpen = false;
  var hiddenByUser = false, restoreBtn = null, fitBound = false, historyKey = "moariff-moci-w10";

  window.MOARIFF_ASSISTANT = {
    open: function () { if (apiReady) return openPanel(); pendingOpen = true; return true; },
    hide: function () { if (apiReady) hideMoci(); },
    show: function () { if (apiReady) showMoci(); },
    isReady: function () { return apiReady; }
  };

  function focusInput() {
    if (!moci || !moci.panel || moci.panel.hidden) return;
    var input = moci.root.querySelector(".moci-ask input");
    if (!input) return;
    setTimeout(function () {
      if (!moci || !moci.panel || moci.panel.hidden) return;
      try { input.focus({ preventScroll: true }); } catch (e) { try { input.focus(); } catch (e2) {} }
      setTimeout(fitPanel, 260);
    }, 70);
  }

  function fitPanel() {
    if (!moci || !moci.panel || moci.panel.hidden) return;
    var p = moci.panel, m = 8;
    var vv = window.visualViewport;
    var vw = vv ? vv.width : window.innerWidth;
    var vh = vv ? vv.height : window.innerHeight;
    var ox = vv ? vv.offsetLeft : 0, oy = vv ? vv.offsetTop : 0;
    if (!vw || !vh) return;
    var rootR = moci.root.getBoundingClientRect();
    var width = Math.min(360, vw - m * 2);
    var visBottom = oy + vh - m;
    var bottom = Math.min(rootR.top ? rootR.top - 10 : visBottom, visBottom);
    var avail = Math.max(120, bottom - (oy + m));
    p.classList.toggle("moci-tight", avail < 300);
    p.style.position = "fixed";
    p.style.right = "auto";
    p.style.bottom = "auto";
    p.style.width = Math.round(width) + "px";
    var maxH = Math.min(480, vh - m * 2, avail);
    p.style.maxHeight = Math.round(maxH) + "px";
    var h = p.getBoundingClientRect().height;
    var top = Math.max(oy + m, bottom - h);
    if (top + h > bottom) {
      p.style.maxHeight = Math.round(Math.max(120, bottom - top)) + "px";
      h = p.getBoundingClientRect().height;
      top = Math.max(oy + m, bottom - h);
    }
    var right = rootR.right ? Math.min(rootR.right, ox + vw - m) : ox + vw - m;
    var left = Math.max(ox + m, right - width);
    p.style.left = Math.round(left) + "px";
    p.style.top = Math.round(top) + "px";
  }

  function initPanelFit() {
    if (fitBound) return;
    fitBound = true;
    window.addEventListener("resize", fitPanel, { passive: true });
    window.addEventListener("orientationchange", function () { setTimeout(fitPanel, 250); });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", fitPanel);
      window.visualViewport.addEventListener("scroll", fitPanel);
    }
    var input = moci.root.querySelector(".moci-ask input");
    if (input) input.addEventListener("focus", function () { setTimeout(fitPanel, 300); setTimeout(fitPanel, 650); });
    if (window.MutationObserver) {
      new MutationObserver(function () { fitPanel(); }).observe(moci.msgs, { childList: true });
    }
  }

  function applyLabels() {
    if (!moci) return;
    var ms = moci.opts.language === "ms";
    function set(sel, attrs) {
      var el = moci.root.querySelector(sel);
      if (!el) return;
      Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    }
    set("[data-a=min]", { "aria-label": ms ? "Kecilkan MOCI" : "Minimize MOCI", title: ms ? "Kecilkan" : "Minimize" });
    set("[data-a=close]", { "aria-label": ms ? "Sembunyikan MOCI" : "Hide MOCI", title: ms ? "Sembunyikan MOCI" : "Hide MOCI" });
    set("[data-a=mute]", { "aria-label": ms ? "Bunyi" : "Sound", title: ms ? "Bunyi" : "Sound" });
    set("[data-a=lang]", { title: ms ? "Tukar ke bahasa Inggeris" : "Switch to Bahasa Melayu" });
    var input = moci.root.querySelector(".moci-ask input");
    if (input) input.setAttribute("placeholder", ms ? "Tanya tentang aplikasi, alat, sokongan…" : "Ask about apps, tools, support…");
    if (restoreBtn) restoreBtn.setAttribute("aria-label", ms ? "Tunjukkan pembantu MOCI" : "Show MOCI assistant");
  }

  function renderChips() {
    if (!moci) return;
    var acts = moci.root.querySelector(".moci-actions");
    if (!acts) return;
    acts.textContent = "";
    SUGGESTIONS[lang()].forEach(function (q) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = q;
      b.addEventListener("click", function () { moci.ask(q); });
      acts.appendChild(b);
    });
  }

  /* Action buttons + Read More links under an answer. */
  function appendActions(message, links, more) {
    if (!message) return;
    if (message.querySelector(".moci-links")) return;
    var L = lang();
    if (links && links.length) {
      var box = document.createElement("div");
      box.className = "moci-links";
      links.forEach(function (l) {
        var a = document.createElement("a");
        a.className = "moci-link";
        a.href = l.href;
        a.textContent = l[L] || l.en;
        if (l.href.charAt(0) === "#") {
          a.addEventListener("click", function () {
            try { moci._closePanel(); } catch (e) {}
            if (l.href === "#magic-prefs") {
              setTimeout(function () {
                var open = document.querySelector("[data-more-open]");
                if (open) open.click();
                var det = document.getElementById("magic-prefs");
                if (det) { det.open = true; try { det.scrollIntoView({ block: "nearest" }); } catch (e) {} }
              }, 120);
            }
          });
        }
        box.appendChild(a);
      });
      message.appendChild(box);
    }
    if (more && more.length) {
      var moreBox = document.createElement("div");
      moreBox.className = "moci-more";
      more.forEach(function (l) {
        var a = document.createElement("a");
        a.className = "moci-more-link";
        a.href = l.href;
        a.textContent = l[L] || l.en;
        moreBox.appendChild(a);
      });
      message.appendChild(moreBox);
    }
    var msgs = moci.msgs;
    if (msgs) msgs.scrollTop = msgs.scrollHeight;
  }

  function lastBot() {
    if (!moci || !moci.msgs) return null;
    var nodes = moci.msgs.querySelectorAll(".moci-b:not(.user)");
    return nodes.length ? nodes[nodes.length - 1] : null;
  }

  function loadHistory() {
    try {
      var raw = sessionStorage.getItem(historyKey);
      if (!raw) return;
      var list = JSON.parse(raw);
      if (!Array.isArray(list)) return;
      list.slice(-10).forEach(function (h) {
        if (!h || !h.q || !h.t) return;
        moci._addMsg(h.q, "user");
        moci._addMsg(h.t, "moci");
        appendActions(lastBot(), h.l || [], h.m || []);
      });
    } catch (e) {}
  }

  function saveHistory(q, text, links, more) {
    try {
      var raw = sessionStorage.getItem(historyKey);
      var list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) list = [];
      list.push({ q: q, t: text, l: links || [], m: more || [] });
      sessionStorage.setItem(historyKey, JSON.stringify(list.slice(-10)));
    } catch (e) {}
  }

  function buildRestore() {
    if (restoreBtn) return;
    restoreBtn = document.createElement("button");
    restoreBtn.type = "button";
    restoreBtn.className = "moci-restore";
    restoreBtn.hidden = true;
    restoreBtn.innerHTML = '<span class="moci-restore-dot" aria-hidden="true"></span><span>MOCI</span>';
    restoreBtn.addEventListener("click", function () { showMoci(); openPanel(); });
    document.body.appendChild(restoreBtn);
    applyLabels();
  }

  function showMoci() {
    if (!moci) return;
    hiddenByUser = false;
    if (restoreBtn) restoreBtn.hidden = true;
    moci.show();
  }

  function hideMoci() {
    if (!moci) return;
    try { moci._closePanel(); } catch (e) {}
    moci.hide();
    hiddenByUser = true;
    if (restoreBtn) restoreBtn.hidden = false;
  }

  function openPanel() {
    if (!moci) { pendingOpen = true; return false; }
    showMoci();
    if (!moci.panelOpen) moci.canvas.click();
    focusInput();
    initPanelFit();
    fitPanel();
    setTimeout(fitPanel, 40);
    setTimeout(fitPanel, 220);
    setTimeout(fitPanel, 520);
    return true;
  }

  function queueOpen() {
    if (!moci) return;
    var root = document.documentElement;
    if (!root.classList.contains("intro-pending")) { openPanel(); return; }
    var done = false;
    function go() {
      if (done || root.classList.contains("intro-pending")) return;
      done = true;
      try { obs.disconnect(); } catch (e) {}
      openPanel();
    }
    var obs = new MutationObserver(go);
    obs.observe(root, { attributes: true, attributeFilter: ["class"] });
    setTimeout(function () {
      if (done) return;
      done = true;
      try { obs.disconnect(); } catch (e) {}
      openPanel();
    }, 6800);
  }

  /* -----------------------------------------------------------------
     MO. MAGIC settings panel inside the More sheet.
     Controls the SDK's shared settings store: touch, trail, intensity and
     palette on this website. Sound and volume are hidden and kept off.
     Saved by the SDK per appId.
     ----------------------------------------------------------------- */
  var magicUI = null;

  function buildMagicPanel() {
    var sheet = document.querySelector("[data-more-sheet] .more-list") || document.querySelector("[data-more-sheet]") || document.querySelector("#magic-settings-host");
    if (!sheet || document.getElementById("magic-prefs")) return;
    var det = document.createElement("details");
    det.id = "magic-prefs";
    det.className = "magic-prefs";
    det.innerHTML =
      '<summary><span data-ml="title">MO. MAGIC</span></summary>' +
      '<div class="magic-prefs-body">' +
        '<p class="magic-prefs-note" data-ml="note"></p>' +
        '<label class="magic-row"><input type="checkbox" data-mg="touch"><span data-ml="touch"></span></label>' +
        '<label class="magic-row"><input type="checkbox" data-mg="trail"><span data-ml="trail"></span></label>' +
        '<label class="magic-row magic-range"><span data-ml="intensity"></span><input type="range" min="40" max="180" step="10" data-mg="intensity"><output data-mg-int>1.0</output></label>' +
        '<label class="magic-row magic-sel"><span data-ml="palette"></span><select data-mg="palette"></select></label>' +
        '<p class="magic-prefs-status" data-mg-status aria-live="polite"></p>' +
        '<div class="magic-prefs-actions"><button type="button" class="btn btn-ghost" data-mg-reset data-ml="reset"></button></div>' +
      '</div>';
    sheet.appendChild(det);
    magicUI = det;

    var labels = {
      en: {
        title: "MO. MAGIC effects", note: "Purple-to-cyan touch and trail. Magic Sound is disabled on this website. Effects pause for reduced-motion visitors.",
        touch: "Magic Touch (tap ripple)", trail: "Magic Trail (light follows pointer / finger)",
        sound: "Magic Sound (disabled on this website)", volume: "Volume",
        intensity: "Effect strength", palette: "Palette", reset: "Reset to defaults", saved: "Saved on this device."
      },
      ms: {
        title: "Kesan MO. MAGIC", note: "Sentuhan dan jejak ungu-ke-sian. Magic Sound dimatikan di laman web ini. Kesan berhenti untuk pelawat gerakan dikurangkan.",
        touch: "Magic Touch (riak ketikan)", trail: "Magic Trail (cahaya ikut penunjuk / jari)",
        sound: "Magic Sound (dimatikan di laman web ini)", volume: "Kelantangan",
        intensity: "Kekuatan kesan", palette: "Palet", reset: "Tetapkan semula", saved: "Disimpan pada peranti ini."
      }
    };

    function L() { return labels[lang()]; }

    function fillPalettes() {
      var sel = det.querySelector("[data-mg=palette]");
      if (!sel || !sdk) return;
      var cur = sdk.settings.get("palette");
      sel.textContent = "";
      var all = [];
      try { all = listPalettes(); } catch (e) {}
      var ids = ["cosmicPurple"].concat(all.map(function (p) { return p.id; }));
      var nameById = {};
      all.forEach(function (p) { nameById[p.id] = p.label || p.id; });
      var seen = {};
      ids.forEach(function (id) {
        if (seen[id]) return; seen[id] = 1;
        var opt = document.createElement("option");
        opt.value = id;
        opt.textContent = id === "cosmicPurple" ? (lang() === "ms" ? "Ungu & Sian (tanda tangan)" : "Cosmic Purple & Cyan (signature)") : (nameById[id] || id);
        sel.appendChild(opt);
      });
      sel.value = cur;
    }

    function sync() {
      if (!sdk || !det) return;
      var p = sdk.settings.all();
      det.querySelectorAll("[data-mg]").forEach(function (el) {
        var k = el.getAttribute("data-mg");
        if (el.type === "checkbox") el.checked = !!p[k];
        else if (k === "volume") el.value = p.volume;
        else if (k === "intensity") el.value = Math.round((p.intensity || 1) * 100);
        else if (k === "palette") el.value = p.palette;
      });
      var vol = det.querySelector("[data-mg-vol]"), int = det.querySelector("[data-mg-int]");
      if (vol) vol.textContent = p.volume + "%";
      if (int) int.textContent = Number(p.intensity || 1).toFixed(1);
      applyMagicLabels();
    }

    function applyMagicLabels() {
      var l = L();
      det.querySelectorAll("[data-ml]").forEach(function (el) {
        var k = el.getAttribute("data-ml");
        if (l[k]) el.textContent = l[k];
      });
      fillPalettes();
    }

    det.addEventListener("change", function (e) {
      if (!sdk) return;
      var el = e.target.closest("[data-mg]");
      if (!el) return;
      var k = el.getAttribute("data-mg");
      if (el.type === "checkbox") sdk.settings.set({ [k]: el.checked });
      else if (k === "volume") sdk.setVolume(Number(el.value));
      else if (k === "intensity") sdk.setIntensity(Number(el.value) / 100);
      else if (k === "palette") sdk.setPalette(el.value);
      sync();
      var st = det.querySelector("[data-mg-status]");
      if (st) st.textContent = L().saved;
    });
    det.addEventListener("input", function (e) {
      var el = e.target;
      if (el.getAttribute("data-mg") === "volume") {
        var vol = det.querySelector("[data-mg-vol]");
        if (vol) vol.textContent = el.value + "%";
      }
      if (el.getAttribute("data-mg") === "intensity") {
        var int = det.querySelector("[data-mg-int]");
        if (int) int.textContent = (Number(el.value) / 100).toFixed(1);
      }
    });
    var reset = det.querySelector("[data-mg-reset]");
    if (reset) reset.addEventListener("click", function () {
      if (!sdk) return;
      sdk.restoreDefaults();
      sdk.setPalette(SIGNATURE_PALETTE);
      sdk.settings.set({ sound: false }); /* website sound is always off */
      sdk.setMociEnabled(true);
      sync();
    });
    window.MOARIFF_MAGIC_UI = { sync: sync, labels: applyMagicLabels };
    sync();
  }

  /* -----------------------------------------------------------------
     WEB04.6.1 preference migration.
     WEB04.4.1 booted the SDK with TOUCH, TRAIL and SOUND set to false and
     saved that record on first visit. The SDK respects saved choices, so
     every returning visitor kept all three effects off after the upgrade.
     Correct ONLY that untouched legacy default record once. Any genuine
     customization (different volume, strength, palette or toggle choice)
     is left alone, and a marker stops later deliberate "all off" choices
     from ever being changed again.
     ----------------------------------------------------------------- */
  var PREFS_KEY = "mo-magic-moariff-web-v1";
  var PREFS_MIGRATION_KEY = "mo-magic-moariff-web-v1-migrated";

  function migrateLegacyMagicPrefs() {
    try {
      var ls = window.localStorage;
      if (!ls) return;
      if (ls.getItem(PREFS_MIGRATION_KEY) === "1") return;
      var raw = ls.getItem(PREFS_KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p === "object" && !Array.isArray(p)) {
          var legacyDefault = p.moci === true &&
            p.touch === false && p.trail === false && p.sound === false &&
            (p.volume === 30 || p.volume === undefined) &&
            (p.intensity === 1 || p.intensity === undefined) &&
            (p.palette === SIGNATURE_PALETTE || p.palette === undefined) &&
            (p.trailTone === "signature" || p.trailTone === undefined);
          if (legacyDefault) {
            p.touch = true;
            p.trail = true;
            p.sound = false; /* website sound stays disabled */
            ls.setItem(PREFS_KEY, JSON.stringify(p));
          }
        }
      }
      ls.setItem(PREFS_MIGRATION_KEY, "1");
    } catch (e) {}
  }

  function boot() {
    migrateLegacyMagicPrefs();
    MoSdk.init({
      appId: "moariff-web",
      appName: "MO.ARIFF AI Studio",
      assetsBase: "/assets/moci-v1.1.3/assets/",
      language: lang(),
      palette: SIGNATURE_PALETTE,
      size: 56,
      modules: { moci: true, touch: true, trail: true, sound: false },
      /* Website-only switch: force sound off even for older saved records. */
      initialPrefs: { sound: false },
      intro: false,
      context: { screen: location.pathname },
      knowledge: KNOWLEDGE,
      faqs: FAQS,
      excludeExtra: "[data-ad-slot], .adsbygoogle, [data-consent], .skip"
    }).then(function (instance) {
      sdk = instance;
      moci = sdk.moci;
      window.MOARIFF_MOCI = sdk;
      if (!moci) return;

      try { moci.setLanguage(lang()); } catch (e) {}

      /* Brain responder: short site answers, action buttons and Read More links. */
      moci.brain.responder = function (q) {
        var a = answerFor(q);
        return Promise.resolve({
          text: a.text,
          emotion: a.id === "thanks" || a.id === "greeting" || a.id === "identity" ? "happy" : "thinking",
          mood: "EXPLAINING",
          topic: a.id,
          source: "offline"
        });
      };

      /* Keep MOCI links, Read More links and session history on every answer. */
      var rawAsk = moci.ask.bind(moci);
      moci.ask = function (q) {
        var query = String(q == null ? "" : q);
        var a = answerFor(query);
        return rawAsk(query).then(function (r) {
          appendActions(lastBot(), a.links, a.more);
          saveHistory(query, a.text, a.links, a.more);
          return r;
        });
      };

      /* Header buttons: minimize stays SDK; close hides MOCI; language updates chips. */
      var closeBtn = moci.root.querySelector("[data-a=close]");
      if (closeBtn) closeBtn.onclick = hideMoci;
      /* Website sound is disabled. Hide the MOCI mute toggle so it cannot suggest otherwise. */
      var muteBtn = moci.root.querySelector("[data-a=mute]");
      if (muteBtn) { muteBtn.hidden = true; muteBtn.setAttribute("aria-hidden", "true"); }
      var minBtn = moci.root.querySelector("[data-a=min]");
      if (minBtn) minBtn.onclick = function () { moci.minimize(); applyLabels(); };
      var langBtn = moci.root.querySelector("[data-a=lang]");
      if (langBtn) langBtn.onclick = function () {
        sdk.setLanguage(moci.opts.language === "ms" ? "en" : "ms");
        renderChips();
        applyLabels();
      };

      buildRestore();
      renderChips();
      applyLabels();
      buildMagicPanel();
      loadHistory();

      try {
        new MutationObserver(function () {
          sdk.setLanguage(lang());
          renderChips();
          applyLabels();
          if (window.MOARIFF_MAGIC_UI) window.MOARIFF_MAGIC_UI.labels();
        }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
      } catch (e) {}

      apiReady = true;
      var wantsOpen = pendingOpen || window.__moariffWantAssistant === true;
      pendingOpen = false;
      window.__moariffWantAssistant = false;
      try {
        if (new URLSearchParams(location.search).get("open-assistant") === "1") wantsOpen = true;
      } catch (e) {}
      if (wantsOpen) queueOpen();
    }).catch(function () {
      apiReady = false;
      window.__moariffMociStarting = false;
    });
  }

  if (document.body) boot();
  else document.addEventListener("DOMContentLoaded", boot, { once: true });
})();
