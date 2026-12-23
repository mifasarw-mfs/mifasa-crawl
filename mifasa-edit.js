/* Photo editing in the chat: attach a photo, type what you want. Runs on the phone; the photo is not uploaded. */
(function () {
  "use strict";
  var fileIn = document.getElementById("fileIn"), form = document.getElementById("chatForm"), box = document.getElementById("messages");
  if (!fileIn || !form || !box) return;
  var field = form.querySelector("textarea,input[type=text],input:not([type])"), photo = null;
  fileIn.addEventListener("change", function () { var f = fileIn.files && fileIn.files[0]; photo = f && /^image\//.test(f.type) ? f : null; }, true);
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("#prevX")) photo = null; }, true);

  var FX = [
    [/phantom|fantome|fantôme|ghost|umuzimu/i, "grayscale(1) brightness(1.35) contrast(.9) blur(1px)", "ghost"],
    [/black.?and.?white|noir et blanc|umukara n.?umweru|b&w/i, "grayscale(1)"],
    [/sepia|vintage|ya kera/i, "sepia(1)"],
    [/brighten|brighter|urumuri|éclaircir/i, "brightness(1.3)"],
    [/darken|darker|umwijima|assombrir/i, "brightness(.7)"],
    [/contrast|amabara akaze|vivid/i, "contrast(1.3) saturate(1.4)"],
    [/blur|flou/i, "blur(6px)"]
  ];
  function parse(q) {
    if (/\?|iki|what|who|nde|sobanura|describe/i.test(q)) return null;          // a question goes to the AI
    var job = { filters: [], text: "", turn: /rotate|zunguza|hindukiza|pivoter/i.test(q), square: /square|kare|carr[ée]/i.test(q), ghost: false };
    var t = /(?:andika|write|add text|écris|andika ngo)\s*:?\s+([\s\S]+)$/i.exec(q);
    if (t) job.text = t[1].replace(/^["“]|["”]$/g, "").slice(0, 80);
    FX.forEach(function (f) { if (f[0].test(t ? q.slice(0, t.index) : q)) { job.filters.push(f[1]); if (f[2]) job.ghost = true; } });
    return job.filters.length || job.text || job.turn || job.square ? job : null;
  }
  function add(cls, text) { var d = document.createElement("div"); d.className = "msg " + cls; d.textContent = text || ""; box.appendChild(d); box.scrollTop = box.scrollHeight; return d; }
  function edit(file, job, q) {
    add("user", "🖼️ " + q);
    var out = add("bot", "…"), url = URL.createObjectURL(file), im = new Image();
    im.onerror = function () { out.textContent = "Ifoto ntiyafunguka. / Could not open the photo."; };
    im.onload = function () {
      var k = Math.min(1, 1600 / Math.max(im.width, im.height)), w = Math.round(im.width * k), h = Math.round(im.height * k);
      var side = Math.min(w, h), cw = job.square ? side : w, ch = job.square ? side : h;
      var c = document.createElement("canvas"), g = c.getContext("2d");
      c.width = job.turn ? ch : cw; c.height = job.turn ? cw : ch;
      var canFilter = "filter" in g;
      if (job.filters.length && !canFilter) { out.textContent = "This browser cannot apply photo effects."; URL.revokeObjectURL(url); return; }
      g.translate(c.width / 2, c.height / 2); if (job.turn) g.rotate(Math.PI / 2);
      if (canFilter) g.filter = job.filters.join(" ") || "none";
      g.drawImage(im, -w / 2, -h / 2, w, h);
      if (job.ghost) { g.globalAlpha = .35; g.drawImage(im, -w / 2 + w * .05, -h / 2, w, h); g.globalAlpha = 1; }
      g.setTransform(1, 0, 0, 1, 0, 0); if (canFilter) g.filter = "none";
      if (job.text) {
        var s = Math.round(c.width / 14); g.font = "bold " + s + "px sans-serif"; g.textAlign = "center";
        g.lineWidth = s / 8; g.strokeStyle = "#000"; g.fillStyle = "#fff";
        g.strokeText(job.text, c.width / 2, c.height - s, c.width * .92); g.fillText(job.text, c.width / 2, c.height - s, c.width * .92);
      }
      var data = c.toDataURL("image/jpeg", .92), img = document.createElement("img"), a = document.createElement("a");
      img.src = data; img.alt = q; img.style.maxWidth = "100%"; a.href = data; a.download = "mifasa-photo.jpg"; a.textContent = "⬇ Download";
      out.textContent = ""; out.append(img, document.createElement("br"), a); URL.revokeObjectURL(url);
    };
    im.src = url;
  }
  function handle(e) {
    var q = field.value.trim(), job = photo && q && parse(q);
    if (!job) { if (photo) setTimeout(function () { photo = null; }, 0); return; }   // sent to the AI as usual
    e.preventDefault(); e.stopImmediatePropagation();
    var file = photo; photo = null; field.value = "";
    var x = document.getElementById("prevX"); if (x) x.click();
    edit(file, job, q);
  }
  window.addEventListener("submit", function (e) { if (e.target === form) handle(e); }, true);
  window.addEventListener("keydown", function (e) { if (e.target === field && e.key === "Enter" && !e.shiftKey && !e.isComposing) handle(e); }, true);
})();
