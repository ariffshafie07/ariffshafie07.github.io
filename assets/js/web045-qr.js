/* WEB04.5 — MO. QR generator (local browser only, no network, no library).
   Byte-mode QR code, error correction level M, versions 1–10 (up to 213
   UTF-8 bytes). Standard ISO/IEC 18004 layout: finder, timing, alignment,
   format/version BCH bits, Reed-Solomon blocks, all 8 masks with penalty. */
(function (global) {
  "use strict";

  /* version: [totalDataCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] for ECC M */
  var ECC_M = {
    1: [16, 10, 1, 16, 0, 0],
    2: [28, 16, 1, 28, 0, 0],
    3: [44, 26, 1, 44, 0, 0],
    4: [64, 18, 2, 32, 0, 0],
    5: [86, 24, 2, 43, 0, 0],
    6: [108, 16, 4, 27, 0, 0],
    7: [124, 18, 4, 31, 0, 0],
    8: [154, 22, 2, 38, 2, 39],
    9: [182, 22, 3, 36, 2, 37],
    10: [216, 26, 4, 43, 1, 44]
  };
  var ALIGN = {
    1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30],
    6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50]
  };

  /* GF(256) with polynomial 0x11D */
  var EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x; LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();
  function gmul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }

  function rsGenerator(degree) {
    var poly = [1];
    for (var i = 0; i < degree; i++) {
      var next = new Array(poly.length + 1).fill(0);
      var root = EXP[i];
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gmul(poly[j], root);
      }
      poly = next;
    }
    return poly;
  }
  function rsRemainder(data, ecLen) {
    var gen = rsGenerator(ecLen);
    var res = new Uint8Array(ecLen);
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ res[0];
      res.copyWithin(0, 1);
      res[ecLen - 1] = 0;
      for (var j = 0; j < ecLen; j++) res[j] ^= gmul(gen[j + 1], factor);
    }
    return res;
  }

  function pickVersion(byteLen) {
    for (var v = 1; v <= 10; v++) {
      var cap = ECC_M[v][0] - (v < 10 ? 2 : 3);
      if (byteLen <= cap) return v;
    }
    return 0;
  }

  function utf8Bytes(text) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(text);
    var out = [];
    var s = unescape(encodeURIComponent(text));
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return new Uint8Array(out);
  }

  function buildCodewords(bytes, version) {
    var info = ECC_M[version];
    var totalData = info[0];
    var bits = [];
    function push(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    push(4, 4); // byte mode
    push(bytes.length, version < 10 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) push(bytes[i], 8);
    var capBits = totalData * 8;
    var term = Math.min(4, capBits - bits.length);
    for (var t = 0; t < term; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var data = [];
    for (var b = 0; b < bits.length; b += 8) {
      var byte = 0;
      for (var k = 0; k < 8; k++) byte = (byte << 1) | bits[b + k];
      data.push(byte);
    }
    var pad = [0xEC, 0x11], p = 0;
    while (data.length < totalData) { data.push(pad[p % 2]); p++; }

    /* split blocks */
    var blocks = [], pos = 0, n;
    for (n = 0; n < info[2]; n++) { blocks.push(data.slice(pos, pos + info[3])); pos += info[3]; }
    for (n = 0; n < info[4]; n++) { blocks.push(data.slice(pos, pos + info[5])); pos += info[5]; }
    var eccs = blocks.map(function (blk) { return rsRemainder(blk, info[1]); });

    var out = [];
    var maxLen = 0;
    blocks.forEach(function (blk) { if (blk.length > maxLen) maxLen = blk.length; });
    for (var c = 0; c < maxLen; c++) {
      for (var bi = 0; bi < blocks.length; bi++) {
        if (c < blocks[bi].length) out.push(blocks[bi][c]);
      }
    }
    for (var e = 0; e < info[1]; e++) {
      for (var bj = 0; bj < eccs.length; bj++) out.push(eccs[bj][e]);
    }
    return out;
  }

  function formatBits(mask) {
    var data = mask; // ECC level M = 00
    var rem = data << 10;
    for (var i = 14; i >= 10; i--) if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
    return ((data << 10) | rem) ^ 0x5412;
  }
  function versionBits(version) {
    var rem = version << 12;
    for (var i = 17; i >= 12; i--) if ((rem >>> i) & 1) rem ^= 0x1F25 << (i - 12);
    return (version << 12) | rem;
  }

  function makeMatrix(version, codewords, mask) {
    var n = 17 + 4 * version;
    var m = [], fn = [];
    for (var r = 0; r < n; r++) {
      m.push(new Uint8Array(n));
      fn.push(new Uint8Array(n));
    }
    function setF(r, c, dark) {
      if (r < 0 || c < 0 || r >= n || c >= n) return;
      m[r][c] = dark ? 1 : 0; fn[r][c] = 1;
    }
    /* finder + separator */
    function finder(r0, c0) {
      for (var dr = -1; dr <= 7; dr++) {
        for (var dc = -1; dc <= 7; dc++) {
          var rr = r0 + dr, cc = c0 + dc;
          if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
          var inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          var dark = false;
          if (inside) {
            var edge = dr === 0 || dr === 6 || dc === 0 || dc === 6;
            var core = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
            dark = edge || core;
          }
          setF(rr, cc, dark);
        }
      }
    }
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
    /* timing */
    for (var i = 0; i < n; i++) {
      if (!fn[6][i]) setF(6, i, i % 2 === 0);
      if (!fn[i][6]) setF(i, 6, i % 2 === 0);
    }
    /* alignment */
    var pos = ALIGN[version];
    for (var a = 0; a < pos.length; a++) {
      for (var b = 0; b < pos.length; b++) {
        var cr = pos[a], cc2 = pos[b];
        if ((cr === 6 && cc2 === 6) || (cr === 6 && cc2 === n - 7) || (cr === n - 7 && cc2 === 6)) continue;
        for (var dr2 = -2; dr2 <= 2; dr2++) {
          for (var dc2 = -2; dc2 <= 2; dc2++) {
            setF(cr + dr2, cc2 + dc2, Math.max(Math.abs(dr2), Math.abs(dc2)) !== 1);
          }
        }
      }
    }
    /* dark module */
    setF(4 * version + 9, 8, true);
    /* reserve format areas */
    for (var x = 0; x <= 8; x++) {
      if (!fn[8][x]) setF(8, x, false);
      if (!fn[x][8]) setF(x, 8, false);
    }
    for (var y = 0; y < 8; y++) {
      if (!fn[8][n - 1 - y]) setF(8, n - 1 - y, false);
      if (!fn[n - 1 - y][8]) setF(n - 1 - y, 8, false);
    }
    /* format bits (two copies) */
    var fb = formatBits(mask);
    function bit(v, i) { return (v >>> i) & 1; }
    for (var f = 0; f <= 5; f++) setF(f, 8, bit(fb, f));
    setF(7, 8, bit(fb, 6));
    setF(8, 8, bit(fb, 7));
    setF(8, 7, bit(fb, 8));
    for (var g = 9; g <= 14; g++) setF(8, 14 - g, bit(fb, g));
    for (var h = 0; h <= 7; h++) setF(8, n - 1 - h, bit(fb, h));
    for (var q = 8; q <= 14; q++) setF(n - 15 + q, 8, bit(fb, q));
    /* version bits (v >= 7) */
    if (version >= 7) {
      var vb = versionBits(version);
      for (var vi = 0; vi < 18; vi++) {
        var vb2 = bit(vb, vi);
        var aa = n - 11 + vi % 3, bb = Math.floor(vi / 3);
        setF(bb, aa, vb2);
        setF(aa, bb, vb2);
      }
    }
    /* data bits with mask */
    var maskFns = [
      function (r, c) { return (r + c) % 2 === 0; },
      function (r) { return r % 2 === 0; },
      function (r, c) { return c % 3 === 0; },
      function (r, c) { return (r + c) % 3 === 0; },
      function (r, c) { return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; },
      function (r, c) { return (r * c) % 2 + (r * c) % 3 === 0; },
      function (r, c) { return ((r * c) % 2 + (r * c) % 3) % 2 === 0; },
      function (r, c) { return ((r + c) % 2 + (r * c) % 3) % 2 === 0; }
    ];
    var mf = maskFns[mask];
    var bitIndex = 0;
    var totalBits = codewords.length * 8;
    var dir = -1, row = n - 1;
    for (var col = n - 1; col > 0; col -= 2) {
      if (col === 6) col = 5;
      for (; ; ) {
        for (var dx = 0; dx < 2; dx++) {
          var cc3 = col - dx;
          if (!fn[row][cc3]) {
            var darkBit = false;
            if (bitIndex < totalBits) {
              darkBit = ((codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) === 1;
              bitIndex++;
            }
            if (mf(row, cc3)) darkBit = !darkBit;
            m[row][cc3] = darkBit ? 1 : 0;
          }
        }
        row += dir;
        if (row < 0 || row >= n) { row -= dir; dir = -dir; break; }
      }
    }
    return m;
  }

  function penalty(m) {
    var n = m.length, score = 0, r, c, run, color;
    for (r = 0; r < n; r++) {
      run = 1; color = m[r][0];
      for (c = 1; c < n; c++) {
        if (m[r][c] === color) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
        else { color = m[r][c]; run = 1; }
      }
    }
    for (c = 0; c < n; c++) {
      run = 1; color = m[0][c];
      for (r = 1; r < n; r++) {
        if (m[r][c] === color) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
        else { color = m[r][c]; run = 1; }
      }
    }
    for (r = 0; r < n - 1; r++) {
      for (c = 0; c < n - 1; c++) {
        var v = m[r][c];
        if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
      }
    }
    function isFinder(p, i) {
      return p[i] === 1 && p[i + 1] === 0 && p[i + 2] === 1 && p[i + 3] === 1 && p[i + 4] === 1 && p[i + 5] === 0 && p[i + 6] === 1;
    }
    function hasFinderLike(p) {
      for (var i = 0; i <= p.length - 7; i++) {
        if (!isFinder(p, i)) continue;
        var before = i >= 4 && p[i - 1] === 0 && p[i - 2] === 0 && p[i - 3] === 0 && p[i - 4] === 0;
        var after = i + 11 <= p.length && p[i + 7] === 0 && p[i + 8] === 0 && p[i + 9] === 0 && p[i + 10] === 0;
        if (before || after) return true;
      }
      return false;
    }
    for (r = 0; r < n; r++) if (hasFinderLike(m[r])) score += 40;
    for (c = 0; c < n; c++) {
      var colArr = [];
      for (r = 0; r < n; r++) colArr.push(m[r][c]);
      if (hasFinderLike(colArr)) score += 40;
    }
    var dark = 0;
    for (r = 0; r < n; r++) for (c = 0; c < n; c++) dark += m[r][c];
    var pct = dark * 100 / (n * n);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
  }

  function encode(text) {
    var bytes = utf8Bytes(String(text));
    if (!bytes.length) throw new Error("Enter text or a link to make a QR code.");
    var version = pickVersion(bytes.length);
    if (!version) throw new Error("Text is too long for this QR generator (maximum 213 bytes).");
    var codewords = buildCodewords(bytes, version);
    var best = null, bestScore = Infinity;
    for (var mask = 0; mask < 8; mask++) {
      var m = makeMatrix(version, codewords, mask);
      var s = penalty(m);
      if (s < bestScore) { bestScore = s; best = m; }
    }
    return { matrix: best, version: version, size: best.length };
  }

  function render(canvas, matrix, opts) {
    opts = opts || {};
    var quiet = 4;
    var total = matrix.length + quiet * 2;
    var px = Math.max(128, opts.pixels || 512);
    var scale = Math.max(2, Math.floor(px / total));
    var side = scale * total;
    canvas.width = side; canvas.height = side;
    var ctx = canvas.getContext("2d");
    var dark = opts.dark || "#05070f";
    var light = opts.light || "#ffffff";
    ctx.fillStyle = light; ctx.fillRect(0, 0, side, side);
    ctx.fillStyle = dark;
    for (var r = 0; r < matrix.length; r++) {
      for (var c = 0; c < matrix.length; c++) {
        if (matrix[r][c]) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
    return canvas;
  }

  global.MoQr = {
    encode: encode,
    render: render,
    toCanvas: function (text, opts) {
      opts = opts || {};
      var c = document.createElement("canvas");
      render(c, encode(text).matrix, opts);
      return c;
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
