/* MIFASARW - "Shakisha n'ifoto" (search by photo) for index.html.   ONE file, no libraries.   Needs mifasa-photo-match.js before/with it.
   Add ONE line to index.html:   <script src="mifasa-photo-search.js?v=1" defer></script>
   WHAT IT DOES: a "📷 Shakisha n'ifoto" button under the search box. The person picks a photo, then:
     1. (instant, on the phone) the SAME photo in other MIFASARW stories is listed;
     2. (MIFASA AI through the Worker) the photo is described, visible text is read, and related search terms are made;
     3. (on the phone) those keywords are searched in crawl-news.json -> stories with the same MEANING, best first. Keyword chips fill the normal search box.
   NAMES: never from the face. Same rules as the AI chat (MifasaPhoto.RULES): a name only from a matching story, visible text, or what the person wrote.
   The photo is shown only on the device and sent only to the same Worker that MIFASA AI already uses. */
(function () {
  "use strict";
  var S = document.currentScript, BASE = (function () { try { return new URL(".", S.src).href; } catch (e) { return "/"; } })();
  var $ = function (id) { return document.getElementById(id); };
  var lang = function () { var l = window.currentLang; try { l = l || localStorage.getItem("siteLang"); } catch (e) {} return l === "en" ? "en" : "rw"; };
  var TX = {
    rw: { attach: "Shakisha n'ifoto (ohereza ifoto)", mic: "Vuga ushakishe", listen: "Umva ijwi… kanda ⏹️", think: "Biri gutekerezwa…", noVoice: "Mikoro ntiboneka kuri iki gikoresho cyangwa ntiyemewe.", nohear: "Sinumvise ijwi neza. Ongera ugerageze.", long: "Ijwi ni rirerire. Rigomba kuba munsi y'iminota 1.", limit: "Imbibi z'ubuntu zageze by'agateganyo. Ongera ugerageze nyuma.", btn: "📷 Shakisha n'ifoto", title: "Ishakisha ry'ifoto", look: "MIFASA AI iri gusuzuma ifoto…", same: "Ifoto imwe mu nkuru", rel: "Inkuru zihuje n'ifoto", none: "Nta nkuru ihuye ibonetse. Gerageza ifoto indi cyangwa wandike ijambo mu mwanya wo gushakisha.", kw: "Gushakisha uko: ", err: "MIFASA AI ntiyashoboye gusuzuma iyi foto ubu; ibisubizo by'ifoto imwe gusa nibyo bigaragara.", bad: "Iyi dosiye si ifoto.", close: "Funga", desc: "Ibyo MIFASA AI ibona", details: "Ibisobanuro birambuye", text: "Inyandiko igaragara", entities: "Shakisha ibyagaragaye mu nyandiko cyangwa mu nkuru", search: "Shakisha kuri Google", note: "Ifoto yawe ntibikwa. Amazina y'abantu atangwa gusa iyo ashingiye ku nyandiko igaragara cyangwa ku nkuru ihuye, si ku maso gusa.", pq: "Suzuma iyi foto kugira ngo dushakishe inkuru zijyanye na yo." },
    en: { attach: "Search by photo (send a picture)", mic: "Speak to search", listen: "Listening… tap ⏹️", think: "Thinking…", noVoice: "No microphone on this device, or it was not allowed.", nohear: "I could not hear anything. Please try again.", long: "Recording is too long. Keep it under 1 minute.", limit: "The free limit has been reached for now. Try again later.", btn: "📷 Search by photo", title: "Photo search", look: "MIFASA AI is looking at the photo…", same: "Same photo in stories", rel: "Stories related to the photo", none: "No matching story found. Try another photo, or type a word in the search box.", kw: "Search for: ", err: "MIFASA AI could not look at this photo right now; only same-photo results are shown.", bad: "This file is not a photo.", close: "Close", desc: "What MIFASA AI sees", details: "More visible details", text: "Visible text", entities: "Search names supported by visible text or matching stories", search: "Search Google", note: "Your photo is not stored. People are named only when supported by visible text or a matching story, never from their face alone.", pq: "Look at this photo so we can search for related stories." }
  };
  var t = function () { return TX[lang()]; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var plain = function (s) { return String(s || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim(); };

  /* ---------- picture -> { mime, data, url } (max 1024 px, JPEG) ---------- */
  function loadImage(file) {
    return new Promise(function (ok, bad) {
      var fr = new FileReader(); fr.onerror = bad;
      fr.onload = function () {
        var im = new Image(); im.onerror = bad;
        im.onload = function () {
          var k = Math.min(1, 1024 / Math.max(im.width, im.height)), c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
          var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
          var u = c.toDataURL("image/jpeg", 0.82); ok({ mime: "image/jpeg", data: u.split(",")[1], url: u });
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  /* ---------- the stories (crawl-news.json), read once ---------- */
  var storiesP = null;
  function stories() {
    if (!storiesP) storiesP = fetch(BASE + "crawl-news.json", { credentials: "omit" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      var arr = Array.isArray(j) ? j : (j.articles || j.items || j.stories || j.news || []), out = [];
      arr.forEach(function (a) {
        if (!a || !a.share_id || a.video || a.type === "video") return;
        var title = plain(a.title_rw || a.title || a.title_en), title2 = plain(a.title_en), sum = plain(a.summary_rw || a.summary || a.summary_en || a.desc);
        var img = String(a.image || a.thumbnail || a.featured_image || a.img || a.picture || "").trim(); if (img.indexOf("//") === 0) img = "https:" + img;
        if (img && !/^https?:\/\//i.test(img)) img = BASE + img.replace(/^\/+/, "");
        var tt = tok(title + " " + title2), ss = tok(sum);
        out.push({ id: String(a.share_id), title: title || title2, date: String(a.date || a.published || a.created_at || "").slice(0, 10), src: plain(a.source).replace(/ YouTube$/i, ""), img: /^https:/i.test(img) ? img : "", tt: tt, ss: ss, tSet: new Set(tt), sSet: new Set(ss) });
      });
      var df = {}; out.forEach(function (s) { var u = new Set(s.tt.concat(s.ss)); u.forEach(function (w) { df[w] = (df[w] || 0) + 1; }); });
      return { list: out, df: df };
    }).catch(function () { storiesP = null; return { list: [], df: {} }; });
    return storiesP;
  }
  var STOP = new Set("the and with from that this are was were for not you your into over under about after before between photo image picture people person men man women woman background foreground there their they them his her has have had who what when where which also more most some such than then very mu na ya ku wa za ni kuri iyi uyu aba abo ibi iyo icyo kandi cyangwa nta ari afite bari bafite hari ifoto amafoto abantu umuntu umugabo umugore inyuma imbere".split(" "));
  function tok(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 3 && !STOP.has(w); });
  }
  /* keywords -> stories, best first (rare words count more; a word in the title counts 3x) */
  function related(db, kws, skip) {
    var N = Math.max(1, db.list.length), ws = [], seen = {};
    kws.forEach(function (k) { tok(k).forEach(function (w) { if (!seen[w]) { seen[w] = 1; ws.push(w); } }); });
    if (!ws.length) return [];
    var res = [];
    db.list.forEach(function (s) {
      if (skip[s.id]) return;
      var sc = 0, hits = 0;
      ws.forEach(function (w) {
        var m = (s.tSet.has(w) ? 3 : 0) + (s.sSet.has(w) ? 1 : 0);
        if (m) { sc += m * Math.log(1 + N / (1 + (db.df[w] || 0))); hits++; }
      });
      if (hits && (hits >= 2 || sc >= 9)) res.push({ s: s, sc: sc * (1 + 0.15 * (hits - 1)), hits: hits });
    });
    res.sort(function (a, b) { return b.sc - a.sc || String(b.s.date).localeCompare(String(a.s.date)); });
    return res.slice(0, 8).map(function (r) { return r.s; });
  }

  /* ---------- the AI (same Worker as MIFASA AI) ---------- */
  function askAI(img) {
    var url = window.MIFASA_LLM_URL, en = lang() === "en";
    if (!url) return Promise.reject(new Error("no worker"));
    var q = (en ? "Analyze this photo for a news-site search. Reply with ONLY one JSON object, no markdown: " : "Suzuma iyi foto kugira ngo dushakishe mu nkuru z'urubuga. Subiza na JSON imwe GUSA, nta markdown: ") +
      '{"description":"' + (en ? "a thorough, organized description in English" : "ibisobanuro birambuye kandi bitondetse mu Kinyarwanda") + '","observations":["all clear, relevant visible details"],"visible_text":["all exact legible words"],"entities":[{"name":"a film, song, website, public person, actor, place, or organization","kind":"film|music|website|public_person|actor|place|organization","evidence":"visible_text|matching_story"}],"keywords_rw":["up to 16 Kinyarwanda terms"],"keywords_en":["up to 16 English terms"]}. ' +
      (en ? "Describe the scene, objects, activities, colors, positions, and other clear details. Copy only legible text. Include named entities only when the name is supported by visible text or a matching MIFASARW story; set evidence accordingly. Classify someone as an actor only if that occupation is also supported by the text or story. Never identify someone or infer their occupation from their face or body alone. Do not invent URLs; links will be generated as web searches." : "Sobanura ahantu, ibintu, ibikorwa, amabara, imyanya n'ibindi bigaragara neza. Andika gusa amagambo asomeka. Shyiramo amazina gusa iyo ashingiye ku nyandiko igaragara cyangwa inkuru ya MIFASARW ihuye; werekane aho wayakuye. Vuga ko umuntu ari umukinnyi wa filimi gusa iyo ibyo na byo bishyigikiwe n'inyandiko cyangwa inkuru. Ntuzigere umenya umuntu cyangwa umurimo akora ukoresheje isura cyangwa umubiri gusa. Ntuhimbe URL; links zizaba ubushakashatsi bwo kuri interineti.");
    var pre = window.MifasaPhoto ? window.MifasaPhoto.augment(q, img, en ? "en" : "rw") : Promise.resolve(q);
    return pre.then(function (q2) {
      var body = { q: q2, lang: en ? "en" : "rw", history: [], image: { mime: img.mime, data: img.data } };
      try { if (window.MifasaOwner && window.MifasaOwner.token()) body.owner = window.MifasaOwner.token(); } catch (e) {}
      var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 60000);
      return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl.signal, body: JSON.stringify(body) })
        .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
        .then(function (d) { return parse(String((d && d.text) || "")); })
        .then(function (x) { clearTimeout(tm); return x; }, function (e) { clearTimeout(tm); throw e; });
    });
  }
  function parse(txt) {
    var j = null, m = /\{[\s\S]*\}/.exec(txt);
    if (m) { try { j = JSON.parse(m[0]); } catch (e) { j = null; } }
    var arr = function (v) { return Array.isArray(v) ? v.map(function (x) { return plain(x); }).filter(Boolean) : []; };
    if (j) return {
      desc: plain(j.description),
      observations: arr(j.observations),
      visibleText: arr(j.visible_text),
      entities: Array.isArray(j.entities) ? j.entities.map(function (x) {
        return x && typeof x === "object" ? { name: plain(x.name), kind: String(x.kind || ""), evidence: String(x.evidence || "") } : null;
      }).filter(function (x) { return x && x.name; }) : [],
      kws: arr(j.keywords_rw).concat(arr(j.keywords_en))
    };
    var p = plain(txt); return { desc: p.slice(0, 300), kws: tok(p).slice(0, 12) };    // the AI did not give JSON: use its words
  }

  /* ---------- screen ---------- */
  var css = ".mfsb{display:flex;align-items:center;gap:6px;max-width:640px;margin:0 auto;padding:5px 8px;border:1px solid var(--line,#ddd);border-radius:99px;background:var(--paper,#fff);box-shadow:0 1px 6px rgba(0,0,0,.06)}" +
    ".mfsb input#searchInput{flex:1 1 auto;min-width:0;width:auto!important;margin:0!important;border:0!important;box-shadow:none!important;background:transparent!important;outline:0;padding:8px 4px!important}" +
    ".mfsb-b{flex:none;width:40px;height:40px;border:0;border-radius:50%;background:var(--paper2,rgba(0,0,0,.06));font-size:18px;cursor:pointer;line-height:1}.mfsb-b.rec{background:#e63946;color:#fff;animation:mfsbp 1s infinite}@keyframes mfsbp{50%{opacity:.55}}" +
    ".mfps-btn{display:inline-flex;align-items:center;gap:6px;margin:8px auto 0;padding:9px 16px;border:1px solid var(--line,#ddd);border-radius:99px;background:var(--paper,#fff);color:var(--ink,#222);font:600 14px Poppins,system-ui,sans-serif;cursor:pointer}" +
    ".mfps-btn:hover{border-color:var(--red,#e63946)}.mfps{max-width:760px;margin:12px auto;padding:14px;border:1px solid var(--line,#ddd);border-radius:16px;background:var(--paper,#fff);color:var(--ink,#222);text-align:left;font:14px/1.5 Poppins,system-ui,sans-serif}" +
    ".mfps-h{display:flex;gap:12px;align-items:flex-start}.mfps-h img{width:84px;height:84px;object-fit:cover;border-radius:12px;flex:none;background:#ddd}.mfps-h b{display:block;margin-bottom:2px}" +
    ".mfps-x{margin-left:auto;border:0;background:none;font-size:20px;line-height:1;cursor:pointer;color:inherit}.mfps h4{margin:14px 0 6px;font-size:14px}.mfps-st{opacity:.75}" +
    ".mfps-k{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.mfps-k button{border:1px solid var(--line,#ddd);background:transparent;color:inherit;border-radius:99px;padding:4px 10px;font:13px Poppins,sans-serif;cursor:pointer}" +
    ".mfps-r{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line,#eee);text-decoration:none;color:inherit}.mfps-r:first-of-type{border-top:0}" +
    ".mfps-r img{width:72px;height:54px;object-fit:cover;border-radius:8px;flex:none;background:#ddd}.mfps-r span{font-weight:600;font-size:14px}.mfps-r small{display:block;opacity:.7;font-weight:400}" +
    ".mfps-list{margin:4px 0 0;padding-left:22px}.mfps-list li{margin:3px 0}.mfps-text{display:flex;flex-wrap:wrap;gap:6px}.mfps-text span{padding:3px 8px;border-radius:8px;background:var(--paper2,rgba(0,0,0,.06))}" +
    ".mfps-links{display:flex;flex-wrap:wrap;gap:8px}.mfps-links a{color:var(--red,#c62828);text-decoration:underline}.mfps-n{margin-top:10px;font-size:12px;opacity:.65}";
  var box, run = 0;
  function row(s) { return '<a class="mfps-r" href="s/' + encodeURIComponent(s.id) + '.html">' + (s.img ? '<img src="' + esc(s.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : "") + "<span>" + esc(s.title) + "<small>" + esc([s.date, s.src].filter(Boolean).join(" · ")) + "</small></span></a>"; }
  function supportedEntities(st) {
    var valid = new Set(["film", "music", "website", "public_person", "actor", "place", "organization"]);
    return (st.entities || []).filter(function (e) {
      if (!valid.has(e.kind)) return false;
      var name = e.name.toLowerCase();
      if (e.evidence === "visible_text") return (st.visibleText || []).some(function (x) { return x.toLowerCase().indexOf(name) !== -1; });
      if (e.evidence === "matching_story") return (st.same || []).some(function (x) { return String(x.title || "").toLowerCase().indexOf(name) !== -1; });
      return false;
    });
  }
  function draw(st) {   // st = { thumb, status, desc, observations, visibleText, entities, kws, same:[story], rel:[story]|null }
    var T = t(), h = '<div class="mfps-h">' + (st.thumb ? '<img src="' + esc(st.thumb) + '" alt="">' : "") + "<div><b>" + esc(T.title) + "</b>" +
      (st.desc ? "<div>" + esc(st.desc) + "</div>" : '<div class="mfps-st">' + esc(st.status || "") + "</div>") + '</div><button class="mfps-x" type="button" aria-label="' + esc(T.close) + '">×</button></div>';
    if (st.observations && st.observations.length) h += "<h4>" + esc(T.details) + '</h4><ul class="mfps-list">' + st.observations.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
    if (st.visibleText && st.visibleText.length) h += "<h4>" + esc(T.text) + '</h4><div class="mfps-text">' + st.visibleText.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div>";
    var entities = supportedEntities(st);
    if (entities.length) h += "<h4>" + esc(T.entities) + '</h4><div class="mfps-links">' + entities.map(function (e) {
      var query = e.name + " " + ({ film: "film", music: "music song", website: "official website", public_person: "biography career", actor: "actor filmography movies acted in", place: "place", organization: "organization" }[e.kind]);
      return '<a href="https://www.google.com/search?q=' + encodeURIComponent(query) + '" target="_blank" rel="noopener noreferrer">' + esc(T.search) + ": " + esc(e.name) + "</a>";
    }).join("") + "</div>";
    if (st.kws && st.kws.length) h += '<div class="mfps-k">' + st.kws.map(function (k) { return '<button type="button" data-k="' + esc(k) + '">' + esc(k) + "</button>"; }).join("") + "</div>";
    if (st.same && st.same.length) h += "<h4>🟰 " + esc(T.same) + "</h4>" + st.same.map(row).join("");
    if (st.rel && st.rel.length) h += "<h4>🔎 " + esc(T.rel) + "</h4>" + st.rel.map(row).join("");
    if (st.rel && !st.rel.length && !(st.same && st.same.length)) h += '<div class="mfps-st" style="margin-top:10px">' + esc(T.none) + "</div>";
    if (st.error) h += '<div class="mfps-st" style="margin-top:10px">' + esc(T.err) + "</div>";
    box.innerHTML = h + '<div class="mfps-n">' + esc(T.note) + "</div>"; box.hidden = false;
  }
  function useWords(w) {   // put words into the normal search box and let script.js search them
    var i = $("searchInput"); if (!i) return;
    i.value = w; i.focus();
    ["input", "keyup"].forEach(function (n) { try { i.dispatchEvent(new Event(n, { bubbles: true })); } catch (e) {} });
  }
  function go(file) {
    var my = ++run, T = t();
    if (!file || !/^image\//i.test(file.type || "") && !/\.(png|jpe?g|gif|webp|bmp|avif)$/i.test(file.name || "")) { alert(T.bad); return; }
    var st = { status: T.look };
    loadImage(file).then(function (img) {
      if (my !== run) return;
      st.thumb = img.url; draw(st); box.scrollIntoView({ block: "nearest", behavior: "smooth" });
      var skip = {};
      var same = (window.MifasaPhoto ? window.MifasaPhoto.find(img) : Promise.resolve([])).then(function (f) {
        st.same = f.map(function (x) { skip[x.it[0]] = 1; return { id: x.it[0], title: x.it[2], date: String(x.it[3] || "").slice(0, 10), src: x.it[4], img: "" }; });
        if (my === run) draw(st);
      });
      var ai = askAI(img).then(function (r) { st.desc = r.desc; st.observations = r.observations; st.visibleText = r.visibleText; st.entities = r.entities; st.kws = r.kws; }, function () { st.error = 1; });
      return Promise.all([same, ai, stories()]).then(function (all) {
        if (my !== run) return;
        var db = all[2];
        st.same = (st.same || []).map(function (s) { var f = db.list.filter(function (x) { return x.id === s.id; })[0]; return f || s; });   // add the picture when we have it
        st.rel = related(db, st.kws || [], skip);
        if (!st.desc) st.desc = st.error ? "" : T.desc;
        draw(st);
      });
    }).catch(function () { if (my === run) { box.hidden = true; alert(T.bad); } });
  }
  /* ---------- 🎤 voice -> words in the search box (same Worker as MIFASA AI: it sends back { heard }) ---------- */
  var rec = null, micBtn = null;
  function fire(inp) { ["input", "keyup"].forEach(function (n) { try { inp.dispatchEvent(new Event(n, { bubbles: true })); } catch (e) {} }); try { inp.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true })); } catch (e) {} }
  function setHeard(inp, w) { inp.value = w; inp.focus(); fire(inp); }
  function browserVoice(inp) {
    var R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) { alert(t().noVoice); return; }
    var r = new R(); r.lang = lang() === "en" ? "en-US" : "rw-RW"; r.interimResults = false;
    r.onresult = function (e) { var w = e.results && e.results[0] && e.results[0][0] && e.results[0][0].transcript; if (w) setHeard(inp, w); };
    r.onend = function () { micBtn.classList.remove("rec"); micBtn.textContent = "🎤"; rec = null; };
    rec = r; micBtn.classList.add("rec"); micBtn.textContent = "⏹️"; try { r.start(); } catch (e) { r.onend(); }
  }
  async function voice(inp) {
    if (rec) { try { rec.stop(); } catch (e) {} return; }
    var url = window.MIFASA_LLM_URL;
    if (!url || !navigator.mediaDevices || !window.MediaRecorder) return browserVoice(inp);
    var st; try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { alert(t().noVoice); return; }
    var chunks = [], r = new MediaRecorder(st); rec = r; micBtn.classList.add("rec"); micBtn.textContent = "⏹️"; inp.placeholder = t().listen;
    r.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    r.onstop = async function () {
      st.getTracks().forEach(function (x) { x.stop(); }); var mime = (r.mimeType || "audio/webm").split(";")[0];
      rec = null; micBtn.classList.remove("rec"); micBtn.textContent = "🎤"; inp.placeholder = inp.dataset.ph || "";
      var blob = new Blob(chunks, { type: mime }); if (blob.size < 1500) return;
      var data = await new Promise(function (ok) { var fr = new FileReader(); fr.onload = function () { ok(String(fr.result).split(",")[1]); }; fr.readAsDataURL(blob); });
      if (data.length > 3900000) { alert(t().long); return; }
      inp.placeholder = t().think;
      try {
        var body = { audio: { mime: mime, data: data }, transcribe_only: true, lang: lang() };
        try { if (window.MifasaOwner && window.MifasaOwner.token()) body.owner = window.MifasaOwner.token(); } catch (e) {}
        var res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        var d = res.ok ? await res.json() : null;
        inp.placeholder = inp.dataset.ph || "";
        if (res.status === 429) { alert(t().limit); return; }
        if (!d || !d.heard) { alert(t().nohear); return; }
        setHeard(inp, String(d.heard).trim());
      } catch (e) { inp.placeholder = inp.dataset.ph || ""; alert(t().nohear); }
    };
    r.start(); setTimeout(function () { if (rec === r && r.state === "recording") r.stop(); }, 60000);
  }

  function init() {
    var inp = $("searchInput"); if (!inp) return false; if ($("mfsb")) return true;
    var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    /* one rounded bar like the MIFASA AI page:  [📎] [ input ] [🎤]   (the SAME input element is moved in, so script.js keeps working) */
    var bar = document.createElement("div"); bar.id = "mfsb"; bar.className = "mfsb";
    var att = document.createElement("button"); att.type = "button"; att.className = "mfsb-b"; att.textContent = "📎"; att.title = t().attach; att.setAttribute("aria-label", t().attach);
    micBtn = document.createElement("button"); micBtn.type = "button"; micBtn.className = "mfsb-b"; micBtn.textContent = "🎤"; micBtn.title = t().mic; micBtn.setAttribute("aria-label", t().mic);
    var f = document.createElement("input"); f.type = "file"; f.accept = "image/*"; f.hidden = true;
    inp.dataset.ph = inp.getAttribute("placeholder") || "";
    inp.parentNode.insertBefore(bar, inp); bar.appendChild(att); bar.appendChild(inp); bar.appendChild(micBtn); bar.appendChild(f);
    box = document.createElement("div"); box.className = "mfps"; box.hidden = true;
    var host = bar.parentNode; host.insertBefore(box, bar.nextSibling);
    att.addEventListener("click", function () { f.value = ""; f.click(); });
    f.addEventListener("change", function () { if (f.files && f.files[0]) go(f.files[0]); });
    micBtn.addEventListener("click", function () { voice(inp); });
    inp.addEventListener("paste", function (e) { var its = (e.clipboardData && e.clipboardData.items) || []; for (var i = 0; i < its.length; i++) if (its[i].type && its[i].type.indexOf("image/") === 0) { e.preventDefault(); go(its[i].getAsFile()); return; } });   /* paste a picture */
    box.addEventListener("click", function (e) {
      var x = e.target.closest && e.target.closest(".mfps-x"); if (x) { run++; box.hidden = true; box.innerHTML = ""; return; }
      var k = e.target.closest && e.target.closest("[data-k]"); if (k) useWords(k.getAttribute("data-k"));
    });
    setInterval(function () { var l = lang(); if (bar.dataset.l !== l) { bar.dataset.l = l; att.title = t().attach; micBtn.title = t().mic; } }, 1000);   // follows the RW/EN switch
    return true;
  }
  if (!init()) { var n = 0, iv = setInterval(function () { if (init() || ++n > 20) clearInterval(iv); }, 500); }
})();
