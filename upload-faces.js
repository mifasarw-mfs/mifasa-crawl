/* MIFASA FACES: sends ONLY crawl-faces.json (story ids + names, no face data) to mifasarw (NEOCITIES_API_KEY) and to the hub (NEOCITIES_API_KEY_HUB).
   Sends only when the file changed (sha1 compared with what is REALLY on each site). Run: node upload-faces.js */
const fs = require("fs"), crypto = require("crypto");
const FILE = "crawl-faces.json", API = "https://neocities.org/api";
const SITES = [["mifasarw", process.env.NEOCITIES_API_KEY], ["hub", process.env.NEOCITIES_API_KEY_HUB]];
(async () => {
  if (!fs.existsSync(FILE)) { console.log("no " + FILE + " yet"); return; }
  const buf = fs.readFileSync(FILE), sha = crypto.createHash("sha1").update(buf).digest("hex");
  let fail = 0;
  for (const [name, key] of SITES) {
    if (!key) { console.log(name + ": key not set, skipped"); continue; }
    const auth = { Authorization: "Bearer " + key };
    try {
      const j = await (await fetch(API + "/list", { headers: auth })).json();
      if (j.result !== "success") throw new Error("list failed");
      const remote = (j.files || []).find(f => f.path === FILE);
      if (remote && remote.sha1_hash === sha) { console.log(name + ": already up to date"); continue; }
      const fd = new FormData(); fd.append(FILE, new Blob([buf]), FILE);
      const o = await (await fetch(API + "/upload", { method: "POST", headers: auth, body: fd })).json();
      if (o.result !== "success") throw new Error(o.message || "upload failed");
      console.log(name + ": uploaded " + FILE);
    } catch (e) { console.log(name + ": FAILED - " + e.message); fail++; }
  }
  if (fail) process.exit(1);
})();
