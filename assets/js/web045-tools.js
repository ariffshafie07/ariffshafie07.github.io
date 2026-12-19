/* WEB04.5 — MO. Web Tools controller. Local browser processing only.
   Image convert, image compress, QR code, image to PDF, PDF merge,
   PDF compress. No uploads, no network, no third-party scripts. */
(function () {
  "use strict";

  function isMs() { return document.documentElement.lang === "ms"; }
  function T(en, ms) { return isMs() ? ms : en; }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function sizeLabel(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / 1048576).toFixed(2) + " MB";
  }
  function basename(name) { return String(name || "file").replace(/\.[^.]+$/, ""); }
  function setStatus(el, text, kind) {
    if (!el) return;
    el.textContent = text || "";
    el.classList.remove("is-ok", "is-err", "is-busy");
    if (kind) el.classList.add("is-" + kind);
  }
  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function bindDownload(link, blob, filename) {
    if (link._url) { try { URL.revokeObjectURL(link._url); } catch (e) {} }
    var url = URL.createObjectURL(blob);
    link._url = url;
    link.href = url;
    link.download = filename;
    link.hidden = false;
    link.textContent = T("Download ", "Muat turun ") + filename + " (" + sizeLabel(blob.size) + ")";
  }

  /* ---------------- Image loading helper ---------------- */
  function readAsArrayBuffer(file) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(new Uint8Array(r.result)); };
      r.onerror = function () { rej(new Error("Read failed")); };
      r.readAsArrayBuffer(file);
    });
  }
  function loadImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { res({ img: img, url: url }); };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error("Not a readable image")); };
      img.src = url;
    });
  }
  function canvasBlob(canvas, type, quality) {
    return new Promise(function (res, rej) {
      canvas.toBlob(function (b) { if (b) res(b); else rej(new Error("Encode failed")); }, type, quality);
    });
  }

  /* Status retranslation registry. Each tool stores a render function that
     rebuilds its status text from stored state using the current language. */
  var statusRenderers = {};

  function registerStatusRenderer(key, fn) { statusRenderers[key] = fn; }
  function refreshAllStatuses() {
    Object.keys(statusRenderers).forEach(function (k) {
      try { statusRenderers[k](); } catch (e) {}
    });
  }

  /* ---------------- 1. Image convert ---------------- */
  var convertInput = $("#tool-convert-file");
  if (convertInput) {
    var convertStatus = $("#tool-convert-status");
    var convertLink = $("#tool-convert-download");
    var convertPreview = $("#tool-convert-preview");
    var convertInfo = $("#tool-convert-info");
    var convertState = { kind: "empty" };
    function renderConvertStatus() {
      var s = convertState;
      if (s.kind === "err-choose") setStatus(convertStatus, T("Choose an image first.", "Pilih imej dahulu."), "err");
      else if (s.kind === "busy") setStatus(convertStatus, T("Converting…", "Menukar…"), "busy");
      else if (s.kind === "ok") setStatus(convertStatus, T("Done. The file is ready to download.", "Siap. Fail sedia untuk dimuat turun."), "ok");
      else if (s.kind === "err") setStatus(convertStatus, T("Could not convert this image. ", "Tidak dapat menukar imej ini. ") + (s.msg || ""), "err");
      else setStatus(convertStatus, "", null);
    }
    registerStatusRenderer("convert", renderConvertStatus);
    $("#tool-convert-form").addEventListener("submit", async function (e) {
      e.preventDefault();
      var file = convertInput.files && convertInput.files[0];
      if (!file) { convertState = { kind: "err-choose" }; renderConvertStatus(); return; }
      var format = $("#tool-convert-format").value;
      var quality = Number($("#tool-convert-quality").value) / 100;
      try {
        convertState = { kind: "busy" }; renderConvertStatus();
        var loaded = await loadImage(file);
        var canvas = document.createElement("canvas");
        canvas.width = loaded.img.naturalWidth; canvas.height = loaded.img.naturalHeight;
        var ctx = canvas.getContext("2d");
        if (format === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
        ctx.drawImage(loaded.img, 0, 0);
        URL.revokeObjectURL(loaded.url);
        var blob = await canvasBlob(canvas, format, format === "image/png" ? undefined : quality);
        var ext = format === "image/png" ? "png" : format === "image/webp" ? "webp" : "jpg";
        var name = basename(file.name) + "." + ext;
        bindDownload(convertLink, blob, name);
        if (convertPreview) {
          if (convertPreview._url) URL.revokeObjectURL(convertPreview._url);
          convertPreview._url = URL.createObjectURL(blob);
          convertPreview.src = convertPreview._url;
          convertPreview.hidden = false;
        }
        if (convertInfo) convertInfo.textContent = file.name + " (" + sizeLabel(file.size) + ") → " + name + " (" + sizeLabel(blob.size) + ") · " + canvas.width + "×" + canvas.height;
        convertState = { kind: "ok" }; renderConvertStatus();
      } catch (err) {
        convertState = { kind: "err", msg: err.message || "" }; renderConvertStatus();
      }
    });
  }

  /* ---------------- 2. Image compress ---------------- */
  var compressInput = $("#tool-compress-file");
  if (compressInput) {
    var compStatus = $("#tool-compress-status");
    var compLink = $("#tool-compress-download");
    var compPreview = $("#tool-compress-preview");
    var compQuality = $("#tool-compress-quality");
    var compQualityOut = $("#tool-compress-quality-out");
    if (compQuality && compQualityOut) compQuality.addEventListener("input", function () { compQualityOut.textContent = compQuality.value + "%"; });
    var compState = { kind: "empty" };
    function renderCompStatus() {
      var s = compState;
      if (s.kind === "err-choose") setStatus(compStatus, T("Choose an image first.", "Pilih imej dahulu."), "err");
      else if (s.kind === "busy") setStatus(compStatus, T("Compressing…", "Memampatkan…"), "busy");
      else if (s.kind === "ok") setStatus(compStatus, T("Done. ", "Siap. ") + sizeLabel(s.before) + " → " + sizeLabel(s.after) + " (" + s.saved + "% " + T("smaller", "lebih kecil") + "), " + s.w + "×" + s.h + ".", "ok");
      else if (s.kind === "err") setStatus(compStatus, T("Could not compress this image. ", "Tidak dapat memampatkan imej ini. ") + (s.msg || ""), "err");
      else setStatus(compStatus, "", null);
    }
    registerStatusRenderer("compress", renderCompStatus);
    $("#tool-compress-form").addEventListener("submit", async function (e) {
      e.preventDefault();
      var file = compressInput.files && compressInput.files[0];
      if (!file) { compState = { kind: "err-choose" }; renderCompStatus(); return; }
      var q = Number(compQuality.value) / 100;
      var maxW = Number($("#tool-compress-width").value) || 0;
      var format = $("#tool-compress-format").value;
      try {
        compState = { kind: "busy" }; renderCompStatus();
        var loaded = await loadImage(file);
        var w = loaded.img.naturalWidth, h = loaded.img.naturalHeight;
        if (maxW > 0 && w > maxW) { h = Math.round(h * (maxW / w)); w = maxW; }
        var canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        var ctx = canvas.getContext("2d");
        if (format === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(loaded.img, 0, 0, w, h);
        URL.revokeObjectURL(loaded.url);
        var blob = await canvasBlob(canvas, format, q);
        var ext = format === "image/webp" ? "webp" : "jpg";
        var name = basename(file.name) + "-compressed." + ext;
        var saved = Math.max(0, Math.round((1 - blob.size / file.size) * 100));
        bindDownload(compLink, blob, name);
        if (compPreview) {
          if (compPreview._url) URL.revokeObjectURL(compPreview._url);
          compPreview._url = URL.createObjectURL(blob);
          compPreview.src = compPreview._url;
          compPreview.hidden = false;
        }
        compState = { kind: "ok", before: file.size, after: blob.size, saved: saved, w: w, h: h }; renderCompStatus();
      } catch (err) {
        compState = { kind: "err", msg: err.message || "" }; renderCompStatus();
      }
    });
  }

  /* ---------------- 3. QR code ---------------- */
  var qrBtn = $("#tool-qr-form");
  if (qrBtn) {
    var qrText = $("#tool-qr-text");
    var qrCanvas = $("#tool-qr-canvas");
    var qrStatus = $("#tool-qr-status");
    var qrLink = $("#tool-qr-download");
    var qrInfo = $("#tool-qr-info");
    var qrState = { kind: "empty" };
    function renderQrStatus() {
      var s = qrState;
      if (s.kind === "err-engine") setStatus(qrStatus, T("QR engine did not load.", "Enjin QR tidak dimuatkan."), "err");
      else if (s.kind === "err-text") setStatus(qrStatus, T("Enter text or a link first.", "Masukkan teks atau pautan dahulu."), "err");
      else if (s.kind === "ok") setStatus(qrStatus, T("QR code ready. Test it with your phone camera before you print or share it.", "Kod QR siap. Uji dengan kamera telefon sebelum dicetak atau dikongsi."), "ok");
      else if (s.kind === "err") setStatus(qrStatus, (s.msg || T("Could not make the QR code.", "Tidak dapat membuat kod QR.")), "err");
      else setStatus(qrStatus, "", null);
    }
    registerStatusRenderer("qr", renderQrStatus);
    qrBtn.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!window.MoQr) { qrState = { kind: "err-engine" }; renderQrStatus(); return; }
      var text = qrText.value.trim();
      if (!text) { qrState = { kind: "err-text" }; renderQrStatus(); return; }
      try {
        var pixels = Number($("#tool-qr-size").value) || 512;
        var res = window.MoQr.encode(text);
        window.MoQr.render(qrCanvas, res.matrix, { pixels: pixels });
        qrCanvas.hidden = false;
        qrCanvas.toBlob(function (blob) {
          if (!blob) return;
          bindDownload(qrLink, blob, "mo-qr-code.png");
        }, "image/png");
        if (qrInfo) qrInfo.textContent = T("Version ", "Versi ") + res.version + " · " + res.size + "×" + res.size + " " + T("modules", "modul");
        qrState = { kind: "ok" }; renderQrStatus();
      } catch (err) {
        qrState = { kind: "err", msg: err.message || "" }; renderQrStatus();
      }
    });
  }

  /* ---------------- 4. Image to PDF ---------------- */
  var imgPdfForm = $("#tool-imgpdf-form");
  if (imgPdfForm) {
    var imgPdfInput = $("#tool-imgpdf-files");
    var imgPdfStatus = $("#tool-imgpdf-status");
    var imgPdfLink = $("#tool-imgpdf-download");
    var imgPdfList = $("#tool-imgpdf-list");
    function showImgList() {
      if (!imgPdfList) return;
      imgPdfList.textContent = "";
      var files = imgPdfInput.files || [];
      for (var i = 0; i < files.length; i++) {
        var li = document.createElement("li");
        li.textContent = (i + 1) + ". " + files[i].name + " (" + sizeLabel(files[i].size) + ")";
        imgPdfList.appendChild(li);
      }
    }
    imgPdfInput.addEventListener("change", showImgList);
    var imgPdfState = { kind: "empty" };
    function renderImgPdfStatus() {
      var s = imgPdfState;
      if (s.kind === "err-engine") setStatus(imgPdfStatus, T("PDF engine did not load.", "Enjin PDF tidak dimuatkan."), "err");
      else if (s.kind === "err-files") setStatus(imgPdfStatus, T("Choose one or more images.", "Pilih satu atau lebih imej."), "err");
      else if (s.kind === "busy") setStatus(imgPdfStatus, T("Building PDF…", "Membina PDF…"), "busy");
      else if (s.kind === "ok") setStatus(imgPdfStatus, T("PDF ready with ", "PDF siap dengan ") + s.count + T(" page(s).", " halaman."), "ok");
      else if (s.kind === "err") setStatus(imgPdfStatus, T("Could not build the PDF. ", "Tidak dapat membina PDF. ") + (s.msg || ""), "err");
      else setStatus(imgPdfStatus, "", null);
    }
    registerStatusRenderer("imgpdf", renderImgPdfStatus);
    imgPdfForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (!window.MoPdf) { imgPdfState = { kind: "err-engine" }; renderImgPdfStatus(); return; }
      var files = Array.prototype.slice.call(imgPdfInput.files || []);
      if (!files.length) { imgPdfState = { kind: "err-files" }; renderImgPdfStatus(); return; }
      try {
        imgPdfState = { kind: "busy" }; renderImgPdfStatus();
        var items = [];
        for (var i = 0; i < files.length; i++) {
          var loaded = await loadImage(files[i]);
          var canvas = document.createElement("canvas");
          canvas.width = loaded.img.naturalWidth; canvas.height = loaded.img.naturalHeight;
          var ctx = canvas.getContext("2d");
          ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(loaded.img, 0, 0);
          URL.revokeObjectURL(loaded.url);
          var blob = await canvasBlob(canvas, "image/jpeg", 0.9);
          items.push({ bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height });
        }
        var pageSize = $("#tool-imgpdf-size").value;
        var margin = Number($("#tool-imgpdf-margin").value) || 24;
        var bytes = window.MoPdf.imagesToPdf(items, { pageSize: pageSize, margin: margin });
        var out = new Blob([bytes], { type: "application/pdf" });
        bindDownload(imgPdfLink, out, "mo-images.pdf");
        imgPdfState = { kind: "ok", count: items.length }; renderImgPdfStatus();
      } catch (err) {
        imgPdfState = { kind: "err", msg: err.message || "" }; renderImgPdfStatus();
      }
    });
  }

  /* ---------------- 5. PDF merge ---------------- */
  var mergeForm = $("#tool-merge-form");
  if (mergeForm) {
    var mergeInput = $("#tool-merge-files");
    var mergeStatus = $("#tool-merge-status");
    var mergeLink = $("#tool-merge-download");
    var mergeList = $("#tool-merge-list");
    function showMergeList() {
      if (!mergeList) return;
      mergeList.textContent = "";
      var files = mergeInput.files || [];
      for (var i = 0; i < files.length; i++) {
        var li = document.createElement("li");
        li.textContent = (i + 1) + ". " + files[i].name + " (" + sizeLabel(files[i].size) + ")";
        mergeList.appendChild(li);
      }
    }
    mergeInput.addEventListener("change", showMergeList);
    var mergeState = { kind: "empty" };
    function renderMergeStatus() {
      var s = mergeState;
      if (s.kind === "err-engine") setStatus(mergeStatus, T("PDF engine did not load.", "Enjin PDF tidak dimuatkan."), "err");
      else if (s.kind === "err-few") setStatus(mergeStatus, T("Choose at least two PDF files.", "Pilih sekurang-kurangnya dua fail PDF."), "err");
      else if (s.kind === "busy") setStatus(mergeStatus, T("Merging PDFs…", "Menggabungkan PDF…"), "busy");
      else if (s.kind === "ok") setStatus(mergeStatus, T("Merged ", "Digabung ") + s.files + T(" files into ", " fail menjadi ") + s.pages + T(" pages.", " halaman."), "ok");
      else if (s.kind === "err") setStatus(mergeStatus, T("Could not merge these PDFs. ", "Tidak dapat menggabungkan PDF ini. ") + (s.msg || "") + " " + T("Use unencrypted standard PDFs.", "Gunakan PDF standard tanpa penyulitan."), "err");
      else setStatus(mergeStatus, "", null);
    }
    registerStatusRenderer("merge", renderMergeStatus);
    mergeForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (!window.MoPdf) { mergeState = { kind: "err-engine" }; renderMergeStatus(); return; }
      var files = Array.prototype.slice.call(mergeInput.files || []);
      if (files.length < 2) { mergeState = { kind: "err-few" }; renderMergeStatus(); return; }
      try {
        mergeState = { kind: "busy" }; renderMergeStatus();
        var buffers = [];
        for (var i = 0; i < files.length; i++) buffers.push(await readAsArrayBuffer(files[i]));
        var res = await window.MoPdf.mergePdfs(buffers);
        var out = new Blob([res.bytes], { type: "application/pdf" });
        bindDownload(mergeLink, out, "mo-merged.pdf");
        mergeState = { kind: "ok", files: files.length, pages: res.pages }; renderMergeStatus();
      } catch (err) {
        mergeState = { kind: "err", msg: err.message || "" }; renderMergeStatus();
      }
    });
  }

  /* ---------------- 6. PDF compress ---------------- */
  var pdfCompForm = $("#tool-pdfcomp-form");
  if (pdfCompForm) {
    var pdfCompInput = $("#tool-pdfcomp-file");
    var pdfCompStatus = $("#tool-pdfcomp-status");
    var pdfCompLink = $("#tool-pdfcomp-download");
    var pdfCompQuality = $("#tool-pdfcomp-quality");
    var pdfCompQualityOut = $("#tool-pdfcomp-quality-out");
    if (pdfCompQuality && pdfCompQualityOut) pdfCompQuality.addEventListener("input", function () { pdfCompQualityOut.textContent = pdfCompQuality.value + "%"; });
    var pdfCompState = { kind: "empty" };
    function renderPdfCompStatus() {
      var s = pdfCompState;
      if (s.kind === "err-engine") setStatus(pdfCompStatus, T("PDF engine did not load.", "Enjin PDF tidak dimuatkan."), "err");
      else if (s.kind === "err-file") setStatus(pdfCompStatus, T("Choose a PDF first.", "Pilih PDF dahulu."), "err");
      else if (s.kind === "busy") setStatus(pdfCompStatus, T("Compressing PDF…", "Memampatkan PDF…"), "busy");
      else if (s.kind === "ok-replaced") setStatus(pdfCompStatus, T("Done. ", "Siap. ") + sizeLabel(s.before) + " → " + sizeLabel(s.after) + " (" + s.saved + "% " + T("smaller", "lebih kecil") + "). " + s.replaced + T(" image(s) recompressed.", " imej dimampatkan semula."), "ok");
      else if (s.kind === "ok-none") setStatus(pdfCompStatus, T("This PDF has no JPEG images to recompress. The file was saved again and is about the same size. Text-only PDFs are usually already compact.", "PDF ini tiada imej JPEG untuk dimampatkan semula. Fail disimpan semula dan saiznya hampir sama. PDF teks biasanya sudah padat."), "ok");
      else if (s.kind === "err") setStatus(pdfCompStatus, T("Could not compress this PDF. ", "Tidak dapat memampatkan PDF ini. ") + (s.msg || ""), "err");
      else setStatus(pdfCompStatus, "", null);
    }
    registerStatusRenderer("pdfcomp", renderPdfCompStatus);
    pdfCompForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (!window.MoPdf) { pdfCompState = { kind: "err-engine" }; renderPdfCompStatus(); return; }
      var file = pdfCompInput.files && pdfCompInput.files[0];
      if (!file) { pdfCompState = { kind: "err-file" }; renderPdfCompStatus(); return; }
      try {
        pdfCompState = { kind: "busy" }; renderPdfCompStatus();
        var bytes = await readAsArrayBuffer(file);
        var res = await window.MoPdf.compressPdf(bytes, { quality: Number(pdfCompQuality.value) / 100 });
        var out = new Blob([res.bytes], { type: "application/pdf" });
        bindDownload(pdfCompLink, out, basename(file.name) + "-compressed.pdf");
        if (res.replaced > 0) {
          var saved = Math.max(0, Math.round((1 - res.after / res.before) * 100));
          pdfCompState = { kind: "ok-replaced", before: res.before, after: res.after, saved: saved, replaced: res.replaced }; renderPdfCompStatus();
        } else {
          pdfCompState = { kind: "ok-none" }; renderPdfCompStatus();
        }
      } catch (err) {
        pdfCompState = { kind: "err", msg: err.message || "" }; renderPdfCompStatus();
      }
    });
  }

  /* WEB04.8 — MO. PDF Tools standalone app: relabel a finished download
     button when the visitor changes EN/BM, so the control follows the page
     language. Scoped to this app page; other pages keep their current text. */
  var appRoot = document.body;
  if (appRoot && appRoot.classList.contains("app-body") && appRoot.getAttribute("data-app") === "pdf") {
    var syncDownloadLabels = function () {
      $all(".app-tool .tool-download").forEach(function (link) {
        if (link.hidden || !link.download) return;
        var m = /\(([^()]+)\)\s*$/.exec(link.textContent || "");
        if (!m) return;
        link.textContent = T("Download ", "Muat turun ") + link.download + " (" + m[1] + ")";
      });
    };
    if (window.MutationObserver) {
      new MutationObserver(function () {
        syncDownloadLabels();
        refreshAllStatuses();
      }).observe(document.documentElement, {
        attributes: true, attributeFilter: ["lang"]
      });
    }
  } else {
    /* Keep status messages in sync with language on other pages too. */
    if (window.MutationObserver) {
      new MutationObserver(function () { refreshAllStatuses(); }).observe(document.documentElement, {
        attributes: true, attributeFilter: ["lang"]
      });
    }
  }
})();
