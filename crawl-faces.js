/* MIFASA FACES (engine v2: reads JPEG, PNG, WebP, AVIF, GIF, TIFF; turns rotated photos upright; decodes ahead for speed) - groups story photos that show the SAME face, and links those stories together.
   WHAT IT DOES        : for each new story photo -> find faces -> 128-number fingerprint -> compare -> remember "story X shows face group Y". The photo is thrown away.
   WHO IS NAMED        : (1) people who enrolled themselves (faces-known.json, their own consent);
                         (2) a face group gets a name ONLY when the stories' own TITLES keep naming the same person (3+ stories, 60%+). Never from the face alone.
   WHAT IT NEVER DOES  : identify a stranger from a face, keep photos, or look at crowds (photos with more than 2 faces are skipped).
   PRIVATE (repo only) : faces-clusters.json (fingerprints), faces-seen.json, faces-known.json.   PUBLIC: crawl-faces.json (story ids + names, NO face data).
   Unnamed groups are forgotten after 30 days.   Fix mistakes in faces-corrections.json:  { "rename": {"c0007":"Jina"}, "forget": ["c0009"], "merge": [["c0003","c0004"]], "forgetPerson": ["p-izina"] }
   Run: node crawl-faces.js      (needs enroll-faces.js / faces-engine.js beside it) */
"use strict";
const E = require("./faces-engine.js");
const OWNER_T = 0.45, GROUP_T = 0.45;           // smaller = stricter. 0.6 is the usual "same person" limit; we stay well below it on purpose.
const MAX_FACES = 2, MAX_NEW = 400, BUDGET_MS = (+process.env.FACES_BUDGET_SEC || 150) * 1000;
const FORGET_UNNAMED_DAYS = 30, SEEN_DAYS = 70, MAX_STORIES_PER_GROUP = 60, MAX_GROUPS = 3000;
const NEWS = process.env.FACES_NEWS || "crawl-news.json";
const t0 = Date.now(), left = () => BUDGET_MS - (Date.now() - t0);
const daysAgo = d => (Date.now() - Date.parse(d)) / 864e5;

