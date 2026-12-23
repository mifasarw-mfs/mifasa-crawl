/* MIFASA Studio: photo (PNG), PDF, Word, TXT, CSV table and video, made in the browser. Load AFTER script.js, BEFORE mifasa-agent.js. */
(function () {
  "use strict";
  var JOBS = [];
  var CMD = /^(?:kora|create|make|cr[ée]e[rz]?|tengeneza)\s+(?:an?\s+|une?\s+)?(ikarita|ifoto|photo|image|picha|pdf|word|document|inyandiko|hati|txt|csv|table|imbonerahamwe|videwo|video|vid[ée]o|pptx|powerpoint)\s*:\s*([\s\S]+)$/i;
  var KIND = { ikarita: "png", ifoto: "png", photo: "png", image: "png", picha: "png", pdf: "pdf", word: "doc", document: "doc", inyandiko: "doc", hati: "doc", txt: "txt", csv: "csv", table: "csv", imbonerahamwe: "csv", videwo: "video", pptx: "pptx", powerpoint: "pptx", video: "video", "vidéo": "video" };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var LOGO = window.Image ? new Image() : null;
  if (LOGO) LOGO.src = "/icon-512.png";
  /* "Title | point | point": first part is the title slide. The library loads only when needed. */
  function pptx(text, btn) {
    function build() {
      var P = new window.PptxGenJS(), parts = text.split(/\||\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      parts.forEach(function (part, i) {
        var s = P.addSlide(); s.background = { color: i ? "FFFFFF" : "10233F" };
        s.addText(part, { x: 0.6, y: 0.8, w: 8.8, h: 4, fontSize: i ? 28 : 40, bold: !i, color: i ? "10233F" : "FFFFFF", align: "center", fit: "shrink" });
        s.addText("MIFASARW", { x: 0.6, y: 5.0, w: 8.8, h: 0.4, fontSize: 12, color: "C9A100", align: "center" });
      });
      P.writeFile({ fileName: "mifasa.pptx" });
    }
    if (window.PptxGenJS) return build();
    var tag = document.createElement("script"); tag.src = "https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js";
    tag.onload = build; tag.onerror = function () { tag.remove(); btn.textContent = "No internet, try again"; };
    document.head.appendChild(tag);
  }
  function canvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function wrap(g, text, max) {
    var lines = [];
    String(text).split("\n").forEach(function (p) {
      var line = "";
      p.split(/\s+/).forEach(function (word) {
        var t = line ? line + " " + word : word;
        if (line && g.measureText(t).width > max) { lines.push(line); line = word; } else line = t;
      });
      lines.push(line);
    });
    return lines;
  }
  function card(g, w, h, text, shift) {
    var p = [["#10233f", "#1f6f8b"], ["#4a0d16", "#c1121f"], ["#0b3d2e", "#2a9d8f"], ["#2b1b4d", "#7b4fc4"]][text.length % 4], bg = g.createLinearGradient ? g.createLinearGradient(0, 0, w, h) : null;
    if (bg) { bg.addColorStop(0, p[0]); bg.addColorStop(1, p[1]); }
    g.fillStyle = bg || p[0]; g.fillRect(0, 0, w, h);
    if (LOGO && LOGO.complete && LOGO.naturalWidth) g.drawImage(LOGO, w - 130, 40, 90, 90);
    g.fillStyle = "#f4c400"; g.fillRect(0, 0, w, 16);
    g.fillStyle = "#fff"; g.textAlign = "center";
    var size = 68, lines;
    do { g.font = "bold " + size + "px sans-serif"; lines = wrap(g, text, w - 100); size -= 4; } while (lines.length * size * 1.4 > h - 220 && size > 20);
    var y = (h - lines.length * size * 1.4) / 2 + size + (shift || 0);
    lines.forEach(function (l, i) { g.fillText(l, w / 2, y + i * size * 1.4, w - 60); });
    g.font = "30px sans-serif"; g.fillStyle = "#f4c400"; g.fillText("MIFASA AI", w / 2, h - 50);
  }
  function save(blob, name) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
  }
  /* A4 pages drawn on canvas, so any language prints correctly. */
  function pdf(text) {
    var m = canvas(1, 1).getContext("2d"); m.font = "30px sans-serif";
    var lines = wrap(m, text, 1040), pages = [], i;
    for (i = 0; i < lines.length; i += 36) {
      var c = canvas(1240, 1754), g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, 1240, 1754); g.fillStyle = "#000"; g.font = "30px sans-serif";
      lines.slice(i, i + 36).forEach(function (l, n) { g.fillText(l, 100, 150 + n * 42, 1040); });
      pages.push(atob(c.toDataURL("image/jpeg", 0.9).split(",")[1]));
    }
    var objs = ["<</Type/Catalog/Pages 2 0 R>>", ""], kids = [];
    pages.forEach(function (jpg) {
      var p = objs.length + 1, draw = "q 595 0 0 842 0 0 cm /I Do Q";
      kids.push(p + " 0 R");
      objs.push("<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I " + (p + 2) + " 0 R>>>>/Contents " + (p + 1) + " 0 R>>",
        "<</Length " + draw.length + ">>stream\n" + draw + "\nendstream",
        "<</Type/XObject/Subtype/Image/Width 1240/Height 1754/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length " + jpg.length + ">>stream\n" + jpg + "\nendstream");
    });
    objs[1] = "<</Type/Pages/Kids[" + kids.join(" ") + "]/Count " + kids.length + ">>";
    var out = "%PDF-1.4\n", at = [];
    objs.forEach(function (o, n) { at.push(out.length); out += (n + 1) + " 0 obj\n" + o + "\nendobj\n"; });
    var x = out.length;
    out += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + at.map(function (a) { return ("000000000" + a).slice(-10) + " 00000 n \n"; }).join("") +
      "trailer\n<</Size " + (objs.length + 1) + "/Root 1 0 R>>\nstartxref\n" + x + "\n%%EOF";
    var b = new Uint8Array(out.length); for (i = 0; i < out.length; i++) b[i] = out.charCodeAt(i) & 255;
    return new Blob([b], { type: "application/pdf" });
  }
  /* One slide per sentence, 3 seconds each, no sound. */
  function video(text, btn) {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { btn.textContent = "Video not supported on this browser"; return; }
    var slides = (text.match(/[^.!?|\n]+[.!?]?/g) || [text]).filter(function (s) { return s.trim(); }).slice(0, 10);
    var c = canvas(720, 1280), g = c.getContext("2d"); card(g, 720, 1280, slides[0].trim());
    var type = ["video/mp4", "video/webm"].filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0];
    var rec = new MediaRecorder(c.captureStream(30), type ? { mimeType: type } : {}), parts = [], start = Date.now(), timer;
    rec.ondataavailable = function (e) { parts.push(e.data); };
    rec.onstop = function () { btn.disabled = false; btn.textContent = "⬇ Video"; save(new Blob(parts, { type: rec.mimeType }), "mifasa." + (/mp4/.test(rec.mimeType) ? "mp4" : "webm")); };
    btn.disabled = true; btn.textContent = "⏺ …"; rec.start();
    timer = setInterval(function () {
      var t = Date.now() - start, i = Math.floor(t / 3000);
      if (i >= slides.length) { clearInterval(timer); rec.stop(); return; }
      card(g, 720, 1280, slides[i].trim(), Math.max(0, 40 - (t % 3000) / 12));
    }, 33);
  }
  function make(job, btn) {
    var k = job.kind, t = job.text;
    if (k === "png") { var c = canvas(1080, 1080); card(c.getContext("2d"), 1080, 1080, t); c.toBlob(function (b) { save(b, "mifasa.png"); }); }
    else if (k === "pdf") save(pdf(t), "mifasa.pdf");
    else if (k === "video") video(t, btn);
    else if (k === "pptx") pptx(t, btn);
    else if (k === "doc") save(new Blob(['\ufeff<html><head><meta charset="utf-8"></head><body><p>' + esc(t).replace(/\n/g, "</p><p>") + "</p></body></html>"], { type: "application/msword" }), "mifasa.doc");
    else if (k === "csv") save(new Blob(["\ufeff" + t.split(/\||\n/).map(function (r) {
      return r.split(",").map(function (v) { v = v.trim(); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(",");
    }).join("\r\n")], { type: "text/csv" }), "mifasa.csv");
    else save(new Blob([t], { type: "text/plain" }), "mifasa.txt");
  }
  function answer(q) {
    var m = CMD.exec(String(q).trim()); if (!m) return null;
    var job = { kind: KIND[m[1].toLowerCase()], text: m[2].slice(0, 5000) }, id = JOBS.push(job) - 1;
    return { html: "📁 <b>" + job.kind.toUpperCase() + '</b><br><button type="button" data-studio="' + id + '">⬇ Download</button>' };
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button[data-studio]"); if (!b) return;
    var job = JOBS[b.getAttribute("data-studio")];
    if (job) make(job, b); else b.textContent = "Expired: ask again";
  });
  function install() {
    var AI = window.MifasaAI; if (!AI) return;
    var old = (AI.askAsync || AI.ask).bind(AI);
    AI.askAsync = async function (q, n) { return answer(q) || old(q, n); };
  }
  /* Stamps "MIFASA AI" on an AI picture (bottom right). Returns the original if anything fails. */
  function brand(src) {
    return new Promise(function (ok) {
      if (!window.Image) return ok(src);
      var im = new Image();
      im.onerror = function () { ok(src); };
      im.onload = function () {
        try {
          var c = canvas(im.naturalWidth, im.naturalHeight), g = c.getContext("2d"), s = Math.max(16, Math.round(c.width * 0.035));
          g.drawImage(im, 0, 0);
          g.font = "bold " + s + "px sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
          var icon = LOGO && LOGO.complete && LOGO.naturalWidth ? s * 1.3 : 0;
          var w = g.measureText("MIFASA AI").width + icon + s * 1.2, h = s * 1.8, x = c.width - w - s * 0.6, y = c.height - h - s * 0.6;
          g.fillStyle = "rgba(0,0,0,0.6)"; g.fillRect(x, y, w, h);
          if (icon) g.drawImage(LOGO, x + s * 0.4, y + (h - s * 1.2) / 2, s * 1.2, s * 1.2);
          g.fillStyle = "#fff"; g.fillText("MIFASA AI", x + s * 0.6 + icon, y + h / 2);
          ok(c.toDataURL("image/jpeg", 0.92));
        } catch (e) { ok(src); }
      };
      im.src = src;
    });
  }
  window.MifasaStudio = { answer: answer, make: make, pdf: pdf, brand: brand };
  install();
})();
