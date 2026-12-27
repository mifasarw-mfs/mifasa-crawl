/* Owner mode: /owner kwinjira, /owner off gusohoka. Ijambo ry'ibanga ntiribikwa; token ni yo ibikwa. */
(function () {
  "use strict";
  var KEY = "mifasa_owner_v1", history = [];
  var $ = function (id) { return document.getElementById(id); };
  var url = function () { return window.MIFASA_LLM_URL; };
  function token() {
    try { var o = JSON.parse(localStorage.getItem(KEY)); if (o && typeof o.t === "string" && o.exp > Date.now()) return o.t; } catch (e) {}
    return "";
  }
  function forget() { try { localStorage.removeItem(KEY); } catch (e) {} }
  window.MifasaOwner = Object.assign(window.MifasaOwner || {}, { token: token });

  function bot(text, md) { if (window.mfChat) { window.mfChat.draw("bot", text, md ? "md" : "text"); window.mfChat.upd(); $("chat").classList.remove("empty"); } else alert(text); }
  function post(body) { return fetch(url(), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); }

  var ERR = {
    bad_secret: "❌ Ijambo ry'ibanga si ryo. Rigomba guhura neza na OWNER_SECRET yo muri Cloudflare.",
    locked: "🔒 Wagerageje inshuro nyinshi. Ongera ugerageze ejo (nyuma ya saa 02:00 i Kigali), cyangwa ukoreshe indi internet.",
    owner_disabled: "⚙️ Owner mode ntiyashyizweho: muri Cloudflare ongeramo secret OWNER_SECRET (nibura inyuguti 8), hanyuma wongere Deploy.",
    forbidden: "⛔ Worker yanze uru rubuga. Reba ALLOWED_ORIGIN muri Cloudflare: igomba kuba https://mifasarw.neocities.org (nta / ku iherezo)."
  };
  async function login(secret) {
    try {
      var r = await post({ action: "owner_login", secret: secret }), d = await r.json().catch(function () { return {}; });
      if (r.ok && d.token) {
        try { localStorage.setItem(KEY, JSON.stringify({ t: d.token, exp: d.exp })); } catch (e) { bot("Iyi browser yanze kubika token."); return; }
        bot("👑 Owner mode irakora. Andika `/help` urebe amabwiriza, cyangwa `/owner off` usohoke.", true);
      } else bot(ERR[d.error] || "Byanze (" + r.status + " " + (d.error || "nta bisobanuro") + "). Reba ko Worker ifite code nshya kandi yakoze Deploy.");
    } catch (e) { bot("Sinashoboye kugera kuri Worker. Reba internet, na " + url()); }
  }
  function dialog() {
    var d = document.createElement("div");
    d.style.cssText = "position:fixed;inset:0;z-index:9999;background:#000a;display:grid;place-items:center;padding:16px";
    d.innerHTML = '<form style="background:var(--card);color:var(--ink);border-radius:18px;padding:18px;width:min(340px,100%)"><b>👑 Owner mode</b>' +
      '<input type="password" autocomplete="current-password" required placeholder="Ijambo ry\'ibanga" style="box-sizing:border-box;width:100%;padding:12px;margin:12px 0;border-radius:10px;border:1px solid var(--line);font-size:16px">' +
      '<button type="submit" class="sbtn pro">Injira</button><button type="button" class="sitem">Funga</button></form>';
    document.body.appendChild(d);
    var f = d.firstChild, i = f.querySelector("input"); i.focus();
    f.querySelector(".sitem").onclick = function () { d.remove(); };
    f.addEventListener("submit", function (e) { e.preventDefault(); var s = i.value; d.remove(); login(s); });
  }

  var busy = false;
  async function ask(q) {
    busy = true; var C = window.mfChat;
    C.push("user", q); C.draw("user", q, "text"); C.upd();
    var wait = C.draw("bot", '<span class="dots"><i></i><i></i><i></i></span>', "html");
    try {
      var lang = $("responseLang") && $("responseLang").value;
      var r = await post({ q: q, owner: token(), history: history.slice(-10), lang: lang === "rw" || lang === "en" ? lang : undefined });
      var d = await r.json().catch(function () { return {}; });
      wait.remove();
      if (r.status === 401) { forget(); bot("Owner mode yarangiye. Andika /owner wongere winjire."); }
      else if (!d.text) bot(r.status === 429 ? "Seriveri irahuze cyangwa umupaka ugezweho. Ongera ugerageze." : "Habaye ikibazo (" + r.status + ").");
      else { history.push({ role: "user", text: q }, { role: "model", text: d.text }); C.push("bot", d.text); C.draw("bot", d.text, "md"); C.upd(); }
    } catch (e) { wait.remove(); bot("Habaye ikibazo cya internet. Ongera ugerageze."); }
    busy = false;
  }

  /* Ubutumwa bwa Owner bujya kuri Worker; amafoto, videos na dosiye bigakomeza uko byari bisanzwe. */
  function handle(e) {
    var input = $("question"), q = input.value.trim(), m = /^\/owner\b\s*(.*)$/i.exec(q);
    if (!m) {
      if (!q || !token() || !window.mfChat || !url()) return;
      if ($("prev") && !$("prev").hidden) return;
      if (/^\/(img|image|ifoto|video|stop|trending)\b|ifoto|ishusho|amashusho|videwo|\b(video|picture|image|photo|logo|poster|draw|shushanya)/i.test(q)) return;
    }
    e.preventDefault(); e.stopImmediatePropagation();
    if (busy) return;
    input.value = ""; input.dispatchEvent(new Event("input"));
    if (!m) return ask(q);
    if (/^off$/i.test(m[1])) { forget(); history = []; bot("Wasohotse muri Owner mode."); } else dialog();
  }
  /* "window capture" ibanziriza izindi code zose za paji. */
  window.addEventListener("submit", function (e) { if (e.target && e.target.id === "chatForm") handle(e); }, true);
  window.addEventListener("keydown", function (e) { if (e.target && e.target.id === "question" && e.key === "Enter" && !e.shiftKey && !e.isComposing) handle(e); }, true);

  var side = $("side"), list = $("chatList");
  if (side && list) {
    var b = document.createElement("button"); b.type = "button"; b.className = "sitem"; b.textContent = "👑 Owner mode";
    b.onclick = function () { document.body.classList.remove("menu-open"); dialog(); };
    side.insertBefore(b, list.previousElementSibling);
    var n = document.createElement("a"); n.className = "sitem"; n.href = "notify.html"; n.textContent = "📣 Ohereza imenyesha (Owner)";
    side.insertBefore(n, list.previousElementSibling);
  }
})();
