/* MIFASA FACES - shared engine v2 (face detection + 128-number "face fingerprint").
   v2: reads EVERY common picture type (JPEG, PNG, WebP, AVIF, GIF, TIFF) through "sharp" (libvips), turns rotated phone photos upright
       (EXIF orientation), shrinks big pictures while decoding (much faster), and lets the next pictures be decoded while the current one is analysed.
       If "sharp" is missing it falls back to pure JavaScript (JPEG + PNG, with the same upright fix; WebP etc. are then skipped).
   Needs the packages installed by the workflow into .faces-deps/ .
   PRIVACY: this code never keeps a photo. It only turns a face into 128 numbers, compares them, and forgets the picture.
   Options (environment): FACES_NO_SHARP=1 -> do not use sharp (pure JavaScript only, as in v1).
                          FACES_RETRY_ROTATE=1  -> a photo with no face is tried again turned 90 degrees both ways (for pictures that were turned without an EXIF tag; slower). */
"use strict";
const fs = require("fs"), path = require("path");
const DEPS = path.join(__dirname, ".faces-deps");
const need = m => require(require.resolve(m, { paths: [DEPS, __dirname] }));

const MAX_DIM = 1024;      // bigger pictures are shrunk first (faster, less memory)
const SMALL_DIM = 640;     // pictures smaller than this are enlarged first (up to 3x, max 960 px), so small faces can still be found
const MIN_SCORE = 0.85;    // detector confidence needed to trust a face
const MIN_FACE_PX = 36;    // face width (px) needed at detection size
const MIN_FACE_ORIG = 40;  // ...and in the ORIGINAL picture: smaller faces are too blurry to compare honestly
const RETRY_ROTATE = process.env.FACES_RETRY_ROTATE === "1";

let faceapi = null, tf = null, jpeg = null, PNG = null, sharp = null, decodersReady = false, netReady = false;

/* ---------- picture decoding (no neural network needed) ---------- */
function loadDecoders() {
  if (decodersReady) return;
  decodersReady = true;
  if (process.env.FACES_NO_SHARP !== "1") { try { sharp = need("sharp"); sharp.cache(false); } catch (e) { sharp = null; } }     // FACES_NO_SHARP=1 = switch it off (pure JavaScript only)
  try { jpeg = need("jpeg-js"); } catch (e) { jpeg = null; }
  try { PNG = need("pngjs").PNG; } catch (e) { PNG = null; }
}
const info = () => { loadDecoders(); return { decoder: sharp ? "sharp" : "pure-js (JPEG+PNG only)", sharp: !!sharp, jpegjs: !!jpeg, pngjs: !!PNG, retryRotate: RETRY_ROTATE }; };

function kindOf(b) {
  if (b[0] === 0xff && b[1] === 0xd8) return "jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e) return "png";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "webp";
  if (b.toString("latin1", 0, 3) === "GIF") return "gif";
  if (b.length > 12 && b.toString("latin1", 4, 8) === "ftyp") return "avif/heif";
  if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a) || (b[0] === 0x4d && b[1] === 0x4d && b[3] === 0x2a)) return "tiff";
  return "other";
}

/* EXIF orientation (1..8) of a JPEG; 1 = already upright (also returned for anything unreadable) */
function exifOrientation(b) {
  try {
    if (!b || b.length < 12 || b[0] !== 0xff || b[1] !== 0xd8) return 1;
    let p = 2;
    while (p + 4 < b.length) {
      if (b[p] !== 0xff) { p++; continue; }
      const m = b[p + 1];
      if (m === 0xff) { p++; continue; }
      if (m === 0xd9 || m === 0xda) break;                                    // end of picture / start of the pixels: no more headers
      if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { p += 2; continue; }      // markers without a length
      const len = (b[p + 2] << 8) | b[p + 3];
      if (m === 0xe1 && len >= 14 && b.toString("latin1", p + 4, p + 8) === "Exif") {
        const t = p + 10, le = b[t] === 0x49;                                // "II" little-endian, "MM" big-endian
        const u16 = o => (le ? b.readUInt16LE(o) : b.readUInt16BE(o)), u32 = o => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
        const ifd = t + u32(t + 4), n = u16(ifd);
        for (let i = 0; i < n; i++) {
          const e = ifd + 2 + i * 12;
          if (e + 12 > b.length) break;
          if (u16(e) === 0x0112) { const v = u16(e + 8); return v >= 1 && v <= 8 ? v : 1; }
        }
        return 1;
      }
      p += 2 + len;
    }
  } catch (e) { /* unreadable EXIF = treat as upright */ }
  return 1;
}

/* turn an RGB picture upright (EXIF orientation 1..8); 6 = turn 90 degrees clockwise, 8 = counter-clockwise */
function orient(rgb, w, h, o) {
  if (!(o >= 2 && o <= 8)) return { rgb, w, h };
  const swap = o >= 5, W = swap ? h : w, out = new Uint8Array(w * h * 3);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      let r2, c2;
      switch (o) {
        case 2: r2 = r; c2 = w - 1 - c; break;
        case 3: r2 = h - 1 - r; c2 = w - 1 - c; break;
        case 4: r2 = h - 1 - r; c2 = c; break;
        case 5: r2 = c; c2 = r; break;
        case 6: r2 = c; c2 = h - 1 - r; break;
        case 7: r2 = w - 1 - c; c2 = h - 1 - r; break;
        default: r2 = w - 1 - c; c2 = r; break;
      }
      const s = (r * w + c) * 3, d = (r2 * W + c2) * 3;
      out[d] = rgb[s]; out[d + 1] = rgb[s + 1]; out[d + 2] = rgb[s + 2];
    }
  }
  return { rgb: out, w: W, h: swap ? w : h };
}

