/* MIFASARW: builds photo-hashes.json = a 64-bit "layout code" for the photo of every story (NO photo is kept, only 16 letters per story).
   mifasa-photo-match.js (in the browser) compares a photo sent to MIFASA AI with this list, so the AI can name people FROM THE STORY, not from the face.
   Run: node make-photo-hashes.js     (needs "sharp"; the workflow installs it with the faces packages into .faces-deps/)
   Sources: crawl-news.json + newest news-archive/*.json.  Videos are skipped.  Only NEW stories are downloaded each run (budget FACES_BUDGET_SEC, default 120 s).
   File format: { v:1, updated, items:[ [share_id, hash, title, date, source, summary], ... ], bad:{ share_id: tries } } - newest MAX_ITEMS kept. */
"use strict";
const fs = require("fs"), path = require("path");
const need = m => require(require.resolve(m, { paths: [path.join(__dirname, ".faces-deps"), __dirname] }));
const P = require("./mifasa-photo-match.js");          // the SAME hash code the browser uses
const SITE = "https://mifasarw.neocities.org", OUT = "photo-hashes.json";
const MAX_ITEMS = 2500, MAX_NEW = 300, ARCHIVE_FILES = 40, SAME_HASH_MAX = 6, BUDGET = (+process.env.FACES_BUDGET_SEC || 120) * 1000, PAR = 6;
const text = s => String(s || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const first = (...v) => { for (const x of v) { const t = text(x); if (t) return t; } return ""; };
const clip = (s, n) => s.length > n ? s.slice(0, n - 1) + "…" : s;
const read = f => { try { const j = JSON.parse(fs.readFileSync(f, "utf8")); return Array.isArray(j) ? j : (j.articles || j.items || []); } catch (e) { return []; } };
const t0 = Date.now();

(async () => {
  let sharp; try { sharp = need("sharp"); sharp.cache(false); } catch (e) { console.log("photo-hashes: sharp is not installed, skipped"); return; }
  let all = read("crawl-news.json");
  try { fs.readdirSync("news-archive").filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse().slice(0, ARCHIVE_FILES).forEach(f => { all = all.concat(read("news-archive/" + f)); }); } catch (e) {}
  const seen = new Set(), stories = [];
  for (const a of all) {
    const id = a && a.share_id ? String(a.share_id).trim() : "";
    if (!/^[A-Za-z0-9_.-]{3,120}$/.test(id) || id[0] === "." || seen.has(id) || a.video || a.type === "video") continue;
    seen.add(id);
    let img = String(a.image || a.thumbnail || a.featured_image || a.img || a.picture || "").trim();
    if (img.startsWith("//")) img = "https:" + img;
    if (img && !/^https?:\/\//i.test(img)) img = SITE + "/" + img.replace(/^\/+/, "");
    if (!/^https:\/\//i.test(img)) continue;
    const date = String(a.date || a.publish || a.published || a.created_at || "");
    stories.push({
      id, img, t: new Date(date).getTime() || 0,
      row: [id, "", clip(first(a.title_rw, a.title, a.title_en, a.name), 160), date.slice(0, 10), first(a.source).replace(/ YouTube$/i, ""), clip(first(a.summary_rw, a.summary, a.summary_en, a.desc), 120)]
    });
  }
  stories.sort((x, y) => y.t - x.t);

  let old = {}; try { old = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch (e) {}
  const have = new Map((old.items || []).map(r => [r[0], r])), bad = old.bad || {};
  const byId = new Map(stories.map(s => [s.id, s]));
  for (const [id, r] of have) { const s = byId.get(id); if (s) { r[2] = s.row[2]; r[3] = s.row[3]; r[4] = s.row[4]; r[5] = s.row[5]; } }   // titles can be corrected later
  const todo = stories.filter(s => !have.has(s.id) && !(bad[s.id] >= 3)).slice(0, MAX_NEW);

  async function hashOf(url) {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 12000);
    try {
      const r = await fetch(url, { signal: ac.signal, headers: { "User-Agent": "MIFASA-photohash/1.0 (+" + SITE + ")", Accept: "image/*,*/*;q=0.5" } });
      if (!r.ok) return { fail: r.status >= 500 || r.status === 429 ? "temp" : "perm" };
      const b = Buffer.from(await r.arrayBuffer());
      if (b.length > 8e6) return { fail: "perm" };
      const g = await sharp(b, { failOn: "none", limitInputPixels: 80e6 }).rotate().flatten({ background: "#ffffff" }).resize(P.W, P.H, { fit: "fill" }).greyscale().raw().toBuffer();
      if (g.length !== P.W * P.H) return { fail: "perm" };
      return { h: P.hashGray(g) };
    } catch (e) { return { fail: "temp" }; } finally { clearTimeout(tm); }
  }
  let done = 0, fresh = 0, plain = 0, i = 0;
  async function worker() {
    while (i < todo.length && Date.now() - t0 < BUDGET) {
      const s = todo[i++], r = await hashOf(s.img); done++;
      if (r.fail) { bad[s.id] = r.fail === "perm" ? 3 : (bad[s.id] || 0) + 1; continue; }
      if (!r.h) { bad[s.id] = 3; plain++; continue; }          // too plain to compare (logo, blank)
      s.row[1] = r.h; have.set(s.id, s.row); fresh++; delete bad[s.id];
    }
  }
  await Promise.all(Array.from({ length: PAR }, worker));

  /* the same code on many stories = a logo or placeholder picture, not a real photo: drop it */
  const count = {}; for (const r of have.values()) count[r[1]] = (count[r[1]] || 0) + 1;
  let items = [...have.values()].filter(r => r[1] && count[r[1]] <= SAME_HASH_MAX && byId.has(r[0]));
  items.sort((a, b) => String(b[3]).localeCompare(String(a[3])));
  items = items.slice(0, MAX_ITEMS);
  for (const k of Object.keys(bad)) if (!byId.has(k)) delete bad[k];
  const next = { v: 1, updated: new Date().toISOString(), items, bad };
  const json = JSON.stringify(next);
  let prev = ""; try { prev = fs.readFileSync(OUT, "utf8"); } catch (e) {}
  const strip = s => s.replace(/"updated":"[^"]*",/, "");
  if (strip(prev) !== strip(json)) fs.writeFileSync(OUT, json);                       // no useless commits when nothing changed
  console.log("photo-hashes: " + fresh + " new (" + plain + " too plain, " + (done - fresh - plain) + " failed/retry), " + items.length + " in the list, " + Math.max(0, todo.length - done) + " waiting, " + Math.round((Date.now() - t0) / 1000) + "s");
})().catch(e => { console.error(e); process.exit(1); });
