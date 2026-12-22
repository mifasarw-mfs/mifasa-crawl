/* MIFASA Agent v1: goal -> steps -> tools -> answer. No API key. Load AFTER script.js. */
(function () {
  "use strict";
  var KEY = "mifasa_agent_tasks";
  function en() { try { return (window.currentLang || localStorage.getItem("siteLang")) === "en"; } catch (e) { return false; } }
  function L(rw, e) { return en() ? e : rw; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function load() { try { var a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a.slice(-100))); return true; } catch (e) { return false; } }
  function res(name, html, ok) { return { name: name, html: html, ok: ok !== false }; }

  function list() {
    var a = load();
    return a.length ? "<ol>" + a.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ol>" : L("Nta kintu kiri ku rutonde.", "Your list is empty.");
  }

  /* Each tool: [pattern, run(match)]. Add new tools here. */
  var TOOLS = [
    [/^(?:ibuka|andika ku rutonde|remind me(?: to)?|add task|todo)\s*:?\s+(.+)$/i, function (m) {
      var a = load(); a.push(m[1]);
      return save(a) ? res("tasks", "✅ " + esc(m[1])) : res("tasks", L("Ntibyabitswe.", "Could not save."), false);
    }],
    [/^(?:urutonde|my tasks|show tasks|list tasks)\??$/i, function () { return res("tasks", list()); }],
    [/^(?:siba|done|delete task)\s+(\d+)$/i, function (m) {
      var a = load(), i = Number(m[1]) - 1;
      if (i < 0 || i >= a.length) return res("tasks", L("Iyo nimero ntayihari.", "No task with that number."), false);
      a.splice(i, 1); save(a); return res("tasks", list());
    }],
    [/^(?:bara|calculate|calc)?\s*([-+*/().\d\s%x×÷]*\d\s*[-+*/%x×÷]\s*[(\d][-+*/().\d\s%x×÷]*)[=?\s]*$/i, function (m) {
      var x = m[1].replace(/[x×]/gi, "*").replace(/÷/g, "/"), v;
      try { if (x.length > 100 || x.indexOf("**") > -1) throw 0; v = Function('"use strict";return (' + x + ")")(); } catch (e) { v = NaN; }
      return isFinite(v) ? res("calculator", esc(m[1].trim()) + " = <b>" + Math.round(v * 1e10) / 1e10 + "</b>") : res("calculator", L("Sinshoboye kubara ibyo.", "I could not calculate that."), false);
    }],
    [/^(?:ni saa ngahe|itariki|what time is it|today'?s date|what is the date)\b.*$/i, function () {
      return res("clock", esc(new Date().toLocaleString("en-GB", { timeZone: "Africa/Kigali", dateStyle: "full", timeStyle: "short" })) + " (Kigali)");
    }],
    [/^(?:shaka amakuru(?: ya| kuri)?|search news(?: about| for)?|find news(?: about| on)?)\s+(.+)$/i, function (m) {
      var words = m[1].toLowerCase().split(/\s+/).filter(function (w) { return w.length > 2; });
      var all = window.MifasaAI && window.MifasaAI.all ? window.MifasaAI.all() : [];
      var hits = all.map(function (a) {
        var text = [a.title, a.title_rw, a.title_en, a.category].join(" ").toLowerCase();
        return { a: a, n: words.filter(function (w) { return text.indexOf(w) > -1; }).length };
      }).filter(function (h) { return h.n; }).sort(function (x, y) { return y.n - x.n; }).slice(0, 5);
      if (!hits.length) return res("news search", L("Nta nkuru nabonye kuri: ", "No stories found for: ") + esc(m[1]), false);
      return res("news search", "<ul>" + hits.map(function (h) {
        var t = (en() ? h.a.title_en : h.a.title_rw) || h.a.title || h.a.title_en || h.a.title_rw;
        return '<li><a href="story.html?news=' + encodeURIComponent(h.a.id) + '">' + esc(t) + "</a></li>";
      }).join("") + "</ul>");
    }]
  ];

  function tool(step) {
    for (var i = 0; i < TOOLS.length; i++) { var m = TOOLS[i][0].exec(step); if (m) return TOOLS[i][1](m); }
    return null;
  }
  /* Split only on clear "then" words, so normal questions stay whole. */
  function plan(q) { return String(q).split(/\s*(?:;|\b(?:hanyuma|maze|and then|then)\b)\s*/i).filter(Boolean).slice(0, 6); }

  function install() {
    var AI = window.MifasaAI;
    if (!AI || !(AI.askAsync || AI.ask)) return false;
    var brain = (AI.askAsync || AI.ask).bind(AI);
    AI.askAsync = async function (q, n) {
      var steps = plan(q);
      if (steps.length === 1 && !matches(steps[0].trim())) return brain(q, n);
      var out = [];
      for (var i = 0; i < steps.length; i++) {
        var s = steps[i].trim(), r;
        try {
          r = tool(s);
          if (!r) {
            var b = await brain(s, n);
            var h = b && b.html ? b.html : b && b.items ? b.items.slice(0, 3).map(function (x) { return esc(x.title_rw || x.title || x.title_en); }).join("<br>") : "";
            r = res("MIFASA brain", h || L("Nta gisubizo nabonye.", "No answer found."), !!h);
          }
        } catch (e) { r = res("error", L("Iyi ntambwe yanze.", "This step failed."), false); }
        out.push(r);
      }
      if (out.length === 1) return { html: out[0].html };
      return { html: out.map(function (r, i) { return "<div><small>" + (r.ok ? "✔" : "✖") + " " + (i + 1) + ". " + esc(steps[i]) + " (" + r.name + ")</small><br>" + r.html + "</div>"; }).join("<hr>") };
    };
    return true;
  }
  function matches(s) { return TOOLS.some(function (t) { return t[0].test(s); }); }
  window.MifasaAgent = { plan: plan, tool: tool, matches: matches, install: install };
  if (!install()) window.addEventListener("load", install);
})();
