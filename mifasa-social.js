/* MIFASA: indimi fr/sw kuri buto, ❤️ na 👁 ku nkuru, na Share mu rurimi rwahiswemo. */
(function () {
  "use strict";
  var API = "https://mifasa-llm.mifasarw.workers.dev";
  function get(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  var x = get("mifasa_ui_extra"); if (x !== "fr" && x !== "sw") x = "";
  var T = { // English -> [Français, Kiswahili]
    "Ask AI": ["Demander à l’IA", "Uliza AI"], "Ask MIFASA AI": ["Demander à MIFASA AI", "Uliza MIFASA AI"],
    "Ask MIFASA AI about this story": ["Posez une question à MIFASA AI sur cet article", "Uliza MIFASA AI kuhusu habari hii"],
    "Ask a question or request an analysis…": ["Posez une question ou demandez une analyse…", "Uliza swali au omba uchambuzi…"],
    "Read →": ["Lire →", "Soma →"], "Full story →": ["Article complet →", "Habari kamili →"], "Read Full Story →": ["Lire l’article →", "Soma habari yote →"],
    "Listen": ["Écouter", "Sikiliza"], "Listen to Story": ["Écouter l’article", "Sikiliza habari"], "Share": ["Partager", "Shiriki"],
    "Share this story:": ["Partager cet article :", "Shiriki habari hii:"], "Watch": ["Regarder", "Tazama"], "Copy Link": ["Copier le lien", "Nakili kiungo"],
    "Published:": ["Publié :", "Imechapishwa:"], "Pause": ["Pause", "Simamisha"] };
  Object.assign(T, {"Sign in": ["Se connecter", "Ingia"], "Injira": ["Se connecter", "Ingia"], "Sign out": ["Se déconnecter", "Toka"], "Sohoka": ["Se déconnecter", "Toka"], "Amakuru": ["Actualités", "Habari"], "Post": ["Publications", "Machapisho"], "Iga": ["Apprendre", "Jifunze"], "App": ["Application", "Programu"], "Abo turi bo": ["À propos", "Kuhusu sisi"], "Gukina": ["Jeux", "Michezo"], "Ibikoresho": ["Outils", "Zana"], "Njyewe": ["Moi", "Mimi"], "Ahabanza": ["Accueil", "Mwanzo"], "Amashusho": ["Vidéos", "Video"], "Menyeshwa": ["Notifications", "Arifa"], "Manura app": ["Télécharger l’app", "Pakua programu"], "Dark": ["Sombre", "Giza"], "Umwijima": ["Sombre", "Giza"], "Light": ["Clair", "Mwanga"], "Umucyo": ["Clair", "Mwanga"], "Dark Mode": ["Mode sombre", "Hali ya giza"], "Search Trending:": ["Tendances :", "Zinazovuma:"], "Shyira app": ["Installer l’app", "Sakinisha programu"]});
  var idx = x === "fr" ? 0 : 1;
  function translate(root) {
    if (!x) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      if (n.parentNode.closest && n.parentNode.closest("script,style,textarea,h1,h2,h3,p")) continue;
      var m = /^(\s*(?:[^\p{L}\s]+\s+)?)([\s\S]*?)(\s*✓?\s*)$/u.exec(n.nodeValue);
      if (m && T[m[2]] && T[m[2]][idx] !== m[2]) n.nodeValue = m[1] + T[m[2]][idx] + m[3];
    }
    root.querySelectorAll("input[placeholder],[aria-label]").forEach(function (e) {
      ["placeholder", "aria-label"].forEach(function (a) { var v = e.getAttribute(a); if (v && T[v] && T[v][idx] !== v) e.setAttribute(a, T[v][idx]); });
    });
  }
  function token() { try { return JSON.parse(get("mifasaUser")).token; } catch (e) { return ""; } }
  function call(d) {
    d.token = token();
    return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }).then(function (r) { return r.json(); }).catch(function () { return {}; });
  }
  var stats = {}, asked = {};
  function idOf(card) { var b = card.querySelector("[data-audio-id],[data-share-id]"); return b ? b.getAttribute("data-audio-id") || b.getAttribute("data-share-id") : ""; }
  function paint(btn) {
    var s = stats[btn.dataset.nid] || { likes: 0, views: 0, liked: 0 }, t = (s.liked ? "❤️ " : "🤍 ") + s.likes + "  👁 " + s.views;
    if (btn.textContent !== t) btn.textContent = t;
  }
  function likeButton(id) {
    var b = document.createElement("button"); b.type = "button"; b.dataset.nid = id; b.className = "mf-like"; paint(b);
    b.onclick = function (e) {
      e.preventDefault(); e.stopPropagation();
      if (!token()) { alert("Banza winjire (👤 Injira) kugira ngo ukore like."); return; }
      call({ action: "post_news_like", nid: id }).then(function (j) { if (j.stats) { stats[id] = j.stats; document.querySelectorAll(".mf-like").forEach(paint); } });
    };
    return b;
  }
  function decorate() {
    var want = [];
    document.querySelectorAll(".card").forEach(function (c) {
      var id = idOf(c); if (!id || c.querySelector(".mf-like")) return;
      var row = c.querySelector("[data-audio-id],[data-share-id]").parentNode; row.appendChild(likeButton(id)); if (eye) eye.observe(c);
      if (!asked[id]) { asked[id] = 1; want.push(id); }
    });
    for (var i = 0; i < want.length; i += 25) call({ action: "post_news_stats", ids: want.slice(i, i + 25) }).then(function (j) {
      if (j.all) { Object.assign(stats, j.all); document.querySelectorAll(".mf-like").forEach(paint); }
    });
  }
  /* Paji y'inkuru imwe: barura view, ushyireho like */
  function view(id) { return call({ action: "post_news_view", nid: id }).then(function (j) { if (j.stats) { stats[id] = j.stats; document.querySelectorAll(".mf-like").forEach(paint); } }); }
  /* Ahandi: view ibarwa inkuru imaze isegonda igaragara kuri ecran (kimwe cya kabiri) */
  var seen = {}, timers = new WeakMap();
  var eye = window.IntersectionObserver && new IntersectionObserver(function (list) {
    list.forEach(function (e) {
      clearTimeout(timers.get(e.target));
      if (e.isIntersecting) timers.set(e.target, setTimeout(function () {
        var id = idOf(e.target); eye.unobserve(e.target); if (id && !seen[id]) { seen[id] = 1; view(id); }
      }, 1000));
    });
  }, { threshold: 0.5 });
  /* Paji y'inkuru imwe (Neocities iyita /story, nta .html) */
  var q = new URLSearchParams(location.search), sid = document.querySelector(".story-actions") ? q.get("news") || q.get("id") : "";
  if (sid) {
    seen[sid] = 1;
    document.querySelector(".story-actions").appendChild(likeButton(sid));
    view(sid);
  }
  /* Share mu rurimi rwahiswemo */
  function shareLang() {
    if (!x) return;
    document.querySelectorAll("#storyShare a").forEach(function (a) {
      var h = a.href.replace(/lang%3Den/g, "lang%3D" + x); if (h !== a.href) a.href = h;
    });
    if (window.__shareUrl) window.__shareUrl = window.__shareUrl.replace("lang=en", "lang=" + x);
  }
  var build = window.buildShareText;
  if (x && typeof build === "function") window.buildShareText = function (article) {
    var p = build(article), id = String(article.share_id || article.id || "");
    var el = document.querySelector('[data-share-id="' + CSS.escape(id) + '"]'), h = el && el.closest(".card") && el.closest(".card").querySelector("h3");
    var url = new URL("story.html?news=" + encodeURIComponent(id) + "&lang=" + x, location.origin + "/").href;
    var title = h ? h.textContent.trim() : p.title;
    return { title: title, url: url, text: title + "\n\n" + (x === "fr" ? "À lire sur MIFASARW" : "Soma kwenye MIFASARW") };
  };
  var timer;
  function run() { timer = 0; translate(document.body); decorate(); shareLang(); }
  new MutationObserver(function () { if (!timer) timer = setTimeout(run, 300); }).observe(document.body, { childList: true, subtree: true });
  run();
})();
