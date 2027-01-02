/* ---------------------------------------------------------- */
/* 300. TRANSLATOR: free, keyless news translation + clean summaries */
/*  1. a summary that only repeats the title is hidden (or replaced by */
/*     the first different sentence of the story body)                  */
/*  2. a story in English/Kinyarwanda gets the OTHER language filled in  */
/*     from (a) news-translations.json made by translate-news.js,        */
/*     (b) the translation memory kept in this browser,                  */
/*     (c) a live free translation (MyMemory) for the stories on screen  */
/*  Translated text goes into title_xx / summary_xx, so the search and   */
/*  MIFASA AI also learn it. A badge always says "machine-translated"    */
/*  and lets the person see the original.                                */
/* Needs (all already in script.js): getTitle getSummary rebuildAllNews paintUI */
/* renderCardHTML detectQueryLang mifasaNorm mifasaTokenOverlap splitSentences  */
/* MifasaIndex scheduleIndexBuild mifasaHotNews mifasaFeedNews readLS writeLS   */
/* Optional: window.MIFASA_MT_EMAIL = "you@example.com" raises the free quota   */
/* from ~5,000 to ~50,000 characters/day per visitor (email goes to MyMemory).  */
/* ---------------------------------------------------------- */
const MFX = { tr: {}, hub: {}, local: {}, fail: new Set(), busy: false, timer: 0, SRC: "mifasa_tr_v1", QK: "mifasa_mt_q", ON: "mifasa_autotr" };
const MFX_SLEEP = ms => new Promise(r => setTimeout(r, ms));

function mfxOn() { try { return localStorage.getItem(MFX.ON) !== "off"; } catch (e) { return true; } }
function mfxEmail() { return (typeof window !== "undefined" && window.MIFASA_MT_EMAIL) || ""; }

/* ---- daily quota guard (never exceeds what MyMemory allows for free) ---- */
function mfxQuotaRead() {
  const day = new Date().toISOString().slice(0, 10);
  let q; try { q = JSON.parse(localStorage.getItem(MFX.QK) || "{}"); } catch (e) { q = {}; }
  return q && q.day === day ? q : { day, n: 0, stop: 0 };
}
function mfxQuotaLeft() { const q = mfxQuotaRead(); return !q.stop && q.n + 120 < (mfxEmail() ? 45000 : 4200); }
function mfxQuotaAdd(n, stop) { const q = mfxQuotaRead(); q.n += n; if (stop) q.stop = 1; try { localStorage.setItem(MFX.QK, JSON.stringify(q)); } catch (e) {} }

/* ---- 1. summary that repeats the title ---- */
function mfxSameAsTitle(s, t) {
  const ns = mifasaNorm(s), nt = mifasaNorm(t);
  if (!ns) return true;
  if (!nt) return false;
  if (ns === nt) return true;
  if (ns.startsWith(nt) && ns.length - nt.length < 25) return true;
  if (nt.startsWith(ns) && nt.length - ns.length < 12) return true;
  return ns.length < 160 && mifasaTokenOverlap(ns, nt) >= 0.9;
}
function mfxBodyLead(a) {
  const src = mfxSrc(a);
  if (src && src !== currentLang) return "";                       // the body is in the story's own language
  const t = getTitle(a);
  return splitSentences(String(a._body || "").slice(0, 1500)).find(x => x.length >= 40 && x.length <= 240 && !mfxSameAsTitle(x, t)) || "";
}
const __mfxGetSummary = getSummary;
getSummary = function (a) {
  if (!a) return "";
  const s = __mfxGetSummary(a);
  if (!s || s === MIFASA_NO_SUMMARY || mfxSameAsTitle(s, getTitle(a))) return mfxBodyLead(a);
  return s;
};

/* ---- language of a story (null = unknown or already bilingual: never guessed) ---- */
function mfxSrc(a) {
  if (a._mfxSrc !== undefined) return a._mfxSrc;
  let s = null;
  if (a.title_rw === a.title_en) {
    const l = String(a.lang || "").toLowerCase();
    if (l === "rw" || l === "en") s = l;
    else {
      const sum = a.summary_rw && a.summary_rw !== MIFASA_NO_SUMMARY ? a.summary_rw : "";
      try { s = detectQueryLang(String(a.title_rw || "") + " " + sum) || null; } catch (e) { s = null; }
    }
  }
  a._mfxSrc = s;
  return s;
}
function mfxSrcSummary(a, src) {
  const s = String((src === "rw" ? a.summary_rw : a.summary_en) || "");
  if (!s || s === MIFASA_NO_SUMMARY || mfxSameAsTitle(s, src === "rw" ? a.title_rw : a.title_en)) return "";
  if (s.length <= 320) return s;
  const cut = s.slice(0, 320), i = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return i > 120 ? cut.slice(0, i + 1) : cut.replace(/\s+\S*$/, "…");
}