/* ---- reading the story list (field names tolerated: share_id|id, image|thumbnail|featured_image|img|picture) ---- */
function stories() {
  const d = E.readJSON(NEWS, []);
  const arr = Array.isArray(d) ? d : (d.items || d.stories || d.news || d.articles || []);
  return arr.map(it => ({
    id: String(it.share_id || it.id || ""),
    title: String(it.title || it.title_rw || it.title_en || ""),
    img: String(it.image || it.thumbnail || it.featured_image || it.img || it.picture || ""),
    date: String(it.date || it.published || it.pubDate || it.fetched || "")
  })).filter(s => s.id && /^https?:\/\//i.test(s.img));
}

/* ---- name candidates from a title: 1-3 capitalised words in a row ("Kagame", "Paul Kagame") ---- */
const STOP = new Set((
  /* places */
  "rwanda kigali afurika africa uganda kenya tanzania burundi congo drc amerika america usa uk uburayi europe aziya asia china shina ubushinwa ubufaransa france ububiligi belgium ubudage germany ubwongereza england britain " +
  "uburusiya russia ukraine ubuhinde india ubuyapani japan ubutaliyani italy espagne spain portugal slovakia slovakiya slovenia czech poland polonye hungary austria switzerland sweden norway finland denmark netherlands greece turkey turukiya " +
  "israel iran iraq syria lebanon yemen saudi arabia qatar dubai egypt misiri nigeria nijeriya ghana senegal mali niger chad sudan sudani ethiopia etiyopiya eritrea somalia somaliya djibouti zambia zambiya zimbabwe malawi mozambique angola namibia " +
  "botswana madagascar cameroon kameruni gabon morocco algeria tunisia libya canada mexico brazil argentina chile colombia venezuela cuba haiti australia pakistan bangladesh afghanistan indonesia malaysia thailand vietnam korea philippines " +
  "nairobi kampala dar salaam bujumbura kinshasa goma bukavu london paris berlin brussels geneva washington moscow beijing tokyo delhi cairo lagos accra addis ababa johannesburg pretoria luanda lusaka harare maputo doha riyadh " +
  "york california texas florida bratislava prague warsaw vienna budapest rome madrid lisbon amsterdam kigali musanze huye rubavu rusizi nyagatare muhanga rwamagana kayonza kirehe karongi nyamasheke nyanza gisagara " +
  "south north east west central new united republic kingdom states union island islands city town province district sector stade stadium airport " +
  /* titles and roles */
  "perezida minisitiri intebe leta guverinoma polisi ingabo igisirikare inteko umuryango ikipe president prime minister government police army military court parliament senate congress council committee commission ministry " +
  "chairman director general governor mayor king queen prince princess pope bishop pastor imam sheikh dr prof mr mrs ms sir umuyobozi umukuru umunyamabanga depite senateri umuvugizi umutoza umukinnyi umuhanzi umukinnyi sports sport " +
  /* organisations and competitions */
  "rayon apr amavubi nato ambassade bank fifa uefa caf olympics premier league champions cup world united fc " +
  /* dates */
  "mutarama gashyantare werurwe mata gicurasi kamena nyakanga kanama nzeri ukwakira ugushyingo ukuboza january february march april may june july august september october november december " +
  "monday tuesday wednesday thursday friday saturday sunday ejo uyu none ubu " +
  /* news words and brands */
  "amakuru news breaking video photos live the this that with from after about his her their update latest nyuma abantu abagabo abagore umwana mifasa youtube tiktok facebook twitter whatsapp instagram google"
).split(/\s+/));
function names(title) {
  const letters = title.replace(/[^\p{L}]/gu, ""), up = title.replace(/[^\p{Lu}]/gu, "");
  if (letters.length > 8 && up.length / letters.length > 0.6) return [];                // SHOUTING titles carry no usable capitals
  const words = title.split(/[\s,;:!?()"“”«»]+/).filter(Boolean).map(w => w.replace(/^['’.-]+|['’.-]+$/g, ""));
  const out = new Set();
  for (let i = 0; i < words.length; i++) {
    for (let n = 1; n <= 3 && i + n <= words.length; n++) {
      const seq = words.slice(i, i + n);
      if (!seq.every(w => /^\p{Lu}[\p{L}'’-]{2,}$/u.test(w) && !STOP.has(w.toLowerCase()))) break;
      if (n === 1 && i === 0) continue;                                                   // first word of a title is always capitalised: not evidence
      out.add(seq.join(" "));
    }
  }
  return [...out];
}

/* ---- image download (8 MB max, 12 s) ---- */
async function getImg(url) {
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 12000);
  try {
    const r = await fetch(url, { signal: ac.signal, headers: { "User-Agent": "MIFASA-faces/1.0 (+https://mifasarw.neocities.org)", Accept: "image/jpeg,image/png,image/webp,image/avif,image/gif,*/*;q=0.5" } });
    if (!r.ok) return { fail: r.status >= 500 || r.status === 429 ? "temp" : "perm" };
    const b = Buffer.from(await r.arrayBuffer());
    return b.length > 8e6 ? { fail: "perm" } : { buf: b };
  } catch (e) { return { fail: "temp" }; } finally { clearTimeout(tm); }
}

(async () => {
  const known = E.readJSON("faces-known.json", { people: [] });
  const st = E.readJSON("faces-clusters.json", { next: 1, clusters: [] });
  const seen = E.readJSON("faces-seen.json", {});                                       // id -> "YYYY-MM-DD:faces" | "YYYY-MM-DD:f1" (1 temporary failure)
  const corr = E.readJSON("faces-corrections.json", {});
  const today = E.today();
  const SEEN_V = 2;                                                                     // v2 engine reads WebP/AVIF/GIF and turns rotated photos upright
  if (seen._v !== SEEN_V) {
    let again = 0;
    for (const k of Object.keys(seen)) if (k !== "_v" && /:x$/.test(String(seen[k]))) { delete seen[k]; again++; }
    seen._v = SEEN_V;
    if (again) console.log("faces: " + again + " photos that could not be read before (WebP etc.) will be tried again");
  }

  /* corrections you wrote by hand */
  if ((corr.forgetPerson || []).length) known.people = known.people.filter(p => !corr.forgetPerson.includes(p.id)), E.writeJSON("faces-known.json", known);
  const forgetP = new Set(corr.forgetPerson || []);
  st.clusters = st.clusters.filter(c => !(corr.forget || []).includes(c.id) && !forgetP.has(c.person));
  for (const [a, b] of corr.merge || []) {
    const A = st.clusters.find(c => c.id === a), B = st.clusters.find(c => c.id === b);
    if (A && B && A !== B) { A.s = [...new Set([...A.s, ...B.s])]; A.n += B.n; A.c = A.c.map((v, i) => +((v * (A.n - B.n) + B.c[i] * B.n) / A.n).toFixed(4)); A.name = A.name || B.name; st.clusters = st.clusters.filter(c => c !== B); }
  }
  for (const [id, nm] of Object.entries(corr.rename || {})) { const c = st.clusters.find(x => x.id === id); if (c) { c.name = nm; c.ns = "manual"; } }

  /* forget old things */
  st.clusters = st.clusters.filter(c => c.person || c.name || daysAgo(c.t) <= FORGET_UNNAMED_DAYS);
  for (const k of Object.keys(seen)) if (k !== "_v" && daysAgo(String(seen[k]).split(":")[0]) > SEEN_DAYS) delete seen[k];

  /* which stories are new? */
  const all = stories();
  const todo = all.filter(s => !seen[s.id] || /:f\d+$/.test(seen[s.id])).sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0)).slice(0, MAX_NEW);
  console.log("faces: " + all.length + " stories with a photo, " + todo.length + " new to look at (budget " + Math.round(BUDGET_MS / 1000) + "s)");

  const PREFETCH = 6, fmt = {};
  const q = [], get = i => (i < todo.length ? (q[i] = q[i] || getImg(todo[i].img).then(async r => {      // download + decode (+ turn upright + shrink) run ahead
    if (r.buf) { try { r.prep = await E.prepare(r.buf); } catch (e) { r.prep = null; } r.buf = null; }
    return r;
  })) : null);
  const people = known.people.filter(p => p.descriptors && p.descriptors.length);
  let did = 0, withFace = 0, skipped = 0, crowds = 0, rotated = 0, turned = 0;

  const addTo = (c, s) => {                                                              // put story s into group c
    if (!c.s.includes(s.id)) { c.s.push(s.id); c.s = c.s.slice(-200); }
    c.t = today;
    if (!c.person) for (const nm of names(s.title)) { c.v = c.v || {}; c.v[nm] = (c.v[nm] || 0) + 1; }
  };

  for (let i = 0; i < todo.length && left() > 8000; i++) {
    for (let k = 1; k <= PREFETCH; k++) get(i + k);
    const s = todo[i], im = await get(i); q[i] = null;
    if (im.fail === "temp") {                                                             // network hiccup: try again next run, give up after 3 tries
      const n = (/:f(\d+)$/.exec(seen[s.id] || "") || [0, 0])[1] * 1 + 1;
      seen[s.id] = today + (n >= 3 ? ":x" : ":f" + n); continue;
    }
    if (im.fail) { seen[s.id] = today + ":x"; skipped++; continue; }
    let fs;
    try { fs = im.prep ? await E.facesFrom(im.prep) : null; } catch (e) { fs = null; }
    if (im.prep) { fmt[im.prep.kind] = (fmt[im.prep.kind] || 0) + 1; if (im.prep.orientation > 1) rotated++; if (im.prep.turned) turned++; im.prep = null; }
    did++;
    if (!fs) { seen[s.id] = today + ":x"; skipped++; continue; }
    seen[s.id] = today + ":" + fs.length;
    if (!fs.length) continue;
    if (fs.length > MAX_FACES) { crowds++; continue; }                                    // crowds / team photos are never grouped
    withFace++;
    for (const f of fs) {
      let best = null, bd = 9;
      for (const p of people) for (const d of p.descriptors) { const x = E.dist(f.d, d); if (x < bd) { bd = x; best = p; } }
      if (best && bd <= OWNER_T) {                                                        // a person who enrolled themselves
        let c = st.clusters.find(x => x.person === best.id);
        if (!c) { c = { id: "k-" + best.id, person: best.id, name: best.name, ns: "self", n: 0, c: f.d, s: [], t: today }; st.clusters.push(c); }
        c.n++; addTo(c, s); continue;
      }
      let g = null, gd = 9;
      for (const c of st.clusters) { if (c.person) continue; const x = E.dist(f.d, c.c); if (x < gd) { gd = x; g = c; } }
      if (g && gd <= GROUP_T) { g.c = g.c.map((v, k) => +((v * g.n + f.d[k]) / (g.n + 1)).toFixed(4)); g.n++; addTo(g, s); }
      else { g = { id: "c" + String(st.next++).padStart(4, "0"), n: 1, c: f.d, s: [], t: today }; st.clusters.push(g); addTo(g, s); }
    }
  }

  /* name a group from the TITLES (3+ stories, the same name in 60%+ of them) - never from the face itself */
  for (const c of st.clusters) {
    if (c.person || c.ns === "manual" || !c.v) continue;
    const top = Object.entries(c.v).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0];
    /* a one-word name ("Kagame") is only trusted when the SAME word also appears inside a longer capitalised name in 2+ titles ("Paul Kagame"): this stops places and topics being taken for people */
    const solid = top && (top[0].includes(" ") || Object.entries(c.v).some(([k, n]) => k !== top[0] && k.split(" ").includes(top[0]) && n >= 2));
    if (top && solid && top[1] >= 3 && top[1] >= 0.6 * c.s.length) { c.name = top[0]; c.ns = "text"; }
    else if (c.ns === "text") { delete c.name; delete c.ns; }                            // an earlier, weaker guess is withdrawn
    c.v = Object.fromEntries(Object.entries(c.v).sort((a, b) => b[1] - a[1]).slice(0, 8));
  }
  st.clusters.sort((a, b) => (b.t > a.t ? 1 : b.t < a.t ? -1 : 0));
  if (st.clusters.length > MAX_GROUPS) st.clusters = st.clusters.filter(c => c.person || c.name).concat(st.clusters.filter(c => !c.person && !c.name)).slice(0, MAX_GROUPS);

  /* PUBLIC file: story ids and names only */
  const pub = { version: 1, updated: new Date().toISOString(), people: {}, groups: {}, story: {} };
  for (const c of st.clusters) {
    const ids = c.s.slice(-MAX_STORIES_PER_GROUP);
    if (c.name) pub.people[c.id] = { name: c.name, source: c.ns, stories: ids };
    else if (ids.length >= 2) pub.groups[c.id] = ids;
    else continue;
    ids.forEach(id => (pub.story[id] = pub.story[id] || []).push(c.id));
  }
  pub.stats = {                                                                          // for faces-status.html (no face data)
    lastRun: pub.updated, storiesWithPhoto: all.length, photosChecked: Object.keys(seen).filter(k => k !== "_v").length, waiting: all.filter(s => !seen[s.id] || /:f\d+$/.test(seen[s.id])).length,
    thisRun: { looked: did, withFace, crowds, unreadable: skipped, formats: fmt, rotatedFixed: rotated + turned, decoder: E.info ? E.info().decoder : "?" }, groups: st.clusters.length, named: Object.keys(pub.people).length, linkedStories: Object.keys(pub.story).length,
    enrolled: known.people.map(p => ({ name: p.name, fingerprints: p.descriptors.length, stories: ((st.clusters.find(c => c.person === p.id) || {}).s || []).length }))
  };
  E.writeJSON("faces-clusters.json", st); E.writeJSON("faces-seen.json", seen); E.writeJSON("crawl-faces.json", pub);
  console.log("faces: looked at " + did + " photos (" + withFace + " with 1-2 faces, " + crowds + " crowds skipped, " + skipped + " unreadable; formats " + JSON.stringify(fmt) + "; " + (rotated + turned) + " turned upright; " + (E.info ? E.info().decoder : "?") + "). Groups: " + st.clusters.length +
    " | named: " + Object.keys(pub.people).length + " | linked stories: " + Object.keys(pub.story).length + " | " + Math.round((Date.now() - t0) / 1000) + "s");
})().catch(e => { console.error(e); process.exit(1); });
