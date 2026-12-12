/* MIFASA FACES self-test: run ONCE on GitHub (the workflow does it on manual runs and on pushes, not on the hourly schedule).
   Checks the REAL stack: sharp, WebP/AVIF/GIF/TIFF/PNG/JPEG reading, turning rotated photos upright, the face models, and an end-to-end run.
   Prints PASS / FAIL / SKIP per line. A FAIL never stops the crawl (the step is continue-on-error); it tells you what to fix. */
"use strict";
const E = require("./faces-engine.js");
let fail = 0, pass = 0;
const say = (st, n, x) => { if (st === "FAIL") fail++; if (st === "PASS") pass++; console.log(st.padEnd(5) + " " + n + (x ? "  - " + x : "")); };
const need = m => { const path = require("path"); return require(require.resolve(m, { paths: [path.join(__dirname, ".faces-deps"), __dirname] })); };

(async () => {
  const inf = E.info();
  console.log("decoder: " + JSON.stringify(inf));
  if (!inf.sharp) { say("FAIL", "sharp is installed", "WebP/AVIF/GIF will be skipped. Look at the 'FACES - install' step of the workflow."); }
  else say("PASS", "sharp is installed");
  let sharp = null; try { sharp = need("sharp"); } catch (e) {}
  if (sharp) {
    const px = (w, h) => { const b = Buffer.alloc(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 3; const top = y < h / 2, left = x < w / 2; b[i] = top && left ? 230 : 20; b[i + 1] = top && !left ? 200 : 20; b[i + 2] = !top && left ? 230 : 20; } return b; };
    const base = () => sharp(px(120, 80), { raw: { width: 120, height: 80, channels: 3 } });
    const kinds = [["JPEG", () => base().jpeg().toBuffer()], ["PNG", () => base().png().toBuffer()], ["WebP", () => base().webp().toBuffer()], ["AVIF", () => base().avif({ speed: 9 }).toBuffer()], ["GIF", () => base().gif().toBuffer()], ["TIFF", () => base().tiff().toBuffer()]];
    for (const [name, mk] of kinds) {
      try { const p = await E.prepare(await mk()); p && Math.abs(p.w / p.h - 1.5) < 0.02 && p.rgb.length === p.w * p.h * 3 ? say("PASS", name + " is read", p.w + "x" + p.h + " (small pictures are enlarged)") : say("FAIL", name + " is read", "prepare() gave " + (p ? p.w + "x" + p.h : "null")); }
      catch (e) { say("SKIP", name + " is read", "cannot even create a test file here: " + e.message); }
    }
    for (const [name, fmt] of [["JPEG", "jpeg"], ["WebP", "webp"]]) {
      try {
        const rot = await base()[fmt]().withMetadata({ orientation: 6 }).toBuffer();
        const p = await E.prepare(rot);
        p && p.h > p.w && Math.abs(p.h / p.w - 1.5) < 0.02 ? say("PASS", name + " with EXIF 'rotated' tag is turned upright (landscape in, portrait out)") : say("FAIL", name + " rotated photo", p ? "stayed " + p.w + "x" + p.h : "null");
      } catch (e) { say("SKIP", name + " rotated photo", e.message); }
    }
    say((await E.prepare(Buffer.from("this is not a picture at all ".repeat(5)))) === null ? "PASS" : "FAIL", "text file is refused without crashing");
  }
  try {                                                                       // the neural network, end to end (a blank picture has no faces: expected [])
    if (!sharp) throw new Error("sharp missing, cannot make a test picture");
    const blank = await sharp({ create: { width: 320, height: 320, channels: 3, background: "#808080" } }).webp().toBuffer();
    const t0 = Date.now(), r = await E.faces(blank);
    Array.isArray(r) && r.length === 0 ? say("PASS", "face models load and run on a WebP (no faces found in a blank picture)", (Date.now() - t0) + " ms incl. model loading") : say("FAIL", "face detection", "expected [] got " + JSON.stringify(r).slice(0, 80));
  } catch (e) { say("FAIL", "face models load and run", e.message); }
  console.log("\nSELFTEST: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