/* ---- 2. apply a stored translation to an article ---- */
function mfxRestore(a) {
  if (!a._orig) return false;
  a.title_rw = a.title_en = a._orig.title;
  a.summary_rw = a.summary_en = a._orig.summary;
  delete a._trTo; delete a._trFrom;
  return true;
}
function mfxApplyOne(a, on) {
  const rec = MFX.tr[a.share_id];
  if (!rec || !on) return a._trTo ? mfxRestore(a) : false;
  const src = a._trFrom || mfxSrc(a);
  if (!src || rec.to === src || (a._trTo === rec.to && a._trRec === rec)) return false;
  if (!a._orig) a._orig = { title: src === "rw" ? a.title_rw : a.title_en, summary: src === "rw" ? a.summary_rw : a.summary_en };
  const f = rec.to === "rw" ? "rw" : "en";
  a["title_" + f] = rec.title;
  a["summary_" + f] = rec.summary || "";
  a._trTo = rec.to; a._trFrom = src; a._trRec = rec;
  return true;
}
function mfxApplyAll() {
  const on = mfxOn();
  let changed = 0;
  for (let i = 0; i < allNews.length; i++) {
    const a = allNews[i];
    if (a && !a._core && mfxApplyOne(a, on)) changed++;
  }
  if (changed) MifasaIndex.dirty = true;
  return changed;
}
const __mfxRebuild = rebuildAllNews;
rebuildAllNews = function () { __mfxRebuild(); mfxApplyAll(); };

/* ---- badge + in-place card updates (no repaint, the scroll position stays) ---- */
function mfxBadgeText(a, showingOriginal) {
  const en = currentLang === "en", from = a._trFrom === "rw" ? (en ? "Kinyarwanda" : "Ikinyarwanda") : (en ? "English" : "Icyongereza");
  return showingOriginal ? (en ? "🌐 Show translation" : "🌐 Reba ihinduwe")
    : (en ? `🌐 Machine-translated from ${from} · Show original` : `🌐 Byahinduwe na mashini biva mu ${from} · Reba umwimerere`);
}
const __mfxCard = renderCardHTML;
renderCardHTML = function (a) {
  let h = __mfxCard(a);
  h = h.replace("<article ", `<article data-sid="${escapeHTML(String(a.share_id))}" `);
  if (a._trTo) h = h.replace("</h3>", `</h3><small class="mfx-tr">${escapeHTML(mfxBadgeText(a, false))}</small>`);
  return h;
};
function mfxCardOf(a) { return typeof document === "undefined" ? null : document.querySelector(`#latestNews [data-sid="${(window.CSS && CSS.escape) ? CSS.escape(String(a.share_id)) : String(a.share_id)}"]`); }
function mfxRefreshCard(a) {
  const card = mfxCardOf(a); if (!card) return;
  const h = card.querySelector("h3"), p = card.querySelector("p");
  if (h) h.textContent = getTitle(a);
  if (p) p.textContent = getSummary(a);
  let b = card.querySelector(".mfx-tr");
  if (a._trTo && !b && h) { b = document.createElement("small"); b.className = "mfx-tr"; h.insertAdjacentElement("afterend", b); }
  if (b) { if (a._trTo) b.textContent = mfxBadgeText(a, false); else b.remove(); }
  delete card.dataset.orig;
}
function mfxRefreshAll() {
  if (typeof document === "undefined") return;
  const box = document.getElementById("latestNews"); if (!box) return;
  const byId = new Map(); allNews.forEach(a => byId.set(String(a.share_id), a));
  box.querySelectorAll("[data-sid]").forEach(c => { const a = byId.get(c.getAttribute("data-sid")); if (a) mfxRefreshCard(a); });
}

/* ---- 3. free machine translation (MyMemory: no key, rw <-> en) ---- */
async function mfxMT(text, from, to) {
  text = String(text || "").replace(/\s+/g, " ").trim();
  if (!text || !mfxQuotaLeft()) return "";
  while (new TextEncoder().encode(text).length > 480) text = text.slice(0, -20);       // MyMemory: max 500 bytes per request
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 9000);
  try {
    const url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text) + "&langpair=" + from + "|" + to + (mfxEmail() ? "&de=" + encodeURIComponent(mfxEmail()) : "");
    const res = await fetch(url, { signal: ctl.signal, credentials: "omit" });
    mfxQuotaAdd(text.length, false);
    if (!res.ok) return "";
    const j = await res.json();
    let tt = j && j.responseData && j.responseData.translatedText ? String(j.responseData.translatedText) : "";
    if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID|PLEASE SELECT/i.test(tt) || Number(j.responseStatus) !== 200) { if (/WARNING/i.test(tt) || j.quotaFinished) mfxQuotaAdd(0, true); return ""; }
    try { tt = new DOMParser().parseFromString(tt, "text/html").documentElement.textContent || tt; } catch (e) {}
    tt = tt.replace(/\s+/g, " ").trim();
    return tt && mifasaNorm(tt) !== mifasaNorm(text) ? tt : "";                        // same text back = not translated
  } catch (e) { return ""; } finally { clearTimeout(t); }
}

