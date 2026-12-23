/* MIFASA AI video: 🎬 button and "/video idea". Shows an MP4, or builds a video from 4 AI pictures in the browser. */
(function () {
  "use strict";
  var send = document.getElementById("send"), box = document.getElementById("messages");
  var form = send && send.closest("form");
  if (!form || !box) return;
  var field = form.querySelector("textarea,input[type=text],input:not([type])"), busy = false;

  function add(cls, text) { var d = document.createElement("div"); d.className = "msg " + cls; d.textContent = text || ""; box.appendChild(d); box.scrollTop = box.scrollHeight; return d; }
  function show(out, blob) {
    var url = URL.createObjectURL(blob), v = document.createElement("video"), a = document.createElement("a");
    v.controls = true; v.autoplay = true; v.loop = true; v.muted = true; v.playsInline = true; v.src = url; v.style.maxWidth = "100%";
    a.href = url; a.download = "mifasa-video." + (/mp4/.test(blob.type) ? "mp4" : "webm"); a.textContent = "⬇ Download Video";
    out.textContent = ""; out.append(v, document.createElement("br"), a);
  }
  function load(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }
  async function storyboard(scenes) {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error("This browser cannot record video.");
    var imgs = await Promise.all(scenes.map(function (s) { return load(s.image); }));
    var c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = 720;
    function frame(n, p) {
      var z = 720 * (1 + 0.12 * p);
      g.drawImage(imgs[n], (720 - z) / 2, (720 - z) / 2, z, z);
      g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(0, 610, 720, 110);
      g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "bold 32px sans-serif"; g.fillText(scenes[n].caption, 360, 660, 680);
      g.font = "18px sans-serif"; g.fillText("MIFASA AI", 360, 700);
    }
    frame(0, 0);
    var type = ["video/mp4", "video/webm"].filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0];
    var rec = new MediaRecorder(c.captureStream(30), type ? { mimeType: type } : {}), parts = [];
    rec.ondataavailable = function (e) { parts.push(e.data); };
    return new Promise(function (ok) {
      rec.onstop = function () { ok(new Blob(parts, { type: rec.mimeType })); };
      rec.start();
      var start = Date.now(), t = setInterval(function () {
        var ms = Date.now() - start, n = Math.floor(ms / 3000);
        if (n >= imgs.length) { clearInterval(t); rec.stop(); } else frame(n, (ms % 3000) / 3000);
      }, 33);
    });
  }
  async function make(prompt) {
    if (busy) return;
    if (!prompt) { field.placeholder = "🎬 Andika videwo ushaka / Describe your video"; field.focus(); return; }
    busy = true; button.disabled = true; field.value = "";
    add("user", "🎬 " + prompt);
    var out = add("bot", "🎬 Ndimo gukora videwo… (fungura iyi paji / keep this page open)");
    try {
      var owner; try { var o = JSON.parse(localStorage.getItem("mifasa_owner_v1") || "null"); if (o && o.exp > Date.now()) owner = o.t; } catch (e) {}
      var r = await fetch(window.MIFASA_LLM_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: prompt, mode: "video", owner: owner }) });
      if (r.status === 429) throw new Error("Umubare w'uyu munsi urangiye. / Daily video limit reached.");
      if (!r.ok) throw new Error("Videwo ntiyakunze. / Video failed.");
      if ((r.headers.get("content-type") || "").indexOf("video/") === 0) show(out, await r.blob());
      else show(out, await storyboard((await r.json()).scenes));
    } catch (e) { out.textContent = e.message; }
    busy = false; button.disabled = false;
  }
  var button = document.createElement("button");
  button.type = "button"; button.textContent = "🎬"; button.title = "Video"; button.setAttribute("aria-label", "Video");
  button.style.cssText = "flex:none;border:0;background:transparent;font-size:22px;padding:6px";
  button.onclick = function () { make(field.value.trim()); };
  send.parentNode.insertBefore(button, send);
  /* "/video x" or a normal request such as "kora video y'inka" (rw, en, fr, sw). */
  function videoPrompt(q) {
    var m = /^\/video\b\s*([\s\S]*)/i.exec(q);
    if (m) return m[1];
    if (/^(uko|gute|how|comment|namna|jinsi)\b|youtube|kohereza|upload|^kora videwo\s*:/i.test(q)) return null;
    return /(?:^|\s)(kora|wankorera|mwankorera|nkorere|unkorere|nkorera|unkorere|mpa|ndashaka|make|create|generate|cr[ée]e[rz]?|fais(?:-moi)?|tengeneza|nitengenezee)\s+(?:[^\s.?!]+\s+){0,2}?(videwo|video|vid[ée]o)(?![a-zà-ÿ])/i.test(q) ? q : null;
  }
  window.addEventListener("keydown", function (e) {   // Enter key
    if (e.target !== field || e.key !== "Enter" || e.shiftKey || e.isComposing) return;
    var p = videoPrompt(field.value.trim());
    if (p !== null) { e.preventDefault(); e.stopImmediatePropagation(); make(p); }
  }, true);
  window.MifasaVideo = { make: make, prompt: videoPrompt };
  window.addEventListener("submit", function (e) {
    if (e.target !== form) return;
    var p = videoPrompt(field.value.trim());
    if (p !== null) { e.preventDefault(); e.stopImmediatePropagation(); make(p); }
  }, true);
})();