function decodeFallback(buf, kind, o) {
  if (kind === "jpeg" && jpeg) {
    const r = jpeg.decode(buf, { useTArray: true, formatAsRGBA: false, maxResolutionInMP: 40, maxMemoryUsageInMB: 700 });
    return orient(r.data, r.width, r.height, o);
  }
  if (kind === "png" && PNG) {
    const r = PNG.sync.read(buf), rgb = new Uint8Array(r.width * r.height * 3);
    for (let i = 0, j = 0; i < r.data.length; i += 4) { rgb[j++] = r.data[i]; rgb[j++] = r.data[i + 1]; rgb[j++] = r.data[i + 2]; }
    return { rgb, w: r.width, h: r.height };
  }
  return null;                                                                // WebP/AVIF/GIF without sharp: skipped
}

/* -> null (not a readable picture) | { rgb, w, h, k, kind, orientation }   (never throws; can run while another picture is being analysed)
   k = size of the prepared picture / size of the original (3 = enlarged 3x, 0.25 = shrunk to a quarter) */
async function prepare(buf) {
  try {
    if (!buf || buf.length < 12) return null;
    loadDecoders();
    const kind = kindOf(buf), o = kind === "jpeg" ? exifOrientation(buf) : 1;
    let r = null;
    if (sharp) {
      try {
        const opt = { failOn: "none", limitInputPixels: 100e6 };
        const m = await sharp(buf, opt).metadata();                           // header only: cheap
        const big = Math.max(m.width || 0, m.height || 0);
        if (big) {
          const target = Math.round(big < SMALL_DIM ? Math.min(960, big * 3) : Math.min(big, MAX_DIM));
          const out = await sharp(buf, opt)
            .rotate()                                                         // EXIF orientation -> upright (done before resizing)
            .resize({ width: target, height: target, fit: "inside" })
            .removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
          if (out.info.channels === 3) r = { rgb: new Uint8Array(out.data.buffer, out.data.byteOffset, out.data.length), w: out.info.width, h: out.info.height, k: target / big };
        }
      } catch (e) { r = null; }
    }
    if (!r) r = decodeFallback(buf, kind, o);
    if (!r) return null;
    r.kind = kind; r.orientation = o; r.k = r.k || 1;
    return r;
  } catch (e) { return null; }
}

/* ---------- face detection ---------- */
async function initNet() {
  if (netReady) return;
  loadDecoders();
  faceapi = need("@vladmandic/face-api/dist/face-api.node-wasm.js");
  tf = faceapi.tf;
  const wasm = need("@tensorflow/tfjs-backend-wasm");
  wasm.setWasmPaths(path.dirname(require.resolve("@tensorflow/tfjs-backend-wasm/package.json", { paths: [DEPS, __dirname] })) + "/dist/", false);
  await tf.setBackend("wasm"); await tf.ready();
  const M = path.dirname(require.resolve("@vladmandic/face-api/package.json", { paths: [DEPS, __dirname] })) + "/model";
  await faceapi.nets.ssdMobilenetv1.loadFromDisk(M);
  await faceapi.nets.faceLandmark68Net.loadFromDisk(M);
  await faceapi.nets.faceRecognitionNet.loadFromDisk(M);
  netReady = true;
}

async function detect(rgb, w, h, k) {
  let t = tf.tensor3d(rgb, [h, w, 3], "int32"), kk = k || 1;
  try {
    if (Math.max(h, w) > MAX_DIM) {                                           // only the pure-JS fallback can still have big pictures here
      const f = MAX_DIM / Math.max(h, w);
      const t2 = tf.tidy(() => tf.image.resizeBilinear(t, [Math.round(h * f), Math.round(w * f)]).toInt());
      t.dispose(); t = t2; kk *= f;
    }
    const res = await faceapi.detectAllFaces(t, new faceapi.SsdMobilenetv1Options({ minConfidence: MIN_SCORE })).withFaceLandmarks().withFaceDescriptors();
    return res.filter(r => { const bw = r.detection.box.width; return Math.min(bw, r.detection.box.height) >= MIN_FACE_PX && bw / kk >= MIN_FACE_ORIG; })
      .map(r => ({ score: +r.detection.score.toFixed(3), size: Math.round(r.detection.box.width / kk), d: Array.from(r.descriptor, v => +v.toFixed(4)) }));
  } finally { t.dispose(); }
}

/* faces of a picture that prepare() already decoded -> [] (no usable face) | [{ score, size, d:[128 numbers] }] */
async function facesFrom(p) {
  await initNet();
  let res = await detect(p.rgb, p.w, p.h, p.k);
  if (!res.length && RETRY_ROTATE && Math.min(p.w, p.h) >= 200) {              // maybe turned without an EXIF tag: look again, clockwise then counter-clockwise
    for (const o of [6, 8]) {
      const q = orient(p.rgb, p.w, p.h, o);
      res = await detect(q.rgb, q.w, q.h, p.k);
      if (res.length) { p.turned = true; break; }
    }
  }
  return res;
}

/* old entry point (a Buffer, or something prepare() returned) -> null (picture not readable) | the same as facesFrom() */
async function faces(x) {
  const p = Buffer.isBuffer(x) ? await prepare(x) : x;
  return p ? facesFrom(p) : null;
}

const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const x = a[i] - b[i]; s += x * x; } return Math.sqrt(s); };
const readJSON = (f, def) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return def; } };
const writeJSON = (f, o) => { const tmp = f + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(o)); fs.renameSync(tmp, f); };   // never leaves a half-written file
const today = () => new Date().toISOString().slice(0, 10);

module.exports = { faces, prepare, facesFrom, info, dist, readJSON, writeJSON, today, _test: { exifOrientation, orient, kindOf } };