/* translate the stories that are on screen (hero first, then the first cards), one by one, never over the quota */
async function mfxLivePass() {
  if (MIFASA_API_ONLY || MFX.busy || !mfxOn() || !mfxQuotaLeft() || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
  MFX.busy = true;
  try {
    const want = currentLang, seen = new Set();
    const pool = [].concat(mifasaHotNews().slice(0, 5), mifasaFeedNews().slice(0, 24));
    let n = 0, done = 0;
    for (const a of pool) {
      if (n >= 16 || !mfxQuotaLeft()) break;
      const id = String(a.share_id); if (seen.has(id)) continue; seen.add(id);
      const src = mfxSrc(a);
      if (!src || src === want || MFX.tr[id] || MFX.fail.has(id)) continue;
      n++;
      const title = await mfxMT(src === "rw" ? a.title_rw : a.title_en, src, want);
      if (!title) { MFX.fail.add(id); continue; }
      const s0 = mfxSrcSummary(a, src);
      const summary = s0 && mfxQuotaLeft() ? await mfxMT(s0, src, want) : "";
      MFX.tr[id] = MFX.local[id] = { to: want, title, summary, t: Date.now(), by: "mymemory" };
      if (mfxApplyOne(a, true)) { MifasaIndex.dirty = true; mfxRefreshCard(a); done++; }
      await MFX_SLEEP(300);
    }
    if (done) {
      const keys = Object.keys(MFX.local).sort((x, y) => MFX.local[y].t - MFX.local[x].t).slice(0, 250), keep = {};
      keys.forEach(k => { keep[k] = MFX.local[k]; });
      MFX.local = keep; writeLS(MFX.SRC, keep);
      scheduleIndexBuild();
    }
  } catch (e) { /* translation is optional */ }
  finally { MFX.busy = false; }
}

/* shared translations made once by translate-news.js (news-translations.json, next to crawl-news.json) */
async function mfxLoadHub() {
  try {
    const r = await fetch("news-translations.json", { cache: "no-cache" });
    if (!r.ok) return;
    const j = await r.json();
    if (!j || typeof j.items !== "object") return;
    MFX.hub = j.items;
    MFX.tr = Object.assign({}, MFX.local, MFX.hub);
    if (mfxApplyAll()) { scheduleIndexBuild(); mfxRefreshAll(); }
  } catch (e) { /* the file may not exist yet */ }
}

/* run after every repaint (debounced) */
const __mfxPaint = paintUI;
paintUI = function (force) {
  __mfxPaint(force);
  if (MIFASA_API_ONLY) return;
  clearTimeout(MFX.timer);
  MFX.timer = setTimeout(() => { mfxApplyAll(); mfxLivePass(); }, 1200);
};

/* settings popup toggle + "show original" + small styles */
function mfxToggleLabel() { return "🌐 Guhindura byikora | Auto-translate: " + (mfxOn() ? "ON" : "OFF"); }
if (typeof document !== "undefined" && !MIFASA_API_ONLY) {
  MFX.local = readLS(MFX.SRC, {}); MFX.tr = Object.assign({}, MFX.local);
  const go = () => {
    const st = document.createElement("style");
    st.textContent = ".card p:empty{display:none}.mfx-tr{display:block;font-size:11px;opacity:.75;cursor:pointer;margin:-4px 0 6px}.mfx-tr:hover{opacity:1;text-decoration:underline}";
    document.head.appendChild(st);
    const grid = document.querySelector("#stg .stg-grid");
    if (grid && !document.getElementById("stgTr")) {
      const b = document.createElement("button"); b.type = "button"; b.id = "stgTr"; b.textContent = mfxToggleLabel();
      b.addEventListener("click", () => {
        try { localStorage.setItem(MFX.ON, mfxOn() ? "off" : "on"); } catch (e) {}
        b.textContent = mfxToggleLabel();
        mfxApplyAll(); mfxRefreshAll(); scheduleIndexBuild(); if (mfxOn()) mfxLivePass();
      });
      grid.appendChild(b);
    }
    setTimeout(mfxLoadHub, 2500);
    setInterval(() => { if (!document.hidden) mfxLoadHub(); }, 30 * 60 * 1000);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest(".mfx-tr"); if (!b) return;
    const card = b.closest("[data-sid]"); if (!card) return;
    const a = allNews.find(x => String(x.share_id) === card.getAttribute("data-sid"));
    if (!a || !a._orig) return;
    const showOrig = card.dataset.orig !== "1", h = card.querySelector("h3"), p = card.querySelector("p");
    card.dataset.orig = showOrig ? "1" : "";
    if (h) h.textContent = showOrig ? a._orig.title : getTitle(a);
    if (p) p.textContent = showOrig ? (a._orig.summary === MIFASA_NO_SUMMARY ? "" : a._orig.summary) : getSummary(a);
    b.textContent = mfxBadgeText(a, showOrig);
  });
}

MifasaAI.translate = (text, from, to) => mfxMT(text, from === "rw" ? "rw" : "en", to === "rw" ? "rw" : "en");
MifasaAI.translationStats = () => ({ stored: Object.keys(MFX.tr).length, local: Object.keys(MFX.local).length, hub: Object.keys(MFX.hub).length, quota: mfxQuotaRead(), limit: mfxEmail() ? 45000 : 4200, on: mfxOn() });
