/* MIFASA Pro UI: header fit, refresh protection, copy / read / share / text size. rw, en, sw, fr. */
(function () {
  "use strict";
  var KEY = "mifasa_pending", pending = 0;
  var T = {
    rw: ["Urashaka gutangiza MIFASA AI ku kibazo cyawe cyari gitegereje?", "Yego", "Oya", "Koporora", "Umva", "Sangiza", "Ingano y'inyuguti"],
    en: ["MIFASA AI was still answering. Start it again?", "Yes", "No", "Copy", "Read aloud", "Share", "Text size"],
    sw: ["MIFASA AI ilikuwa bado inajibu. Unataka kuanza tena?", "Ndiyo", "Hapana", "Nakili", "Soma kwa sauti", "Shiriki", "Ukubwa wa maandishi"],
    fr: ["MIFASA AI répondait encore. Voulez-vous la relancer ?", "Oui", "Non", "Copier", "Lire à voix haute", "Partager", "Taille du texte"]
  };
  function get(s, k) { try { return window[s].getItem(k); } catch (e) { return null; } }
  function put(s, k, v) { try { v === null ? window[s].removeItem(k) : window[s].setItem(k, v); } catch (e) {} }
  function lang() { var v = get("localStorage", "mifasa_ui_extra") || window.currentLang || get("localStorage", "siteLang"); return T[v] ? v : "rw"; }

  var css = document.createElement("style");
  css.textContent = "html,body{max-width:100%;overflow-x:hidden}" +
    ".top .nav{display:flex;flex-wrap:nowrap;align-items:center;gap:6px;min-width:0}.top .menubtn{flex:none}" +
    ".top .back{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".top .ctl{display:flex;flex:none;gap:6px;margin-left:auto}.top .ctl select{max-width:64px}" +
    "#darkModeToggle{font-size:0!important;min-width:40px;min-height:36px}#darkModeToggle::before{content:'🌙';font-size:18px}body.dark-mode #darkModeToggle::before{content:'☀️'}" +
    ".top .nav>*{min-width:0}.top .ctl button{min-width:38px;padding-left:6px;padding-right:6px}@media(max-width:480px){.top{padding-left:8px;padding-right:8px}.top .nav,.top .ctl{gap:4px}.top .back{flex:0 0 auto}#backTxt{display:none}}" +
    ".msg.bot{background:none!important;box-shadow:none!important;max-width:100%!important;font-size:15px}.msg.user{background:#8882!important;color:inherit!important;border-radius:20px!important;box-shadow:none!important}.msg.user a{color:inherit}" +
    "#messages{overflow-wrap:anywhere}#messages img,#messages video{max-width:100%;height:auto}#messages pre,#messages table{display:block;max-width:100%;overflow-x:auto}" +
    "#mfTools{display:flex;gap:6px;justify-content:center;padding:4px}#mfTools button,#mfAsk button{border:1px solid #8886;background:transparent;color:inherit;border-radius:16px;padding:6px 12px;font:inherit}" +
    "#mfAsk{position:fixed;left:10px;right:10px;bottom:calc(90px + env(safe-area-inset-bottom,0px));z-index:100;background:#1b1e28;color:#fff;border-radius:14px;padding:14px;text-align:center;box-shadow:0 8px 30px #0006}#mfAsk button{margin:8px 6px 0}";
  document.head.appendChild(css);

  var send = document.getElementById("send"), box = document.getElementById("messages");
  var form = send && send.closest("form"), field = form && form.querySelector("textarea,input[type=text],input:not([type])");

  /* Remember the question only while the AI is working (this tab only). */
  var last = "", realFetch = window.fetch;
  if (form) form.addEventListener("submit", function () { last = field ? field.value.trim() : ""; }, true);
  window.fetch = function (url) {
    var p = realFetch.apply(this, arguments);
    if (!window.MIFASA_LLM_URL || String(url) !== String(window.MIFASA_LLM_URL)) return p;
    pending++;
    if (last && !/password|ijambo ry.ibanga|mot de passe|nywila|kwiyahura|suicid|(\d[\s-]?){7,}/i.test(last)) put("sessionStorage", KEY, last);
    function done() { if (--pending <= 0) { pending = 0; put("sessionStorage", KEY, null); } }
    var leaving = false;
    window.addEventListener("pagehide", function () { leaving = true; }, { once: true });
    p.then(function () { if (!leaving) done(); }, function () { if (!leaving) done(); });
    return p;
  };
  window.addEventListener("beforeunload", function (e) { if (pending) { e.preventDefault(); e.returnValue = ""; } });

  var old = get("sessionStorage", KEY);
  put("sessionStorage", KEY, null);
  if (old && field) {
    var t = T[lang()], ask = document.createElement("div");
    ask.id = "mfAsk"; ask.setAttribute("role", "alertdialog");
    ask.appendChild(document.createTextNode(t[0])); ask.appendChild(document.createElement("br"));
    [1, 2].forEach(function (i) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = t[i];
      b.onclick = function () { ask.remove(); if (i === 1) { field.value = old; form.requestSubmit(send); } };
      ask.appendChild(b);
    });
    document.body.appendChild(ask);
  }

  if (!box) return;
  var bar = document.createElement("div"); bar.id = "mfTools";
  function answer() {
    var all = box.querySelectorAll(".msg.bot, .msg:not(.user)");
    return all.length ? all[all.length - 1].innerText.trim() : "";
  }
  var big = +get("localStorage", "mifasa_font") || 0;
  function size() { box.style.fontSize = ["", "1.12em", "1.25em"][big] || ""; }
  [["📋", 3, function () { if (navigator.clipboard) navigator.clipboard.writeText(answer()); }],
   ["🔊", 4, function () {
     if (!window.speechSynthesis) return;
     if (speechSynthesis.speaking) return speechSynthesis.cancel();
     var u = new SpeechSynthesisUtterance(answer()); u.lang = { rw: "rw-RW", en: "en-US", sw: "sw-KE", fr: "fr-FR" }[lang()]; speechSynthesis.speak(u);
   }],
   ["📤", 5, function () { var s = answer(); if (s && navigator.share) navigator.share({ text: s }).catch(function () {}); else if (s) window.open("https://wa.me/?text=" + encodeURIComponent(s.slice(0, 2000)), "_blank", "noopener"); }],
   ["A+", 6, function () { big = (big + 1) % 3; put("localStorage", "mifasa_font", String(big)); size(); }]
  ].forEach(function (x) {
    var b = document.createElement("button"); b.type = "button"; b.textContent = x[0]; b.onclick = x[2];
    b.title = T[lang()][x[1]]; b.setAttribute("aria-label", b.title); bar.appendChild(b);
  });
  box.parentNode.insertBefore(bar, box.nextSibling); size();

  /* 🗣️ voice conversation: read each new answer aloud (mic button already asks by voice). */
  var talk = false, armed = false, wait, v = document.createElement("button");
  v.type = "button"; v.textContent = "🗣️"; v.setAttribute("aria-pressed", "false"); v.setAttribute("aria-label", "Voice mode");
  v.onclick = function () { talk = !talk; v.setAttribute("aria-pressed", String(talk)); v.style.background = talk ? "#c1121f" : "transparent"; if (!talk && window.speechSynthesis) speechSynthesis.cancel(); };
  bar.appendChild(v);
  if (form) form.addEventListener("submit", function () { armed = true; }, true);
  new MutationObserver(function () {
    clearTimeout(wait);
    wait = setTimeout(function read() {
      if (!talk || !armed || !window.speechSynthesis) return;
      if (pending) { wait = setTimeout(read, 1000); return; }
      armed = false; bar.querySelectorAll("button")[1].click();
    }, 1800);
  }).observe(box, { childList: true, subtree: true });

  /* 🔎 search old chats by title or message. */
  var list = document.getElementById("chatList");
  if (!list) return;
  var find = document.createElement("input"); find.type = "search"; find.className = "sbtn";
  find.placeholder = { rw: "🔎 Shakisha", en: "🔎 Search chats", sw: "🔎 Tafuta", fr: "🔎 Rechercher" }[lang()];
  function filter() {
    var q = find.value.trim().toLowerCase(), chats = [];
    try { chats = JSON.parse(get("localStorage", "mifasa_chats_v3")) || []; } catch (e) {}
    Array.prototype.forEach.call(list.children, function (row) {
      var c = chats.filter(function (x) { return String(x.id) === row.getAttribute("data-id"); })[0];
      var all = (row.textContent + " " + (c ? (c.msgs || []).map(function (m) { return m.t; }).join(" ") : "")).toLowerCase();
      row.style.display = !q || all.indexOf(q) > -1 ? "" : "none";
    });
  }
  find.oninput = filter; list.parentNode.insertBefore(find, list);
  new MutationObserver(filter).observe(list, { childList: true });
})();
