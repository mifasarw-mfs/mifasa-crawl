/* MIFASA FACES - self-enrolment (CONSENT). Only people who send their OWN photos are ever recognised by face.
   How: upload photos to the repo root named   face-<Izina>-1.jpg , face-<Izina>-2.jpg , face-<Izina>-3.jpg   (3-5 clear photos, ONE face each).
   Spaces in a name = underscore (face-Jean_Claude-1.jpg). The workflow runs this file, keeps ONLY the 128-number fingerprints in faces-known.json,
   and DELETES the photos from the repo. To be forgotten: put  { "forgetPerson": ["p-izina"] }  in faces-corrections.json. */
"use strict";
const fs = require("fs");
const E = require("./faces-engine.js");
const KNOWN = "faces-known.json";
const slug = s => "p-" + s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

(async () => {
  const files = fs.readdirSync(".").filter(f => /^face-.+-\d+\.(jpe?g|png)$/i.test(f));
  if (!files.length) { console.log("enroll: no face-*.jpg photos in the repo root, nothing to do."); return; }
  const known = E.readJSON(KNOWN, { people: [] });
  let added = 0;
  for (const f of files) {
    const name = f.match(/^face-(.+)-\d+\.[a-z]+$/i)[1].replace(/_/g, " ").trim();
    const res = await E.faces(fs.readFileSync(f));
    if (!res || res.length !== 1 || res[0].score < 0.9) {
      console.log("REJECTED " + f + ": need a readable JPG/PNG with exactly ONE clear face (found " + (res ? res.length : "unreadable") + "). Replace it with another photo.");
      continue;
    }
    const id = slug(name);
    let p = known.people.find(x => x.id === id);
    if (!p) { p = { id, name, consent: "self-enrolled", added: E.today(), descriptors: [] }; known.people.push(p); }
    p.descriptors.push(res[0].d); p.descriptors = p.descriptors.slice(-8);
    fs.unlinkSync(f); added++;
    console.log("enrolled " + name + " (" + p.descriptors.length + " fingerprints) and deleted " + f);
  }
  E.writeJSON(KNOWN, known);
  console.log("enroll: " + added + " photo(s) used. People known by their own consent: " + known.people.map(p => p.name + " (" + p.descriptors.length + ")").join(", "));
})().catch(e => { console.error(e); process.exit(1); });
