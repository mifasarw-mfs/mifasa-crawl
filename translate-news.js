#!/usr/bin/env node
/* ==========================================================
   translate-news.js  (Node 18+, no npm packages, no API key)
   Translates the stories in crawl-news.json ONCE (Kinyarwanda <-> English)
   with the free MyMemory service and writes news-translations.json,
   which the browser (part 300-translator.js) loads for every visitor.

   Run after your crawler:
     node translate-news.js crawl-news.json news-translations.json
   - MYMEMORY_EMAIL (optional, default mifasarw@gmail.com): raises MyMemory's free limit from ~5,000 to ~50,000 characters/day.
     The address is sent to MyMemory inside the request URL; use one you are happy to share.
   - MAX_CHARS (default 1800): characters sent per run; MAX_PER_RUN (default 200): stories per run. Newest stories go first.
   Public news text is sent to MyMemory. Machine output is imperfect; the site labels it as such.
   ========================================================== */
const fs = require("fs");

const IN = process.argv[2] || "crawl-news.json";
const OUT = process.argv[3] || "news-translations.json";
const EMAIL = process.env.MYMEMORY_EMAIL || "mifasarw@gmail.com";   // raises the free MyMemory limit to ~50,000 characters/day
const MAX = Math.max(1, parseInt(process.env.MAX_PER_RUN || "200", 10));
/* characters sent to MyMemory per run (title+summary). Hourly run: 1800 => ~43,000/day, under the 50,000 free limit. First fill: MAX_CHARS=30000 */
const MAX_CHARS = Math.max(200, parseInt(process.env.MAX_CHARS || "1800", 10));
let used = 0;
const GAP_MS = 700;

/* same id rule as script.js (getArticleId + generateSlug), so the browser finds the entry */
const slug = t => String(t).toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-");
const idOf = it => String(it.share_id || it.id || it.slug || slug(it.title_rw || it.title_en || it.title || "") || "");

function collect(obj, out, depth) {
  if (!obj || depth > 14) return out;
  if (Array.isArray(obj)) obj.forEach(x => collect(x, out, depth + 1));
  else if (typeof obj === "object") {
    if (obj.title_rw || obj.title_en || obj.title || obj.name || obj.headline) out.push(obj);
    else Object.keys(obj).forEach(k => collect(obj[k], out, depth + 1));
  }
  return out;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const decode = s => String(s).replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const bytes = s => Buffer.byteLength(s, "utf8");

let quotaOver = false;
async function mt(text, from, to) {
  if (quotaOver || !text) return "";
  used += text.length;
  const url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text) + "&langpair=" + from + "|" + to + (EMAIL ? "&de=" + encodeURIComponent(EMAIL) : "");
  try {
    const res = await fetch(url);
    if (!res.ok) return "";
    const j = await res.json();
    const tt = j && j.responseData && j.responseData.translatedText ? String(j.responseData.translatedText) : "";
    if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID|PLEASE SELECT/i.test(tt) || Number(j.responseStatus) !== 200) {
      if (/WARNING/i.test(tt) || j.quotaFinished) { quotaOver = true; console.log("MyMemory daily quota reached: stopping (done so far is saved)."); }
      return "";
    }
    return decode(tt).replace(/\s+/g, " ").trim();
  } catch (e) { return ""; }
}

/* text longer than 450 bytes is sent sentence by sentence */
async function translate(text, from, to) {
  text = String(text || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (bytes(text) <= 450) { const r = await mt(text, from, to); await sleep(GAP_MS); return r; }
  const parts = text.match(/[^.!?]+[.!?]*\s*/g) || [text], out = [];
  let buf = "";
  const flush = async () => { if (buf.trim()) { const r = await mt(buf.trim(), from, to); await sleep(GAP_MS); if (!r) return false; out.push(r); } buf = ""; return true; };
  for (const p of parts) {
    if (bytes(buf + p) > 450) { if (!(await flush())) return ""; }
    buf += p;
  }
  if (!(await flush())) return "";
  return out.join(" ");
}

function clip(s) {
  s = String(s || "").replace(/\s+/g, " ").trim();
  if (s.length <= 320) return s;
  const cut = s.slice(0, 320), i = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return i > 120 ? cut.slice(0, i + 1) : cut.replace(/\s+\S*$/, "…");
}
const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

(async () => {
  const items = collect(JSON.parse(fs.readFileSync(IN, "utf8")), [], 0);
  const when = it => Date.parse(it.date || it.publish || it.created_at || "") || 0;
  items.sort((a, b) => when(b) - when(a));                                              // newest stories first
  let old = {};
  try { old = JSON.parse(fs.readFileSync(OUT, "utf8")).items || {}; } catch (e) {}

  const out = {};
  let done = 0, skipped = 0;
  for (const it of items) {
    const id = idOf(it); if (!id) continue;
    const lang = String(it.lang || "").toLowerCase();
    if (lang !== "rw" && lang !== "en") { skipped++; continue; }                         // language unknown: never guess
    if (it.title_rw && it.title_en && it.title_rw !== it.title_en) { skipped++; continue; } // already bilingual
    if (old[id]) { out[id] = old[id]; continue; }                                         // translated before
    if (done >= MAX || quotaOver || used >= MAX_CHARS) continue;

    const to = lang === "rw" ? "en" : "rw";
    const title = it.title_rw || it.title_en || it.title || it.name || it.headline;
    let sum = clip(it.summary_rw || it.summary_en || it.summary || it.description || "");
    if (sum && (norm(sum) === norm(title) || norm(sum).startsWith(norm(title)) && norm(sum).length - norm(title).length < 25)) sum = "";   // summary only repeats the title

    const t = await translate(title, lang, to);
    if (!t) continue;
    const s = sum ? await translate(sum, lang, to) : "";
    out[id] = { to, title: t, summary: s, src: lang, t: Date.now(), by: "mymemory" };
    done++;
    console.log(`${lang}->${to}  ${t.slice(0, 70)}`);
  }

  fs.writeFileSync(OUT + ".tmp", JSON.stringify({ generated: new Date().toISOString(), note: "Machine translation (MyMemory). Imperfect.", items: out }));
  fs.renameSync(OUT + ".tmp", OUT);
  console.log(`New: ${done}, kept: ${Object.keys(out).length - done}, skipped (no/both language): ${skipped}. Written ${OUT}`);
})();
