/* WEB04.5 — MO. PDF mini engine (local browser only, no network, no library).
   Small, careful PDF helpers for MO. Web Tools:
   - imagesToPdf(): build a PDF from JPEG images.
   - mergePdfs(): join pages of several PDFs in order.
   - compressPdf(): recompress JPEG images inside a PDF and write a clean file.
   Supported input: unencrypted PDF 1.x with classic parsing by object scan,
   including objects stored in compressed object streams (FlateDecode).
   Clear errors are returned for unsupported files. Nothing leaves the browser. */
(function (global) {
  "use strict";

  function latin1(bytes) {
    var s = "", chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(bytes.length, i + chunk)));
    }
    return s;
  }
  function bytesOf(str) {
    var u = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) u[i] = str.charCodeAt(i) & 255;
    return u;
  }
  function concat(list) {
    var total = 0, i;
    for (i = 0; i < list.length; i++) total += list[i].length;
    var out = new Uint8Array(total), off = 0;
    for (i = 0; i < list.length; i++) { out.set(list[i], off); off += list[i].length; }
    return out;
  }
  function pad10(n) { var s = String(n); while (s.length < 10) s = "0" + s; return s; }

  /* ---------------- Writer ---------------- */
  function Writer() { this.bodies = []; }
  Writer.prototype.add = function (dict, stream) {
    this.bodies.push({ dict: dict, stream: stream || null });
    return this.bodies.length;
  };
  Writer.prototype.set = function (id, dict, stream) {
    this.bodies[id - 1] = { dict: dict, stream: stream || null };
  };
  Writer.prototype.toBytes = function (rootId) {
    var parts = [bytesOf("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n")];
    var offset = parts[0].length;
    var offsets = [];
    for (var i = 0; i < this.bodies.length; i++) {
      var b = this.bodies[i];
      offsets.push(offset);
      var head = bytesOf((i + 1) + " 0 obj\n" + b.dict + "\n");
      parts.push(head); offset += head.length;
      if (b.stream) {
        var s1 = bytesOf("stream\n"); parts.push(s1); offset += s1.length;
        parts.push(b.stream); offset += b.stream.length;
        var s2 = bytesOf("\nendstream\n"); parts.push(s2); offset += s2.length;
      }
      var tail = bytesOf("endobj\n"); parts.push(tail); offset += tail.length;
    }
    var xrefPos = offset;
    var xref = "xref\n0 " + (this.bodies.length + 1) + "\n0000000000 65535 f \n";
    for (var j = 0; j < offsets.length; j++) xref += pad10(offsets[j]) + " 00000 n \n";
    xref += "trailer\n<< /Size " + (this.bodies.length + 1) + " /Root " + rootId + " 0 R >>\nstartxref\n" + xrefPos + "\n%%EOF\n";
    parts.push(bytesOf(xref));
    return concat(parts);
  };

  /* ---------------- Parser ---------------- */
  async function inflate(bytes) {
    if (typeof DecompressionStream === "undefined") throw new Error("This browser cannot decompress PDF streams.");
    var ds = new DecompressionStream("deflate");
    var stream = new Blob([bytes]).stream().pipeThrough(ds);
    var ab = await new Response(stream).arrayBuffer();
    return new Uint8Array(ab);
  }

  async function parsePdf(bytes) {
    if (bytes.length < 8 || latin1(bytes.subarray(0, 5)) !== "%PDF-") {
      throw new Error("This file is not a PDF.");
    }
    var text = latin1(bytes);
    var tail = text.slice(-3000);
    if (/\/Encrypt\s/.test(tail) || /\/Encrypt\s+\d+\s+\d+\s+R/.test(text.slice(-8000))) {
      throw new Error("This PDF is password-protected or encrypted. Remove protection first.");
    }
    var objs = new Map();
    var re = /(\d+)\s+(\d+)\s+obj\b/g;
    var m, cursor = 0;
    while ((m = re.exec(text)) !== null) {
      if (m.index < cursor) continue;
      var id = parseInt(m[1], 10), gen = parseInt(m[2], 10);
      var start = m.index + m[0].length;
      var endobj = text.indexOf("endobj", start);
      if (endobj === -1) break;
      var streamKw = /\bstream(\r\n|\n|\r)/.exec(text.slice(start, endobj));
      var dict, streamBytes = null, objEnd;
      if (streamKw) {
        var dictEnd = start + streamKw.index;
        dict = text.slice(start, dictEnd).trim();
        var streamStart = dictEnd + streamKw[0].length;
        var endStream = text.indexOf("endstream", streamStart);
        if (endStream === -1) endStream = endobj;
        var dataEnd = endStream;
        if (text[dataEnd - 1] === "\n") dataEnd--;
        if (text[dataEnd - 1] === "\r") dataEnd--;
        streamBytes = bytes.subarray(streamStart, dataEnd);
        objEnd = text.indexOf("endobj", endStream);
        if (objEnd === -1) objEnd = endStream + 9;
        cursor = objEnd + 6;
        re.lastIndex = cursor;
      } else {
        dict = text.slice(start, endobj).trim();
        objEnd = endobj;
        cursor = objEnd + 6;
        re.lastIndex = cursor;
      }
      objs.set(id, { id: id, gen: gen, dict: dict, stream: streamBytes });
    }

    /* Expand compressed object streams (ObjStm). */
    var objStmObjs = [];
    objs.forEach(function (o) {
      if (o.stream && /\/Type\s*\/ObjStm\b/.test(o.dict)) objStmObjs.push(o);
    });
    for (var k = 0; k < objStmObjs.length; k++) {
      var so = objStmObjs[k];
      if (!/\/Filter\s*\/FlateDecode\b/.test(so.dict) && /\/Filter\b/.test(so.dict)) continue;
      var n = parseInt((/\/N\s+(\d+)/.exec(so.dict) || [0, 0])[1], 10);
      var first = parseInt((/\/First\s+(\d+)/.exec(so.dict) || [0, 0])[1], 10);
      if (!n || !first) continue;
      var raw;
      try {
        raw = /\/Filter\b/.test(so.dict) ? await inflate(so.stream) : so.stream;
      } catch (e) { continue; }
      var data = latin1(raw);
      var header = data.slice(0, first).trim().split(/\s+/);
      var entries = [];
      for (var i = 0; i + 1 < header.length && entries.length < n; i += 2) {
        entries.push({ id: parseInt(header[i], 10), off: parseInt(header[i + 1], 10) });
      }
      for (var j = 0; j < entries.length; j++) {
        var from = first + entries[j].off;
        var to = j + 1 < entries.length ? first + entries[j + 1].off : data.length;
        var body = data.slice(from, to).trim();
        if (!objs.has(entries[j].id)) {
          objs.set(entries[j].id, { id: entries[j].id, gen: 0, dict: body, stream: null });
        }
      }
    }

    /* Find the document root. */
    var rootId = null;
    objs.forEach(function (o) {
      if (/\/Type\s*\/Catalog\b/.test(o.dict)) rootId = o.id;
      var rm = /\/Root\s+(\d+)\s+\d+\s+R/.exec(o.dict);
      if (!rootId && rm) rootId = parseInt(rm[1], 10);
    });
    if (!rootId) {
      var tm = /\/Root\s+(\d+)\s+\d+\s+R/.exec(text.slice(-4000));
      if (tm) rootId = parseInt(tm[1], 10);
    }
    if (!rootId || !objs.has(rootId)) throw new Error("This PDF has no readable document root.");
    return { objs: objs, rootId: rootId };
  }

  /* ---------------- Dictionary helpers ---------------- */
  function refOf(dict, key) {
    var m = new RegExp("/" + key + "\\s+(\\d+)\\s+\\d+\\s+R").exec(dict);
    return m ? parseInt(m[1], 10) : null;
  }
  function extractValue(dict, key) {
    var m = new RegExp("/" + key + "(?![A-Za-z0-9])\\s*").exec(dict);
    if (!m) return null;
    var i = m.index + m[0].length;
    if (dict[i] === "[") {
      var depth = 0, j = i;
      for (; j < dict.length; j++) {
        if (dict[j] === "[") depth++;
        else if (dict[j] === "]") { depth--; if (depth === 0) { j++; break; } }
      }
      return dict.slice(i, j);
    }
    var rest = dict.slice(i);
    var rm = /^(\d+)\s+\d+\s+R/.exec(rest);
    if (rm) return rm[0];
    if (rest[0] === "<" && rest[1] === "<") return null;
    var nm = /^\/[^\s<>\[\]()\/]+/.exec(rest);
    if (nm) return nm[0];
    var numm = /^[-+]?[\d.]+/.exec(rest);
    if (numm) return numm[0];
    return null;
  }
  function resolveRef(doc, dict, key) {
    var ref = refOf(dict, key);
    if (ref && doc.objs.has(ref)) return doc.objs.get(ref).dict;
    return null;
  }
  function stripKey(dict, key) {
    return dict.replace(new RegExp("\\s*/" + key + "(?![A-Za-z0-9])\\s*(\\[[^\\]]*\\]|\\d+\\s+\\d+\\s+R|/[^\\s<>\\[\\]()\\/]+|[-+]?[\\d.]+|<<[\\s\\S]*?>>)", "g"), "");
  }

  function collectPages(doc) {
    var objs = doc.objs;
    var pages = [];
    var seen = new Set();
    var root = objs.get(doc.rootId);
    var pagesId = refOf(root.dict, "Pages");
    if (!pagesId || !objs.has(pagesId)) throw new Error("This PDF has no page tree.");
    function walk(id, inherited) {
      if (seen.has(id)) return;
      seen.add(id);
      var o = objs.get(id);
      if (!o) return;
      var inh = {};
      Object.keys(inherited).forEach(function (k) { inh[k] = inherited[k]; });
      ["MediaBox", "CropBox", "Resources", "Rotate"].forEach(function (k) {
        var v = extractValue(o.dict, k);
        if (v != null) inh[k] = v;
      });
      var isPages = /\/Type\s*\/Pages\b/.test(o.dict) || extractValue(o.dict, "Kids") != null;
      if (isPages) {
        var kids = extractValue(o.dict, "Kids") || "";
        var kre = /(\d+)\s+\d+\s+R/g, km;
        while ((km = kre.exec(kids)) !== null) walk(parseInt(km[1], 10), inh);
      } else {
        pages.push({ id: id, inherited: inh });
      }
    }
    walk(pagesId, {});
    if (!pages.length) throw new Error("This PDF has no pages.");
    return pages;
  }

  /* Copy an object graph into a new Writer. References are rewritten. */
  function makeCopier(writer, doc, memo) {
    function copyObject(oldId) {
      if (memo.has(oldId)) return memo.get(oldId);
      var o = doc.objs.get(oldId);
      if (!o) return null;
      var newId = writer.add("placeholder");
      memo.set(oldId, newId);
      var dict = o.dict;
      var stream = o.stream;
      function replaceRefs(s) {
        return s.replace(/(\d+)\s+\d+\s+R/g, function (all, num) {
          var refId = parseInt(num, 10);
          if (refId === oldId && false) return all;
          var mapped = copyObject(refId);
          return mapped ? mapped + " 0 R" : "null";
        });
      }
      var newDict = replaceRefs(dict);
      var newStream = stream;
      if (stream && /\/Length\s+\d+\s+\d+\s+R\b/.test(dict)) {
        newDict = newDict.replace(/\/Length\s+\d+\s+\d+\s+R\b/, "/Length " + stream.length);
      }
      writer.set(newId, newDict, newStream);
      return newId;
    }
    return copyObject;
  }

  /* ---------------- Images to PDF ---------------- */
  /* items: [{ bytes: Uint8Array(JPEG), width, height }]
     opts: { pageSize: 'a4'|'letter'|'auto', margin: points } */
  function imagesToPdf(items, opts) {
    opts = opts || {};
    if (!items || !items.length) throw new Error("Add at least one image.");
    var margin = typeof opts.margin === "number" ? opts.margin : 24;
    var writer = new Writer();
    var catalogId = writer.add("placeholder");
    var pagesId = writer.add("placeholder");
    var pageIds = [];
    var sizes = { a4: [595.28, 841.89], letter: [612, 792] };
    items.forEach(function (img) {
      var pw, ph;
      var chosen = opts.pageSize || "a4";
      if (chosen === "auto") {
        pw = img.width * 0.75 + margin * 2;
        ph = img.height * 0.75 + margin * 2;
      } else {
        var sz = sizes[chosen] || sizes.a4;
        if (img.width > img.height) { pw = sz[1]; ph = sz[0]; } else { pw = sz[0]; ph = sz[1]; }
      }
      var boxW = Math.max(1, pw - margin * 2), boxH = Math.max(1, ph - margin * 2);
      var scale = Math.min(boxW / img.width, boxH / img.height);
      var dw = img.width * scale, dh = img.height * scale;
      var dx = (pw - dw) / 2, dy = (ph - dh) / 2;
      var imgId = writer.add(
        "<< /Type /XObject /Subtype /Image /Width " + img.width + " /Height " + img.height +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + img.bytes.length + " >>",
        img.bytes
      );
      var content = "q\n" + dw.toFixed(2) + " 0 0 " + dh.toFixed(2) + " " + dx.toFixed(2) + " " + dy.toFixed(2) + " cm\n/Im0 Do\nQ\n";
      var contentBytes = bytesOf(content);
      var contentId = writer.add("<< /Length " + contentBytes.length + " >>", contentBytes);
      var pageId = writer.add(
        "<< /Type /Page /Parent " + pagesId + " 0 R /MediaBox [0 0 " + pw.toFixed(2) + " " + ph.toFixed(2) +
        "] /Resources << /XObject << /Im0 " + imgId + " 0 R >> >> /Contents " + contentId + " 0 R >>"
      );
      pageIds.push(pageId);
    });
    writer.set(pagesId, "<< /Type /Pages /Kids [" + pageIds.map(function (id) { return id + " 0 R"; }).join(" ") + "] /Count " + pageIds.length + " >>");
    writer.set(catalogId, "<< /Type /Catalog /Pages " + pagesId + " 0 R >>");
    return writer.toBytes(catalogId);
  }

  /* ---------------- PDF merge ---------------- */
  async function mergePdfs(files) {
    if (!files || files.length < 2) throw new Error("Add at least two PDF files to merge.");
    var writer = new Writer();
    var catalogId = writer.add("placeholder");
    var pagesId = writer.add("placeholder");
    var allPageIds = [];
    for (var i = 0; i < files.length; i++) {
      var doc;
      try { doc = await parsePdf(files[i]); }
      catch (e) { throw new Error("File " + (i + 1) + ": " + e.message); }
      var pages = collectPages(doc);
      var memo = new Map();
      var copy = makeCopier(writer, doc, memo);
      for (var p = 0; p < pages.length; p++) {
        var pg = pages[p];
        var newId = copy(pg.id);
        var o = doc.objs.get(pg.id);
        var dict = writer.bodies[newId - 1].dict;
        dict = stripKey(dict, "Parent");
        if (!/\/MediaBox\b/.test(dict)) {
          var mb = pg.inherited.MediaBox || "[0 0 595.28 841.89]";
          dict = dict.replace(/<<\s*/, "<< /MediaBox " + (mb.charAt(0) === "[" ? mb : (resolveRef(doc, o.dict, "MediaBox") ? mb : mb)) + " ");
        }
        if (!/\/Resources\b/.test(dict)) {
          var res = pg.inherited.Resources;
          if (res) {
            var resDict = /^\d+\s+\d+\s+R$/.test(res) ? res : res;
            dict = dict.replace(/<<\s*/, "<< /Resources " + (resDict.charAt(0) === "[" ? "<< >>" : resDict) + " ");
          }
        }
        if (!/\/Rotate\b/.test(dict) && pg.inherited.Rotate != null) {
          dict = dict.replace(/<<\s*/, "<< /Rotate " + pg.inherited.Rotate + " ");
        }
        writer.set(newId, dict, writer.bodies[newId - 1].stream);
        allPageIds.push(newId);
      }
    }
    writer.set(pagesId, "<< /Type /Pages /Kids [" + allPageIds.map(function (id) { return id + " 0 R"; }).join(" ") + "] /Count " + allPageIds.length + " >>");
    writer.set(catalogId, "<< /Type /Catalog /Pages " + pagesId + " 0 R >>");
    return { bytes: writer.toBytes(catalogId), pages: allPageIds.length };
  }

  /* ---------------- PDF compression (JPEG images) ---------------- */
  async function jpegRecompress(bytes, quality) {
    var blob = new Blob([bytes], { type: "image/jpeg" });
    var bmp;
    if (global.createImageBitmap) {
      bmp = await global.createImageBitmap(blob);
    } else {
      bmp = await new Promise(function (res, rej) {
        var im = new Image();
        im.onload = function () { res(im); };
        im.onerror = function () { rej(new Error("Image decode failed")); };
        im.src = URL.createObjectURL(blob);
      });
    }
    var w = bmp.width, h = bmp.height;
    var canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0);
    if (bmp.close) { try { bmp.close(); } catch (e) {} }
    var outBlob = await new Promise(function (res) { canvas.toBlob(res, "image/jpeg", quality); });
    if (!outBlob) throw new Error("Image compress failed");
    return { bytes: new Uint8Array(await outBlob.arrayBuffer()), width: w, height: h };
  }

  async function compressPdf(bytes, opts) {
    opts = opts || {};
    var quality = typeof opts.quality === "number" ? opts.quality : 0.6;
    var doc = await parsePdf(bytes);
    var maxId = 0;
    doc.objs.forEach(function (o, id) { if (id > maxId) maxId = id; });
    var replaced = 0, images = 0;
    var jobs = [];
    doc.objs.forEach(function (o) {
      if (!o.stream) return;
      var d = o.dict;
      if (!/\/Subtype\s*\/Image\b/.test(d)) return;
      if (!/\/Filter\s*\/DCTDecode\b/.test(d)) return;
      if (/\/DecodeParms\b/.test(d) || /\/SMask\b/.test(d)) return;
      images++;
      jobs.push((async function () {
        try {
          var out = await jpegRecompress(o.stream, quality);
          if (out.bytes.length > 0 && out.bytes.length < o.stream.length * 0.98) {
            o.stream = out.bytes;
            o.dict = o.dict.replace(/\/Length\s+\d+/g, "/Length " + out.bytes.length);
            if (!/\/Length\b/.test(o.dict)) o.dict = o.dict.replace(/>>\s*$/, "/Length " + out.bytes.length + " >>");
            replaced++;
          }
        } catch (e) { /* leave this image unchanged */ }
      })());
    });
    await Promise.all(jobs);
    var writer = new Writer();
    for (var id = 1; id <= maxId; id++) {
      var o = doc.objs.get(id);
      if (o) writer.add(o.dict, o.stream);
      else writer.add("null");
    }
    var outBytes = writer.toBytes(doc.rootId);
    return { bytes: outBytes, before: bytes.length, after: outBytes.length, images: images, replaced: replaced };
  }

  global.MoPdf = {
    imagesToPdf: imagesToPdf,
    mergePdfs: mergePdfs,
    compressPdf: compressPdf,
    parsePdf: parsePdf
  };
})(typeof window !== "undefined" ? window : globalThis);
