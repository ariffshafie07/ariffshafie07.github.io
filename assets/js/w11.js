/* MO.ARIFF AI Studio — W11 smart PWA layer.
   Install prompt, universal search, bottom navigation, offline status,
   service-worker update notice. No network calls. No paid API.
   Search and navigation are local to the site. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isMs = function () { return document.documentElement.lang === "ms"; };
  function t(en, ms) { return isMs() ? ms : en; }

  /* ---------------------------------------------------------------
     1. Install detection and prompt
     --------------------------------------------------------------- */
  var deferredPrompt = null;
  var installed = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches;
  try {
    if (window.navigator && window.navigator.standalone === true) installed = true;
  } catch (e) {}

  function markInstalled() {
    installed = true;
    document.documentElement.classList.add("pwa-installed");
    document.querySelectorAll("[data-install-open]").forEach(function (b) { b.setAttribute("hidden", ""); });
    var s = document.querySelector("[data-install-status]");
    if (s) s.textContent = t("This site is installed as an app on this device.", "Laman ini dipasang sebagai aplikasi pada peranti ini.");
  }
  if (installed) markInstalled();

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredPrompt = event;
    document.querySelectorAll("[data-install-open]").forEach(function (b) { b.removeAttribute("hidden"); });
    var big = document.querySelector("[data-install-now]");
    if (big) { big.disabled = false; big.removeAttribute("hidden"); }
    var hint = document.querySelector("[data-install-hint]");
    if (hint) hint.textContent = t("Tap Install. Your browser will confirm in one step.", "Ketik Pasang. Pelayar anda akan sahkan dalam satu langkah.");
  });
  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    markInstalled();
    closeSheets();
  });

  function manualSteps() {
    var ua = (navigator.userAgent || "").toLowerCase();
    var ios = /iphone|ipad|ipod/.test(ua);
    var android = /android/.test(ua);
    if (ios) {
      return [
        t("In Safari, tap the Share button at the bottom of the screen.", "Dalam Safari, ketik butang Kongsi di bahagian bawah skrin."),
        t("Choose “Add to Home Screen”.", "Pilih “Tambah ke Skrin Utama”."),
        t("Tap “Add”. MO.ARIFF opens like a normal app from your home screen.", "Ketik “Tambah”. MO.ARIFF dibuka seperti aplikasi biasa dari skrin utama anda.")
      ];
    }
    if (android) {
      return [
        t("Open the browser menu (the three dots).", "Buka menu pelayar (tiga titik)."),
        t("Tap “Install app” or “Add to Home screen”.", "Ketik “Pasang aplikasi” atau “Tambah ke skrin utama”."),
        t("Tap “Install”. MO.ARIFF opens like a normal app from your home screen.", "Ketik “Pasang”. MO.ARIFF dibuka seperti aplikasi biasa dari skrin utama anda.")
      ];
    }
    return [
      t("Open the browser address bar, then choose “Install” on the right side.", "Buka bar alamat pelayar, kemudian pilih “Pasang” di sebelah kanan."),
      t("On Chrome: open the menu (three dots), then choose “Install MO.ARIFF AI Studio”.", "Pada Chrome: buka menu (tiga titik), kemudian pilih “Pasang MO.ARIFF AI Studio”."),
      t("On Edge: open the menu (three dots), then choose “Apps”, then “Install this site as an app”.", "Pada Edge: buka menu (tiga titik), kemudian pilih “Aplikasi”, kemudian “Pasang laman ini sebagai aplikasi”.")
    ];
  }

  function renderInstallSteps() {
    var lists = document.querySelectorAll("[data-install-steps]");
    if (!lists.length) return;
    var steps = manualSteps();
    lists.forEach(function (list) {
      list.innerHTML = "";
      steps.forEach(function (step) {
        var li = document.createElement("li");
        li.textContent = step;
        list.appendChild(li);
      });
    });
  }

  /* ---------------------------------------------------------------
     2. Search index and overlay
     --------------------------------------------------------------- */
  var INDEX = [
    {"type": "page", "badge": "available", "titleEn": "MO. Knowledge Hub", "titleMs": "MO. Knowledge Hub", "descEn": "Practical bilingual guides to scanning, handling documents, small-business records and our software development. Start with a task you want to complete.", "descMs": "Panduan dwibahasa praktikal tentang imbasan, pengurusan dokumen, rekod perniagaan kecil dan pembangunan perisian kami. Mulakan dengan tugas yang ingin diselesaikan.", "url": "/knowledge/", "kw": "knowledge hub article panduan artikel guide"},
    {"type": "page", "badge": "available", "titleEn": "Development Journal", "titleMs": "Jurnal Pembangunan", "descEn": "A record of development work and test findings. An internal test milestone is not a public release or an approval.", "descMs": "Rekod kerja pembangunan dan penemuan ujian. Pencapaian ujian dalaman bukan keluaran awam atau kelulusan.", "url": "/journal/", "kw": "development journal release note milestone versi ujian test"},
    {"type": "app", "badge": "info", "titleEn": "MO. BIZ", "titleMs": "MO. BIZ", "descEn": "A small-business record management project focused on practical daily sales and costs. Development and owner testing only; no public APK is provided.", "descMs": "Projek pengurusan rekod perniagaan kecil yang menumpukan pada jualan dan kos harian praktikal. Pembangunan dan ujian pemilik sahaja; tiada APK awam disediakan.", "url": "/apps/mo-biz/", "kw": "biz business perniagaan jualan profit untung"},
    {"type": "article", "badge": "available", "titleEn": "Scan paper documents on Android", "titleMs": "Imbas dokumen kertas pada Android", "descEn": "Turn a paper receipt, form or letter into a readable digital copy. A good scan starts before you tap the shutter.", "descMs": "Tukar resit, borang atau surat kertas kepada salinan digital yang boleh dibaca. Imbasan yang baik bermula sebelum anda menekan pengatup.", "url": "/knowledge/android-document-scanning/", "kw": "android document scanning Dokumen & PDF"},
    {"type": "article", "badge": "available", "titleEn": "Convert images into a PDF", "titleMs": "Tukar imej kepada PDF", "descEn": "Combine photos of a multi-page document into one ordered PDF instead of sending a confusing set of attachments.", "descMs": "Gabungkan foto dokumen berbilang halaman menjadi satu PDF tersusun dan bukannya menghantar lampiran yang mengelirukan.", "url": "/knowledge/image-to-pdf/", "kw": "image to pdf Dokumen & PDF"},
    {"type": "article", "badge": "available", "titleEn": "Use offline OCR and review the text", "titleMs": "Gunakan OCR luar talian dan semak teks", "descEn": "Optical character recognition turns visible letters into editable text. The practical goal is accurate text, not merely a successful scan.", "descMs": "Pengecaman aksara optik menukar huruf yang kelihatan kepada teks boleh sunting. Matlamat praktikalnya ialah teks tepat, bukan sekadar imbasan berjaya.", "url": "/knowledge/offline-ocr/", "kw": "offline ocr Dokumen & PDF"},
    {"type": "article", "badge": "available", "titleEn": "Merge and compress PDFs without losing important details", "titleMs": "Gabung dan mampat PDF tanpa kehilangan butiran penting", "descEn": "Prepare a clean submission or archive by ordering pages first, then reducing size only as much as needed.", "descMs": "Sediakan penghantaran atau arkib yang kemas dengan menyusun halaman dahulu, kemudian mengecilkan saiz setakat diperlukan.", "url": "/knowledge/pdf-merge-compress/", "kw": "pdf merge compress Dokumen & PDF"},
    {"type": "article", "badge": "available", "titleEn": "Keep scanned documents private", "titleMs": "Lindungi privasi dokumen yang diimbas", "descEn": "Think about the entire document lifecycle: capture, working copy, export, sharing, backup and deletion.", "descMs": "Fikirkan seluruh kitar hayat dokumen: tangkapan, salinan kerja, eksport, perkongsian, sandaran dan pemadaman.", "url": "/knowledge/document-privacy/", "kw": "document privacy Dokumen & PDF"},
    {"type": "article", "badge": "available", "titleEn": "Track daily sales, costs and profit", "titleMs": "Jejak jualan, kos dan untung harian", "descEn": "A day with many orders is not necessarily a profitable day. Record the sale, its cost and the money actually received separately.", "descMs": "Hari dengan banyak pesanan tidak semestinya hari yang menguntungkan. Rekod jualan, kos dan wang sebenar diterima secara berasingan.", "url": "/knowledge/small-business-profit/", "kw": "small business profit Perniagaan kecil"},
    {"type": "article", "badge": "available", "titleEn": "MO. BIZ learning workflow: your first daily sales record", "titleMs": "Aliran pembelajaran MO. BIZ: rekod jualan harian pertama", "descEn": "A practice exercise for the MO. BIZ development project, designed to teach a useful routine before any public release.", "descMs": "Latihan untuk projek pembangunan MO. BIZ yang mengajar rutin berguna sebelum sebarang keluaran awam.", "url": "/knowledge/mo-biz-tutorial/", "kw": "mo biz tutorial Perniagaan kecil"},
    {"type": "article", "badge": "available", "titleEn": "Developing MOCI as a contextual helper", "titleMs": "Membangunkan MOCI sebagai pembantu kontekstual", "descEn": "A helper should explain the next step, not take over the visitor’s screen. Here is the design approach behind the studio’s reusable MOCI work.", "descMs": "Pembantu sepatutnya menerangkan langkah seterusnya, bukan mengambil alih skrin pelawat. Inilah pendekatan reka bentuk di sebalik usaha MOCI boleh guna semula studio.", "url": "/knowledge/moci-development/", "kw": "moci development Pembangunan & reka bentuk"},
    {"type": "article", "badge": "available", "titleEn": "Designing MO. MAGIC interaction effects", "titleMs": "Mereka bentuk kesan interaksi MO. MAGIC", "descEn": "A premium interaction effect should confirm a tap without delaying a task, distracting from content or making a phone work too hard.", "descMs": "Kesan interaksi premium perlu mengesahkan ketikan tanpa melambatkan tugas, mengalih perhatian daripada kandungan atau membebankan telefon.", "url": "/knowledge/magic-ux-development/", "kw": "magic ux development Pembangunan & reka bentuk"},
    {"type": "article", "badge": "available", "titleEn": "Building useful software with an RM0 infrastructure budget", "titleMs": "Membina perisian berguna dengan bajet infrastruktur RM0", "descEn": "Our studio’s current development strategy starts with small, testable products and static hosting rather than buying infrastructure before the need is proven.", "descMs": "Strategi pembangunan studio semasa bermula dengan produk kecil yang boleh diuji dan pengehosan statik, bukan membeli infrastruktur sebelum keperluan terbukti.", "url": "/knowledge/rm0-development-journey/", "kw": "rm0 development journey Pembangunan & reka bentuk"},

    { type: "app", badge: "info", titleEn: "MO. SCANNER", titleMs: "MO. SCANNER", descEn: "Scan paper to clean PDF and editable text on your phone. No account, no upload.", descMs: "Imbas kertas kepada PDF bersih dan teks boleh sunting pada telefon anda. Tiada akaun, tiada muat naik.", url: "/apps/mo-scanner/", kw: "scanner scan pdf ocr document dokumen imbas" },
    { type: "app", badge: "available", titleEn: "MO. SCANNER install guide", titleMs: "Panduan pemasangan MO. SCANNER", descEn: "How to install MO. SCANNER on Android 8.0 and above.", descMs: "Cara memasang MO. SCANNER pada Android 8.0 dan ke atas.", url: "/apps/mo-scanner/install/", kw: "install pasang download muat turun android apk" },
    {"type": "tool", "badge": "available", "titleEn": "MO. Web Tools", "titleMs": "MO. Web Tools", "descEn": "Free private browser tools: image convert, image compress, QR code, image to PDF, PDF merge and PDF compress. No upload.", "descMs": "Alat pelayar percuma dan peribadi: tukar imej, mampat imej, kod QR, imej ke PDF, gabung PDF dan mampat PDF. Tiada muat naik.", "url": "/tools/", "kw": "tools web tools utilities image qr compress convert merge pdf alat utiliti imej kod qr mampat tukar gabung"} ,
    {"type": "page", "badge": "available", "titleEn": "MO. Tutorials", "titleMs": "MO. Tutorials", "descEn": "Short step-by-step tutorials with real test screenshots and live browser tools.", "descMs": "Tutorial langkah demi langkah dengan tangkapan skrin ujian sebenar dan alat pelayar langsung.", "url": "/tutorials/", "kw": "tutorial tutorials learn demo walkthrough belajar panduan demo"},
    { type: "tool", badge: "info", titleEn: "Document tool guides", titleMs: "Panduan alatan dokumen", descEn: "Scan receipts, check OCR text and prepare a PDF to share in MO. SCANNER.", descMs: "Imbas resit, semak teks OCR dan sediakan PDF untuk dikongsi dalam MO. SCANNER.", url: "/#tools", kw: "pdf imbas scan receipts resit ocr text teks gabung pisah merge split" },
    { type: "service", badge: "available", titleEn: "Custom Android apps", titleMs: "Aplikasi Android tersuai", descEn: "We build Android apps for your own idea or business.", descMs: "Kami membina aplikasi Android untuk idea atau perniagaan anda.", url: "/#services", kw: "custom tersuai android upah hire bina build servis service" },
    { type: "service", badge: "available", titleEn: "Business work systems", titleMs: "Sistem kerja perniagaan", descEn: "Simple systems for daily business work.", descMs: "Sistem ringkas untuk kerja harian perniagaan.", url: "/#services", kw: "sistem perniagaan business kerja work" },
    { type: "service", badge: "available", titleEn: "Product design", titleMs: "Reka bentuk produk", descEn: "Design help for digital products.", descMs: "Bantuan reka bentuk untuk produk digital.", url: "/#services", kw: "design reka bentuk produk servis" },
    { type: "service", badge: "available", titleEn: "Maintenance and support", titleMs: "Penyelenggaraan dan sokongan", descEn: "Ongoing care for your app after release.", descMs: "Penjagaan berterusan untuk aplikasi anda selepas dikeluarkan.", url: "/#services", kw: "maintenance sokongan penyelenggaraan support bantuan" },
    { type: "faq", badge: "info", titleEn: "Is MO. SCANNER free?", titleMs: "Adakah MO. SCANNER percuma?", descEn: "No account or subscription is required. New exports may use MC coins in ads-enabled editions. The public download is pending.", descMs: "Akaun dan langganan tidak diperlukan. Eksport baharu mungkin menggunakan MC dalam edisi beriklan. Muat turun awam belum dibuka.", url: "/#faq", kw: "free percuma harga bayar kos subscription langganan syiling mc" },
    { type: "faq", badge: "info", titleEn: "When does the download open?", titleMs: "Bilakah pautan muat turun dibuka?", descEn: "The verified development milestone is v1.0.17 (code 34), labelled TEST. It is not a public release. The official link opens after distribution approval. No date is promised here.", descMs: "Milestone pembangunan yang disahkan ialah v1.0.17 (kod 34), dilabel TEST. Ia bukan keluaran awam. Pautan rasmi dibuka selepas kelulusan pengedaran. Tiada tarikh dijanjikan di sini.", url: "/#faq", kw: "download muat turun bila when dibuka open tarikh date" },
    { type: "faq", badge: "info", titleEn: "Are my documents uploaded?", titleMs: "Adakah dokumen saya dimuat naik?", descEn: "No. Scanning, OCR and export happen on your device. The app asks for no account and sends no documents to a server.", descMs: "Tidak. Imbasan, OCR dan eksport berlaku pada peranti anda. Aplikasi tidak meminta akaun dan tidak menghantar dokumen ke pelayan.", url: "/#faq", kw: "upload muat naik dokumen privacy privasi selamat peranti device" },
    { type: "faq", badge: "info", titleEn: "Which phones are supported?", titleMs: "Telefon apa yang disokong?", descEn: "Android 8.0 and above. Checked on mid-range phones and newer Android versions.", descMs: "Android 8.0 dan ke atas. Disemak pada telefon kelas pertengahan dan versi Android yang lebih baharu.", url: "/#faq", kw: "android telefon phone sokongan supported versi version 8 15" },
    { type: "faq", badge: "info", titleEn: "Can I hire the studio for my own project?", titleMs: "Bolehkah saya upah studio untuk projek saya?", descEn: "Yes. We take Android app, business system and product design projects. Start in the services section.", descMs: "Ya. Kami menerima projek aplikasi Android, sistem kerja perniagaan dan reka bentuk produk. Mulakan di bahagian perkhidmatan.", url: "/#services", kw: "hire upah projek project studio kerja sama" },
    { type: "faq", badge: "info", titleEn: "Does this website show ads?", titleMs: "Adakah laman ini menunjukkan iklan?", descEn: "Website advertising is off. Google AdSense is planned after approval and applicable consent requirements are met.", descMs: "Pengiklanan laman web dimatikan. Google AdSense dirancang selepas kelulusan dan syarat persetujuan yang berkenaan dipenuhi.", url: "/#faq", kw: "ads iklan google kuki cookie persetujuan consent" },
    { type: "page", badge: "available", titleEn: "All apps (catalogue)", titleMs: "Semua aplikasi (katalog)", descEn: "MO. SCANNER features, product screenshots and download status.", descMs: "Ciri MO. SCANNER, tangkapan skrin produk dan status muat turun.", url: "/apps/", kw: "semua katalog aplikasi apps catalogue senarai" },
    { type: "page", badge: "available", titleEn: "About Us", titleMs: "Tentang Kami", descEn: "Our studio, products, development and services.", descMs: "Studio, produk, pembangunan dan perkhidmatan kami.", url: "/about/", kw: "about studio company tentang kami developer pembangun" },
    { type: "page", badge: "available", titleEn: "Contact Us", titleMs: "Hubungi Kami", descEn: "Contact channels, enquiries and public issue feedback.", descMs: "Saluran hubungan, pertanyaan dan maklum balas isu awam.", url: "/contact/", kw: "contact hubungi enquiry pertanyaan email support" },
    { type: "page", badge: "available", titleEn: "Website Privacy and Cookies", titleMs: "Privasi Laman dan Kuki", descEn: "How the website handles browser storage and planned advertising.", descMs: "Cara laman mengendalikan storan pelayar dan pengiklanan yang dirancang.", url: "/privacy/", kw: "privacy privasi cookies kuki consent persetujuan google adsense" },
    { type: "page", badge: "available", titleEn: "Support", titleMs: "Sokongan", descEn: "Help, privacy information and how to reach the studio.", descMs: "Bantuan, maklumat privasi dan cara menghubungi studio.", url: "/support/", kw: "support sokongan bantuan help contact hubungan privasi privacy" },
    { type: "page", badge: "available", titleEn: "MO. SCANNER privacy policy", titleMs: "Dasar privasi MO. SCANNER", descEn: "How MO. SCANNER handles your documents and data.", descMs: "Bagaimana MO. SCANNER mengendalikan dokumen dan data anda.", url: "/apps/mo-scanner/privacy/", kw: "privacy privasi dasar polisi data dokumen" },
    { type: "page", badge: "available", titleEn: "Install this website as an app", titleMs: "Pasang laman ini sebagai aplikasi", descEn: "Install MO.ARIFF AI Studio on your phone or computer, no store needed.", descMs: "Pasang MO.ARIFF AI Studio pada telefon atau komputer anda, tanpa kedai aplikasi.", url: "/#install-app", kw: "install pasang aplikasi app pwa telefon phone computer komputer" }
  ];

  var TYPE_LABEL = {
    app: ["App", "Aplikasi"],
    tool: ["Tool", "Alatan"],
    service: ["Service", "Perkhidmatan"],
    faq: ["FAQ", "Soalan lazim"],
    page: ["Page", "Halaman"],
    article: ["Guide", "Panduan"]
  };
  var BADGE_LABEL = {
    available: ["Available", "Tersedia"],
    info: ["Info", "Info"]
  };
  var SUGGESTIONS = ["MO. SCANNER", "PDF", "Install", "Privacy", "Support", "Harga", "OCR"];

  var RECENT_KEY = "moariff-recent-searches";
  function loadRecent() {
    try {
      var raw = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
      if (Array.isArray(raw)) return raw.filter(function (s) { return typeof s === "string" && s; }).slice(0, 6);
    } catch (e) {}
    return [];
  }
  function saveRecent(list) {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 6))); } catch (e) {}
  }
  function pushRecent(q) {
    var clean = q.trim();
    if (clean.length < 2) return;
    var list = loadRecent().filter(function (s) { return s.toLowerCase() !== clean.toLowerCase(); });
    list.unshift(clean);
    saveRecent(list);
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function highlight(text, query) {
    var safe = esc(text);
    var q = query.trim();
    if (!q) return safe;
    var words = q.split(/\s+/).filter(Boolean);
    words.sort(function (a, b) { return b.length - a.length; });
    words.forEach(function (w) {
      var re = new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig");
      safe = safe.replace(re, "<mark>$1</mark>");
    });
    return safe;
  }

  function searchIndex(query) {
    var q = query.trim().toLowerCase();
    if (!q) return [];
    var terms = q.split(/\s+/).filter(Boolean);
    var scored = [];
    INDEX.forEach(function (item) {
      var hayEn = (item.titleEn + " " + item.descEn + " " + item.kw).toLowerCase();
      var hayMs = (item.titleMs + " " + item.descMs + " " + item.kw).toLowerCase();
      var hay = hayEn + " " + hayMs;
      var score = 0;
      terms.forEach(function (term) {
        if (item.titleEn.toLowerCase().indexOf(term) !== -1 || item.titleMs.toLowerCase().indexOf(term) !== -1) score += 4;
        else if (item.descEn.toLowerCase().indexOf(term) !== -1 || item.descMs.toLowerCase().indexOf(term) !== -1) score += 2;
        else if (hay.indexOf(term) !== -1) score += 1;
      });
      if (score > 0) scored.push({ item: item, score: score });
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, 12).map(function (s) { return s.item; });
  }

  var searchOverlay = null, searchInput = null, searchResultsEl = null, searchMetaEl = null;
  var activeIndex = -1, lastTrigger = null;

  function resultIcon(type) {
    var paths = {
      app: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18.5h2"/>',
      tool: '<path d="M14.5 6.5a4 4 0 0 1-5.6 5L3 17.4V21h3.6l5.9-5.9a4 4 0 0 0 5-5.6l-3.2 3.2-2.6-.7-.7-2.6 3.5-2.9z"/>',
      service: '<path d="M12 3l7 3v5c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
      faq: '<path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.7-.9 1.7"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
      page: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h6M9 16h6"/>'
    };
    return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[type] || paths.page) + "</svg>";
  }

  function renderSearch(query) {
    if (!searchResultsEl) return;
    var q = query.trim();
    var recent = loadRecent();
    var html = "";

    if (!navigator.onLine) {
      html += '<p class="search-offline-note show">' + esc(t("You are offline. Search uses saved content on this device; new pages need internet.", "Anda di luar talian. Carian menggunakan kandungan tersimpan pada peranti ini; halaman baharu memerlukan internet.")) + "</p>";
    }

    if (!q) {
      var chips = recent.length ? recent : SUGGESTIONS.slice(0, 5);
      var label = recent.length ? t("Recent searches", "Carian terkini") : t("Suggested searches", "Carian dicadangkan");
      html += '<div><p class="search-h">' + esc(label) + "</p><div class=\"search-chips\">";
      chips.forEach(function (c) {
        html += '<button type="button" data-search-chip="' + esc(c) + '">' + esc(c) + "</button>";
      });
      html += "</div>";
      if (recent.length) {
        html += ' <p class="search-meta"><button type="button" data-search-clear>' + esc(t("Clear history", "Padam sejarah")) + "</button></p>";
      }
      html += "</div>";
      html += '<div><p class="search-h">' + esc(t("Suggested searches", "Carian dicadangkan")) + "</p><div class=\"search-chips\">";
      SUGGESTIONS.forEach(function (c) {
        html += '<button type="button" data-search-chip="' + esc(c) + '">' + esc(c) + "</button>";
      });
      html += "</div></div>";
      if (searchMetaEl) searchMetaEl.textContent = "";
    } else {
      var results = searchIndex(q);
      if (searchMetaEl) {
        searchMetaEl.textContent = results.length
          ? (results.length + t(" result(s) for", " hasil untuk") + " “" + q + "”")
          : "";
      }
      if (!results.length) {
        html += '<p class="search-empty">' + esc(t("No results for", "Tiada hasil untuk")) + " “" + esc(q) + "”.<br>" +
          esc(t("Try: MO. SCANNER, PDF, install, privacy, support.", "Cuba: MU. SCANNER, PDF, pemasangan, privasi, sokongan.")) + "</p>";
      } else {
        html += '<ul class="search-results" role="listbox" aria-label="' + esc(t("Search results", "Hasil carian")) + '">';
        results.forEach(function (item, i) {
          var title = isMs() ? item.titleMs : item.titleEn;
          var desc = isMs() ? item.descMs : item.descEn;
          var badge = BADGE_LABEL[item.badge] || BADGE_LABEL.info;
          var badgeCls = item.badge === "available" ? "badge-ok" : "badge-info";
          html += '<li><a class="search-result" role="option" aria-selected="' + (i === activeIndex ? "true" : "false") + '" data-search-url="' + esc(item.url) + '" data-search-q="' + esc(q) + '" href="' + esc(item.url) + '">' +
            '<span class="sr-ic" aria-hidden="true">' + resultIcon(item.type) + "</span>" +
            '<span class="sr-main"><span class="sr-title">' + highlight(title, q) + "</span>" +
            '<span class="sr-desc">' + highlight(desc, q) + " · " + esc(t(TYPE_LABEL[item.type][0], TYPE_LABEL[item.type][1])) + "</span></span>" +
            '<span class="badge ' + badgeCls + '">' + esc(t(badge[0], badge[1])) + "</span></a></li>";
        });
        html += "</ul>";
      }
    }
    searchResultsEl.innerHTML = html;
    markActive();
  }

  function markActive() {
    var items = searchOverlay ? searchOverlay.querySelectorAll(".search-result") : [];
    items.forEach(function (el, i) {
      el.classList.toggle("is-active", i === activeIndex);
      el.setAttribute("aria-selected", i === activeIndex ? "true" : "false");
    });
    var current = items[activeIndex];
    if (current) current.scrollIntoView({ block: "nearest" });
  }

  function openSearch(trigger) {
    if (!searchOverlay) return;
    lastTrigger = trigger || document.activeElement;
    activeIndex = -1;
    searchOverlay.hidden = false;
    requestAnimationFrame(function () {
      searchOverlay.classList.add("show");
      document.body.style.overflow = "hidden";
      if (searchInput) searchInput.focus();
      renderSearch(searchInput ? searchInput.value : "");
    });
  }
  function closeSearch(refocus) {
    if (!searchOverlay || searchOverlay.hidden) return;
    searchOverlay.classList.remove("show");
    document.body.style.overflow = "";
    setTimeout(function () { searchOverlay.hidden = true; }, reduceMotion ? 0 : 200);
    if (refocus !== false && lastTrigger && lastTrigger.focus) lastTrigger.focus();
  }

  /* ---------------------------------------------------------------
     3. Sheets: install, more menu
     --------------------------------------------------------------- */
  var backdrop = null;
  function sheets() {
    return document.querySelectorAll("[data-sheet]");
  }
  function anySheetOpen() {
    var open = false;
    sheets().forEach(function (s) { if (s.classList.contains("show")) open = true; });
    return open;
  }
  function closeSheets() {
    sheets().forEach(function (s) { s.classList.remove("show"); s.setAttribute("aria-hidden", "true"); });
    if (backdrop) backdrop.classList.remove("show");
    document.body.style.overflow = "";
  }
  function openSheet(sel) {
    var el = document.querySelector(sel);
    if (!el) return;
    closeSheets();
    el.classList.add("show");
    el.removeAttribute("aria-hidden");
    if (backdrop) backdrop.classList.add("show");
    document.body.style.overflow = "hidden";
    renderInstallSteps();
  }

  /* ---------------------------------------------------------------
     4. Bottom navigation active tab
     --------------------------------------------------------------- */
  var TAB_SECTIONS = [
    { id: "apps", tab: "apps" },
    { id: "tools", tab: "tools" }
  ];
  function setActiveTab(name) {
    document.querySelectorAll("[data-tab]").forEach(function (btn) {
      var on = btn.getAttribute("data-tab") === name;
      btn.classList.toggle("is-active", on);
      if (on) btn.setAttribute("aria-current", "page"); else btn.removeAttribute("aria-current");
    });
  }
  function syncTabFromScroll() {
    if (location.pathname !== "/" || document.documentElement.dataset.w114View) return;
    var y = window.scrollY + window.innerHeight * 0.35;
    var current = "home";
    var studio = document.getElementById("studio");
    var apps = document.getElementById("apps");
    var tools = document.getElementById("tools");
    if (apps && y >= apps.offsetTop) current = "apps";
    if (tools && y >= tools.offsetTop) current = "tools";
    if (studio && y >= studio.offsetTop && y < (apps ? apps.offsetTop : Infinity)) current = "home";
    setActiveTab(current);
  }
  function syncTabFromHash() {
    if (location.pathname !== "/") return;
    var h = location.hash.replace("#", "");
    if (["apps", "inside", "download"].indexOf(h) !== -1) setActiveTab("apps");
    else if (h === "tools") setActiveTab("tools");
    else if (["services", "faq", "contact", "install-app"].indexOf(h) !== -1) setActiveTab("more");
    else if (h === "studio" || h === "" || h === "home" || h === "main") setActiveTab("home");
  }

  /* ---------------------------------------------------------------
     5. Offline status pill
     --------------------------------------------------------------- */
  function setOfflinePill(text, online) {
    var pill = document.querySelector("[data-offline-pill]");
    if (!pill) return;
    if (!text) { pill.classList.remove("show"); return; }
    pill.textContent = text;
    pill.classList.toggle("is-online", !!online);
    pill.classList.add("show");
  }
  var pillTimer = null;
  function showOfflinePill(text, online, ms) {
    setOfflinePill(text, online);
    if (pillTimer) clearTimeout(pillTimer);
    pillTimer = setTimeout(function () { setOfflinePill(""); }, ms || 4000);
  }
  window.addEventListener("offline", function () {
    showOfflinePill(t("You are offline. Saved pages still open; downloads and new pages need internet.", "Anda di luar talian. Halaman tersimpan masih dibuka; muat turun dan halaman baharu memerlukan internet."), false, 6000);
    var note = document.querySelector("[data-search-offline-note]");
    if (note) note.classList.add("show");
  });
  window.addEventListener("online", function () {
    showOfflinePill(t("Back online. Everything is up to date.", "Kembali dalam talian. Semua sudah terkini."), true, 3500);
    var note = document.querySelector("[data-search-offline-note]");
    if (note) note.classList.remove("show");
    if (searchOverlay && !searchOverlay.hidden && searchInput) renderSearch(searchInput.value);
  });

  /* ---------------------------------------------------------------
     6. Service worker registration and update notice
     --------------------------------------------------------------- */
  var waitingWorker = null;
  function showUpdateToast(worker) {
    waitingWorker = worker;
    var toast = document.querySelector("[data-update-toast]");
    if (!toast) return;
    toast.classList.add("show");
    var btn = toast.querySelector("[data-update-apply]");
    if (btn) btn.addEventListener("click", function () {
      if (waitingWorker) waitingWorker.postMessage({ type: "SKIP_WAITING" });
      toast.classList.remove("show");
    }, { once: true });
    var later = toast.querySelector("[data-update-later]");
    if (later) later.addEventListener("click", function () { toast.classList.remove("show"); }, { once: true });
  }
  var reloadDone = false;
  if ("serviceWorker" in navigator) {
    var hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!hadController || reloadDone) return;
      reloadDone = true;
      location.reload();
    });
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js").then(function (reg) {
        if (reg.waiting && hadController) showUpdateToast(reg.waiting);
        reg.addEventListener("updatefound", function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", function () {
            if (nw.state === "installed" && navigator.serviceWorker.controller) {
              showUpdateToast(nw);
            }
          });
        });
        /* Check for updates on focus and every 30 minutes. */
        document.addEventListener("visibilitychange", function () {
          if (document.visibilityState === "visible") reg.update().catch(function () {});
        });
        setInterval(function () { reg.update().catch(function () {}); }, 30 * 60 * 1000);
      }).catch(function () {
        /* PWA is progressive: the site works without a service worker. */
      });
    });
  }

  /* ---------------------------------------------------------------
     7. Wiring
     --------------------------------------------------------------- */
  function init() {
    searchOverlay = document.querySelector("[data-search-overlay]");
    searchInput = document.querySelector("[data-search-input]");
    searchResultsEl = document.querySelector("[data-search-results]");
    searchMetaEl = document.querySelector("[data-search-meta]");
    backdrop = document.querySelector("[data-sheet-backdrop]");

    /* Language change re-renders dynamic UI. site.js has no custom
       event, so watch the html lang attribute and the BM button. */
    var lastLang = document.documentElement.lang || "en";
    var langWatch = setInterval(function () {
      var now = document.documentElement.lang || "en";
      if (now !== lastLang) {
        lastLang = now;
        renderInstallSteps();
        if (searchOverlay && !searchOverlay.hidden && searchInput) renderSearch(searchInput.value);
        if (installed) markInstalled();
      }
    }, 400);
    document.querySelectorAll("[data-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setTimeout(function () {
          renderInstallSteps();
          if (searchOverlay && !searchOverlay.hidden && searchInput) renderSearch(searchInput.value);
        }, 60);
      });
    });

    /* Openers */
    document.querySelectorAll("[data-search-open]").forEach(function (btn) {
      btn.addEventListener("click", function () { openSearch(btn); });
    });
    document.querySelectorAll("[data-install-open]").forEach(function (btn) {
      btn.addEventListener("click", function () { openSheet("[data-install-sheet]"); });
    });
    document.querySelectorAll("[data-more-open]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var sheet = document.querySelector("[data-more-sheet]");
        if (sheet && sheet.classList.contains("show")) closeSheets();
        else openSheet("[data-more-sheet]");
      });
    });

    /* Install now button */
    var nowBtn = document.querySelector("[data-install-now]");
    if (nowBtn) {
      nowBtn.addEventListener("click", function () {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          deferredPrompt.userChoice.then(function (choice) {
            if (choice && choice.outcome === "accepted") {
              if (nowBtn) nowBtn.textContent = t("Installing…", "Memasang…");
            }
            deferredPrompt = null;
          }).catch(function () {});
        } else {
          nowBtn.disabled = true;
          nowBtn.textContent = t("Use the steps below", "Ikuti langkah di bawah");
          renderInstallSteps();
        }
      });
    }

    /* Sheet close buttons and backdrop */
    document.querySelectorAll("[data-sheet-close]").forEach(function (btn) {
      btn.addEventListener("click", closeSheets);
    });
    if (backdrop) backdrop.addEventListener("click", closeSheets);

    /* Search interactions */
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        activeIndex = -1;
        renderSearch(searchInput.value);
      });
      searchInput.addEventListener("keydown", function (event) {
        var items = searchOverlay.querySelectorAll(".search-result");
        if (event.key === "ArrowDown") {
          event.preventDefault();
          activeIndex = Math.min(items.length - 1, activeIndex + 1);
          markActive();
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          activeIndex = Math.max(-1, activeIndex - 1);
          markActive();
        } else if (event.key === "Enter") {
          var target = items[activeIndex] || items[0];
          if (target) {
            event.preventDefault();
            pushRecent(target.getAttribute("data-search-q") || searchInput.value);
            closeSearch(false);
            location.href = target.getAttribute("href");
          }
        } else if (event.key === "Escape") {
          closeSearch(true);
        }
      });
    }
    if (searchOverlay) {
      searchOverlay.addEventListener("click", function (event) {
        var chip = event.target.closest("[data-search-chip]");
        if (chip) {
          if (searchInput) { searchInput.value = chip.getAttribute("data-search-chip"); searchInput.focus(); }
          activeIndex = -1;
          renderSearch(searchInput ? searchInput.value : "");
          return;
        }
        if (event.target.closest("[data-search-clear]")) {
          saveRecent([]);
          renderSearch(searchInput ? searchInput.value : "");
          return;
        }
        var result = event.target.closest("[data-search-url]");
        if (result) {
          event.preventDefault();
          pushRecent(result.getAttribute("data-search-q") || (searchInput ? searchInput.value : ""));
          closeSearch(false);
          location.href = result.getAttribute("href");
        }
      });
      var closeBtn = searchOverlay.querySelector("[data-search-close]");
      if (closeBtn) closeBtn.addEventListener("click", function () { closeSearch(true); });
    }
    document.addEventListener("keydown", function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openSearch(document.body);
      }
      if (event.key === "Escape") {
        if (searchOverlay && !searchOverlay.hidden) closeSearch(true);
        else if (anySheetOpen()) closeSheets();
      }
    });

    /* Bottom navigation */
    var assistantBtn = document.querySelector("[data-tab-assistant]");
    if (assistantBtn) {
      assistantBtn.addEventListener("click", function (event) {
        event.preventDefault();
        setActiveTab("assistant");
        if (window.MOARIFF_ASSISTANT && window.MOARIFF_ASSISTANT.open) {
          window.MOARIFF_ASSISTANT.open();
        } else {
          window.__moariffWantAssistant = true;
        }
        setTimeout(syncTabFromHash, 600);
      });
    }
    window.addEventListener("scroll", syncTabFromScroll, { passive: true });
    window.addEventListener("hashchange", syncTabFromHash);
    syncTabFromHash();
    syncTabFromScroll();
    if (location.pathname !== "/") {
      var path = location.pathname;
      if (path.indexOf("/apps") === 0) setActiveTab("apps");
      else if (/^\/(?:support|about|contact|privacy|knowledge|journal)(?:\/|$)/.test(path)) setActiveTab("more");
      else setActiveTab("home");
    }

    /* Deep links from manifest shortcuts */
    try {
      var params = new URLSearchParams(location.search);
      if (params.get("open-search") === "1") openSearch(document.body);
      if (params.get("open-assistant") === "1") {
        setTimeout(function () {
          if (window.MOARIFF_ASSISTANT && window.MOARIFF_ASSISTANT.open) window.MOARIFF_ASSISTANT.open();
          else window.__moariffWantAssistant = true;
        }, 100);
      }
    } catch (e) {}

    /* First offline visit hint */
    if (!navigator.onLine) {
      showOfflinePill(t("You are offline. Saved pages still open.", "Anda di luar talian. Halaman tersimpan masih dibuka."), false, 6000);
    }

    renderInstallSteps();
    if (installed) markInstalled();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
