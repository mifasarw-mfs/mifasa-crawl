/* MIFASA AUTO-LEARN: grows MIFASA AI's knowledge by itself from Wikipedia (CC BY-SA), a little every hour.
   How: takes "seed" topics (titles of crawl-knowledge.json + learn-seeds.json + topics it already learned, 2 levels deep),
        reads the articles those seeds link to, keeps the ones it does not know yet (intro text, Kinyarwanda too when it exists).
   Output: crawl-learned.json (same format as crawl-knowledge.json; the site loads it from the HUB) + learn-state.json (cursor).
   Limits: CFG below (per run, total file size). Oldest learned topics are replaced first when the file is full.
   Run: node crawl-learn.js        */
const fs = require("fs"), crypto = require("crypto");
const CFG = { seedsPerRun: 6, newPerRun: 25, maxItems: 1500, maxDepth: 2, chars: 480, timeout: 20000, out: "crawl-learned.json", state: "learn-state.json" };
const UA = "MIFASA-learn/1.0 (https://mifasarw.neocities.org; educational)";
const LICENSE = " · Wikipedia (CC BY-SA)";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return d; } };
const idOf = t => "kl_" + crypto.createHash("sha1").update(t.toLowerCase()).digest("hex").slice(0, 8);
const BAD_TITLE = /^(list|lists|index|outline|timeline|glossary|bibliography|history) of |disambiguation|^\d{1,4}( \(.*\))?$|^(category|template|help|portal|wikipedia|file|talk):/i;
const BAD_TEXT = /may refer to:?|can refer to|is a disambiguation|redirects here/i;

async function api(lang, params) {
  const url = `https://${lang}.wikipedia.org/w/api.php?format=json&formatversion=2&origin=*&` + new URLSearchParams(params);
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), CFG.timeout);
  try { const r = await fetch(url, { signal: ac.signal, headers: { "User-Agent": UA, "Api-User-Agent": UA } }); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
const cut = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); if (s.length <= n) return s; return s.slice(0, n).replace(/\s+\S*$/, "") + "…"; };

/* seeds: [{title, depth, cat}] */
function seedPool(knowledge, learned, extra) {
  const pool = [];
  knowledge.forEach(k => k && k.title_en && pool.push({ title: k.title_en, depth: 0, cat: k.category || "knowledge" }));
  (extra || []).forEach(t => t && pool.push({ title: String(t), depth: 0, cat: "knowledge" }));
  learned.forEach(k => k && k.title_en && (k.depth || 1) < CFG.maxDepth && pool.push({ title: k.title_en, depth: k.depth || 1, cat: k.category || "knowledge" }));
  return pool;
}
async function learnFrom(seed, known) {
  const j = await api("en", { action: "query", titles: seed.title, prop: "links", plnamespace: 0, pllimit: 80, redirects: 1 });
  const links = ((j.query && j.query.pages && j.query.pages[0] && j.query.pages[0].links) || []).map(l => l.title)
    .filter(t => !BAD_TITLE.test(t) && !known.has(t.toLowerCase()));
  const pick = links.sort(() => Math.random() - 0.5).slice(0, 12);
  if (!pick.length) return [];
  const ex = await api("en", { action: "query", titles: pick.join("|"), redirects: 1, prop: "extracts|langlinks|info", exintro: 1, explaintext: 1, exlimit: 12, lllang: "rw", lllimit: 30, inprop: "url" });
  const out = [], rwTitles = {};
  for (const p of (ex.query && ex.query.pages) || []) {
    if (!p || p.missing || !p.extract || p.extract.length < 120 || BAD_TEXT.test(p.extract.slice(0, 300))) continue;
    if (known.has(p.title.toLowerCase())) continue;
    const rwl = (p.langlinks || []).find(l => l.lang === "rw");
    if (rwl) rwTitles[p.title] = rwl.title;
    out.push({ p, rw: rwl ? rwl.title : "" });
  }
  let rwText = {};
  const rwList = out.filter(o => o.rw).map(o => o.rw);
  if (rwList.length) {
    try {
      const r = await api("rw", { action: "query", titles: rwList.join("|"), prop: "extracts", exintro: 1, explaintext: 1, exlimit: 12 });
      for (const p of (r.query && r.query.pages) || []) if (p && p.extract && p.extract.length > 60) rwText[p.title] = p.extract;
    } catch (e) { /* English only is fine */ }
  }
  const today = new Date().toISOString().slice(0, 10);
  return out.map(({ p, rw }) => {
    const en = cut(p.extract, CFG.chars) + LICENSE, rt = rw && rwText[rw] ? cut(rwText[rw], CFG.chars) + LICENSE : "";
    const link = p.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, "_"))}`;
    return {
      id: idOf(p.title), title: rt ? rw : p.title, title_en: p.title, title_rw: rw || p.title,
      summary: rt || en, summary_en: en, summary_rw: rt || en,
      link: rw ? `https://rw.wikipedia.org/wiki/${encodeURIComponent(rw.replace(/ /g, "_"))}` : link, link_en: link,
      link_rw: rw ? `https://rw.wikipedia.org/wiki/${encodeURIComponent(rw.replace(/ /g, "_"))}` : link,
      source: "Wikipedia", license: "CC BY-SA", category: seed.cat, lang: rt ? "rw+en" : "en", keywords: [seed.title.toLowerCase()],
      image: "", fetched: today, depth: seed.depth + 1
    };
  });
}
async function main() {
  const knowledge = readJSON("crawl-knowledge.json", []), extra = readJSON("learn-seeds.json", []);
  let learned = readJSON(CFG.out, []); if (!Array.isArray(learned)) learned = [];
  const st = readJSON(CFG.state, { cursor: 0 });
  const known = new Set([...knowledge, ...learned].flatMap(k => [k.title_en, k.title].filter(Boolean).map(t => t.toLowerCase())));
  const pool = seedPool(knowledge, learned, Array.isArray(extra) ? extra : extra.seeds);
  if (!pool.length) { console.log("learn: no seeds"); return; }
  let added = 0, tried = 0;
  for (let n = 0; n < CFG.seedsPerRun && added < CFG.newPerRun; n++) {
    const seed = pool[st.cursor % pool.length]; st.cursor = (st.cursor + 1) % pool.length; tried++;
    try {
      const fresh = await learnFrom(seed, known);
      for (const k of fresh) { if (added >= CFG.newPerRun) break; known.add(k.title_en.toLowerCase()); learned.push(k); added++; }
      await sleep(700);
    } catch (e) { console.log("learn: seed '" + seed.title + "' failed: " + e.message); }
  }
  if (learned.length > CFG.maxItems) learned = learned.slice(learned.length - CFG.maxItems);        // oldest out first
  if (added || !fs.existsSync(CFG.out)) fs.writeFileSync(CFG.out, JSON.stringify(learned) + "\n");
  fs.writeFileSync(CFG.state, JSON.stringify({ cursor: st.cursor, updated: new Date().toISOString(), total: learned.length }) + "\n");
  console.log(`learn: +${added} new topics (${tried} seeds read), ${learned.length} in total`);
}
module.exports = { learnFrom, seedPool, BAD_TITLE };
if (require.main === module) main().catch(e => { console.error(e); process.exit(0); });   // never fails the workflow
