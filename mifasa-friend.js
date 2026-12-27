/* Inshuti: MIFASA AI imenya izina ryawe, kandi refresh iba muri menu. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var get = function (k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
  var set = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
  var en = function () { return get("siteLang") === "en"; };
  function name() {
    var n = get("mf_name");
    if (!n) try { n = (JSON.parse(get("hubUser")) || {}).name || ""; } catch (e) {}
    return n;
  }
  function clean(n) { return String(n || "").replace(/[^\p{L}\p{M} '-]/gu, "").trim().slice(0, 30); }

  var css = document.createElement("style");
  css.textContent = "html,body,#messages{overscroll-behavior-y:contain}.msg{box-sizing:border-box}.msg.user{box-shadow:0 8px 22px -12px #e63946}" +
    "#mfHi{margin:10px auto 0;display:block;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:99px;padding:8px 16px;font:600 13px Poppins,sans-serif;cursor:pointer}";
  document.head.appendChild(css);

  var hi = document.createElement("button"); hi.type = "button"; hi.id = "mfHi";
  var intro = document.querySelector(".intro"); if (intro) intro.appendChild(hi);
  function paint() {
    var n = name(), h = $("hello");
    hi.textContent = n ? (en() ? "✎ Change my name" : "✎ Hindura izina ryanjye") : (en() ? "👋 Tell me your name" : "👋 Mbwira izina ryawe");
    if (!h || !n || /Pro chat/.test(h.textContent)) return;
    var t = en() ? "Hi " + n + ", my friend! How can I help?" : "Muraho " + n + ", nshuti! Nagufasha iki?";
    if (h.textContent !== t) h.textContent = t;
  }
  function ask() {
    var v = prompt(en() ? "Your name (sent to MIFASA AI with your questions; leave empty to forget):" : "Izina ryawe (rizajya ryoherezwa kuri MIFASA AI hamwe n'ibibazo; siga ubusa kugira ngo ryibagirane):", name());
    if (v === null) return;
    var n = clean(v); set("mf_name", n);
    if (!n) { try { localStorage.removeItem("mf_name"); var u = JSON.parse(get("hubUser")); if (u) { u.name = ""; set("hubUser", JSON.stringify(u)); } } catch (e) {} location.reload(); return; }
    paint();
  }
  hi.onclick = ask;
  var h = $("hello"); if (h) new MutationObserver(paint).observe(h, { childList: true });

  /* "Nitwa Aline" cyangwa "my name is Aline" mu kiganiro. */
  var form = $("chatForm"), q = $("question");
  function learn() { var m = /^\s*(?:nitwa|izina ryanjye ni|my name is)\s+([\p{L}\p{M}'-]{2,30}(?:\s+[\p{L}\p{M}'-]{2,30})?)\s*[.!]?\s*$/iu.exec(q.value); if (m) { set("mf_name", clean(m[1])); paint(); } }
  if (form && q) { form.addEventListener("submit", learn, true); q.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) learn(); }, true); }

  /* Ongerera izina ku biganiro bijya kuri MIFASA AI (si ku majwi cyangwa amafoto akorwa). */
  var real = window.fetch;
  window.fetch = function (url, o) {
    try {
      var base = window.MIFASA_LLM_URL, n = name();
      if (n && base && String(url).indexOf(base.replace(/\/$/, "")) === 0 && o && typeof o.body === "string") {
        var b = JSON.parse(o.body);
        if (b.q && !b.mode) {
          b.history = [{ role: "user", text: "Nitwa " + n + ". Mfate nk'inshuti." }, { role: "model", text: "Sawa " + n + "!" }].concat(b.history || []);
          o = Object.assign({}, o, { body: JSON.stringify(b) });
        }
      }
    } catch (e) {}
    return real.call(window, url, o);
  };

  var side = $("side");
  function item(text, act) { var b = document.createElement("button"); b.type = "button"; b.className = "sitem"; b.textContent = text; b.onclick = act; side.insertBefore(b, $("chatList").previousElementSibling); }
  if (side && $("chatList")) {
    item("🔄 Refresh", function () { location.reload(); });
    item("🎬 MIFASA Studio", function () { location.href = "studio.html"; });
    item("🎨 Ifoto mu gishushanyo", function () { location.href = "style.html"; });
    item("👤 Izina ryanjye / My name", ask);
  }
  paint();
})();
