/* MIFASA agent, always on: the AI model understands normal sentences and picks tools.
   Local text engine is used only for private messages or when the API fails. "agent off" / "agent" switch it. */
(function () {
  "use strict";
  var STORE = "mifasa_agent_memory", on = true, history = [];
  try { var saved = JSON.parse(localStorage.getItem(STORE)); if (Array.isArray(saved)) history = saved.slice(-6); } catch (e) {}
  function remember() { try { history = history.slice(-6); localStorage.setItem(STORE, JSON.stringify(history)); } catch (e) {} }
  function forget() { history = []; try { localStorage.removeItem(STORE); } catch (e) {} }
  if (window.document && document.addEventListener) document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("#clear, #newChat")) forget(); }, true);

  /* Stop button while the model is answering. */
  function stopButton(ctl) {
    if (!window.document || !document.body) return { remove: function () {} };
    var b = document.createElement("button"); b.type = "button"; b.textContent = "⏹ Stop";
    b.style.cssText = "position:fixed;right:12px;bottom:calc(90px + env(safe-area-inset-bottom,0px));z-index:99;padding:10px 16px;border-radius:20px;border:0;background:#c1121f;color:#fff";
    b.onclick = function () { ctl.abort(); };
    document.body.appendChild(b); return b;
  }
  var ALLOW = /^(bara |ni saa ngahe$|shaka amakuru |ibuka |urutonde$|kora (ifoto|pdf|word|txt|table|videwo|pptx):|shushanya:)/i;
  var PRIVATE = /kwiyahura|kwiyica|suicid|want to die|kill myself|kujiua|me tuer|password|ijambo ry.ibanga|mot de passe|nywila|(\d[\s-]?){7,}|@\w+\./i;
  var RULES = "[MIFASA-AGENT] You are MIFASA Agent. Answer in the user's language. If something needed is missing, ask ONE short question. " +
    "Reply ONLY with JSON: {\"say\":\"text for the user\",\"run\":[up to 3 commands]}. Commands: \"bara 2+2\", \"ni saa ngahe\", \"shushanya: PICTURE IN ENGLISH\" (AI draws it), , \"shaka amakuru WORDS\", " +
    "\"ibuka TASK\", \"urutonde\", \"kora pdf: TEXT\", \"kora word: TEXT\", \"kora table: a,b | c,d\", \"kora videwo: SENTENCES\", \"kora pptx: TITLE | point | point\". " +
    "You write the file text yourself. Never claim you did something with no command. User: ";
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function text(s) { return { html: "🤖 " + esc(s).replace(/\n/g, "<br>") }; }

  async function picture(prompt) {
    try {
      var res = await fetch(window.MIFASA_LLM_URL, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: prompt.slice(0, 600), lang: "en", mode: "image" }) });
      var d = res.ok ? await res.json() : {};
      if (d.image && window.MifasaStudio && window.MifasaStudio.brand) d.image = await window.MifasaStudio.brand(d.image);
      if (/^data:image\/[\w+]+;base64,[A-Za-z0-9+\/=]+$/.test(d.image || "")) return '<img src="' + d.image + '" alt="" style="max-width:100%"><br><a href="' + d.image + '" download="mifasa-ai.jpg">⬇ Download</a>';
    } catch (e) {}
    var card = window.MifasaStudio && window.MifasaStudio.answer("kora ifoto: " + prompt);
    return "AI image not available; text card instead.<br>" + (card ? card.html : "");
  }

  /* Used only when the API fails: simple detection of "make me a file about X". */
  function offline(s) {
    var m = /\b(pptx|powerpoint|pdf|word|ifoto|photo|image|videwo|video)\b\s*(?:ya|ivuga|kuri|about|of|:|sur|ya kuhusu)?\s*([\s\S]*)/i.exec(s);
    if (!m || !m[2].trim() || !/(kora|nkorera|ndashaka|mpa|make|create|give|cr[ée]e|fais|tengeneza|nitengenezee)/i.test(s)) return null;
    return window.MifasaStudio && window.MifasaStudio.answer("kora " + m[1] + ": " + m[2].trim());
  }

  /* Models sometimes send broken JSON (code fences, doubled quotes, cut off). Never show it to the user. */
  function parse(raw) {
    var t = raw.replace(/```(json)?/gi, "").replace(/""(?=[^\s,:}\]])|(?<=[^\s:\[{,])""/g, '"').trim();
    try { var j = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); if (j && typeof j === "object") return j; } catch (e) {}
    if (!/"+(say|run)"+\s*:/.test(t)) return { say: raw };
    var say = /"+say"+\s*:\s*"+([\s\S]*?)"+\s*(?:,\s*"+run|\}|$)/.exec(t), run = /"+run"+\s*:\s*\[([\s\S]*)/.exec(t);
    return { say: say ? say[1] : "", run: run ? (run[1].match(/"[^"\n]{4,}"/g) || []).map(function (c) { return c.slice(1, -1); }) : [] };
  }

  async function turn(q) {
    var ctl = new AbortController(), stop = stopButton(ctl), res;
    try {
    res = await fetch(window.MIFASA_LLM_URL, { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: RULES + q.slice(0, Math.max(300, 6000 - RULES.length)), lang: window.currentLang === "en" ? "en" : "rw", history: history.slice(-6) }) });
    if (!res.ok) throw new Error("http " + res.status);
    var raw = String((await res.json()).text || ""), plan;
    } catch (e) { if (e.name === "AbortError") return text("Stopped. / Byahagaze."); throw e; } finally { stop.remove(); }
    plan = parse(raw);
    if (!raw) throw new Error("empty");
    var say = String(plan.say || ""), done = [];
    var cmds = (Array.isArray(plan.run) ? plan.run : []).slice(0, 3);
    for (var i = 0; i < cmds.length; i++) {
      var cmd = String(cmds[i]).trim();
      if (!ALLOW.test(cmd)) continue;
      var vid = /^kora videwo\s*:\s*([\s\S]+)$/i.exec(cmd);
      if (vid && window.MifasaVideo) { setTimeout(window.MifasaVideo.make, 300, vid[1].trim()); continue; }
      var pic = /^(?:shushanya|kora ifoto)\s*:\s*([\s\S]+)$/i.exec(cmd);
      if (pic) { done.push(await picture(pic[1].trim())); continue; }
      var r = (window.MifasaStudio && window.MifasaStudio.answer(cmd)) || (window.MifasaAgent && window.MifasaAgent.tool(cmd));
      if (r) done.push(r.html);
    }
    history.push({ role: "user", text: q.slice(0, 700) }, { role: "model", text: (say + " " + JSON.stringify(plan.run || [])).slice(0, 700) });
    remember();
    return { html: [text(say || "OK").html].concat(done).join("<hr>") };
  }

  function install() {
    var AI = window.MifasaAI; if (!AI) return;
    var old = (AI.askAsync || AI.ask).bind(AI);
    AI.askAsync = async function (q, n) {
      var s = String(q).trim(), m = /^agent\s*(?::\s*([\s\S]*))?$/i.exec(s);
      if (/^agent (off|stop)$/i.test(s)) { on = false; forget(); return text("Agent off."); }
      if (m) { on = true; s = (m[1] || "").trim(); if (!s) return text("Agent on. Nkore iki? / What should I do? (agent off = stop)"); }
      if (!on || PRIVATE.test(s)) return old(s, n);        // private or crisis messages never go to the model
      if (!window.MIFASA_LLM_URL) return offline(s) || old(s, n);
      try { return await turn(s); } catch (e) { return offline(s) || old(s, n); }
    };
  }
  install();
})();
