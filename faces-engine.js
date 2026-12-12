/* MIFASA FACES - shared engine (face detection + 128-number "face fingerprint").
   Needs the packages installed by the workflow into .faces-deps/  (pure JavaScript + WebAssembly: no native build).
   PRIVACY: this code never keeps a photo. It only turns a face into 128 numbers, compares them, and forgets the picture. */
"use strict";
const fs = require("fs"), path = require("path");
const DEPS = path.join(__dirname, ".faces-deps");
const need = m => require(require.resolve(m, { paths: [DEPS, __dirname] }));

const MAX_DIM = 1024;      // bigger pictures are shrunk first (faster, less memory)
const SMALL_DIM = 640;     // pictures smaller than this are enlarged first, so small faces can still be found
const MIN_SCORE = 0.85;    // detector confidence needed to trust a face
const MIN_FACE_PX = 36;    // face width (px) needed at detection size
const MIN_FACE_ORIG = 40;  // ...and in the ORIGINAL picture: smaller faces are too blurry to compare honestly

let faceapi = null, tf = null, jpeg = null, PNG = null, sharp = null;

async function init() {
  if (faceapi) return;
  faceapi = need("@vladmandic/face-api/dist/face-api.node-wasm.js");
  tf = faceapi.tf;
  const wasm = need("@tensorflow/tfjs-backend-wasm");
  wasm.setWasmPaths(path.dirname(require.resolve("@tensorflow/tfjs-backend-wasm/package.json", { paths: [DEPS, __dirname] })) + "/dist/", false);
  await tf.setBackend("wasm"); await tf.ready();
  jpeg = need("jpeg-js"); PNG = need("pngjs").PNG;
  try { sharp = need("sharp"); sharp.cache(false); } catch (e) { sharp = null; console.log("faces: sharp not available, using the basic JPEG/PNG reader (no WebP, no rotation fix)"); }
  const M = path.dirname(require.resolve("@vladmandic/face-api/package.json", { paths: [DEPS, __dirname] })) + "/model";
  await faceapi.nets.ssdMobilenetv1.loadFromDisk(M);
  await faceapi.nets.faceLandmark68Net.loadFromDisk(M);
  await faceapi.nets.faceRecognitionNet.loadFromDisk(M);
}

/* sharp: reads JPEG/PNG/WebP/AVIF/GIF, fixes phone-rotated photos (EXIF), resizes fast. Returns { t: tensor, k: scale used } */
async function toTensorSharp(buf) {
  const m = await sharp(buf, { failOn: "none", limitInputPixels: 80e6 }).metadata();
  const big = Math.max(m.width || 0, m.height || 0);
  if (!big) return null;
  const target = big < SMALL_DIM ? Math.min(960, big * 3) : Math.min(big, MAX_DIM);
  const { data, info } = await sharp(buf, { failOn: "none", limitInputPixels: 80e6 })
    .rotate().resize({ width: Math.round(target), height: Math.round(target), fit: "inside" })
    .removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  return { t: tf.tensor3d(new Int32Array(data), [info.height, info.width, 3], "int32"), k: target / big };
}
/* fallback (no sharp): JPEG/PNG only */
function toTensorBasic(buf) {
  let w, h, rgb;
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    const r = jpeg.decode(buf, { useTArray: true, formatAsRGBA: false, maxResolutionInMP: 40, maxMemoryUsageInMB: 700 }); w = r.width; h = r.height; rgb = r.data;
  } else if (buf[0] === 0x89 && buf[1] === 0x50) {
    const r = PNG.sync.read(buf); w = r.width; h = r.height; rgb = new Uint8Array(w * h * 3);
    for (let i = 0, j = 0; i < r.data.length; i += 4) { rgb[j++] = r.data[i]; rgb[j++] = r.data[i + 1]; rgb[j++] = r.data[i + 2]; }
  } else return null;
  let t = tf.tensor3d(rgb, [h, w, 3], "int32"), k = 1;
  if (Math.max(h, w) > MAX_DIM) { k = MAX_DIM / Math.max(h, w); const t2 = tf.tidy(() => tf.image.resizeBilinear(t, [Math.round(h * k), Math.round(w * k)]).toInt()); t.dispose(); t = t2; }
  return { t, k };
}

/* -> null (picture not readable) | [] (no usable face) | [{ score, size, d:[128 numbers] }] */
async function faces(buf) {
  await init();
  let r = null;
  try { r = sharp ? await toTensorSharp(buf) : toTensorBasic(buf); } catch (e) { r = null; }
  if (!r) return null;
  try {
    const res = await faceapi.detectAllFaces(r.t, new faceapi.SsdMobilenetv1Options({ minConfidence: MIN_SCORE })).withFaceLandmarks().withFaceDescriptors();
    return res.filter(x => x.detection.box.width >= MIN_FACE_PX && x.detection.box.width / r.k >= MIN_FACE_ORIG)
      .map(x => ({ score: +x.detection.score.toFixed(3), size: Math.round(x.detection.box.width / r.k), d: Array.from(x.descriptor, v => +v.toFixed(4)) }));
  } finally { r.t.dispose(); }
}

const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const x = a[i] - b[i]; s += x * x; } return Math.sqrt(s); };
const readJSON = (f, def) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return def; } };
const writeJSON = (f, o) => { const tmp = f + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(o)); fs.renameSync(tmp, f); };   // never leaves a half-written file
const today = () => new Date().toISOString().slice(0, 10);

module.exports = { faces, dist, readJSON, writeJSON, today };
