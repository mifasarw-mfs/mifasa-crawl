/* MIFASA FACES - shared engine (face detection + 128-number "face fingerprint").
   Needs the packages installed by the workflow into .faces-deps/  (pure JavaScript + WebAssembly: no native build).
   PRIVACY: this code never keeps a photo. It only turns a face into 128 numbers, compares them, and forgets the picture. */
"use strict";
const fs = require("fs"), path = require("path");
const DEPS = path.join(__dirname, ".faces-deps");
const need = m => require(require.resolve(m, { paths: [DEPS, __dirname] }));

const MAX_DIM = 1024;      // bigger pictures are shrunk first (faster, less memory)
const MIN_SCORE = 0.85;    // detector confidence needed to trust a face
const MIN_FACE_PX = 48;    // faces smaller than this (after shrinking) are too blurry to compare

let faceapi = null, tf = null, jpeg = null, PNG = null;

async function init() {
  if (faceapi) return;
  faceapi = need("@vladmandic/face-api/dist/face-api.node-wasm.js");
  tf = faceapi.tf;
  const wasm = need("@tensorflow/tfjs-backend-wasm");
  wasm.setWasmPaths(path.dirname(require.resolve("@tensorflow/tfjs-backend-wasm/package.json", { paths: [DEPS, __dirname] })) + "/dist/", false);
  await tf.setBackend("wasm"); await tf.ready();
  jpeg = need("jpeg-js"); PNG = need("pngjs").PNG;
  const M = path.dirname(require.resolve("@vladmandic/face-api/package.json", { paths: [DEPS, __dirname] })) + "/model";
  await faceapi.nets.ssdMobilenetv1.loadFromDisk(M);
  await faceapi.nets.faceLandmark68Net.loadFromDisk(M);
  await faceapi.nets.faceRecognitionNet.loadFromDisk(M);
}

function toTensor(buf) {
  let w, h, rgb;
  if (buf[0] === 0xff && buf[1] === 0xd8) {                      // JPEG
    const r = jpeg.decode(buf, { useTArray: true, formatAsRGBA: false, maxResolutionInMP: 40, maxMemoryUsageInMB: 700 });
    w = r.width; h = r.height; rgb = r.data;
  } else if (buf[0] === 0x89 && buf[1] === 0x50) {               // PNG
    const r = PNG.sync.read(buf); w = r.width; h = r.height;
    rgb = new Uint8Array(w * h * 3);
    for (let i = 0, j = 0; i < r.data.length; i += 4) { rgb[j++] = r.data[i]; rgb[j++] = r.data[i + 1]; rgb[j++] = r.data[i + 2]; }
  } else return null;                                             // WebP/AVIF/GIF: skipped
  return tf.tensor3d(rgb, [h, w, 3], "int32");
}

/* -> null (picture not readable) | [] (no usable face) | [{ score, size, d:[128 numbers] }] */
async function faces(buf) {
  await init();
  let t = toTensor(buf);
  if (!t) return null;
  try {
    const [h, w] = t.shape;
    if (Math.max(h, w) > MAX_DIM) {
      const k = MAX_DIM / Math.max(h, w);
      const t2 = tf.tidy(() => tf.image.resizeBilinear(t, [Math.round(h * k), Math.round(w * k)]).toInt());
      t.dispose(); t = t2;
    }
    const res = await faceapi.detectAllFaces(t, new faceapi.SsdMobilenetv1Options({ minConfidence: MIN_SCORE })).withFaceLandmarks().withFaceDescriptors();
    return res.filter(r => Math.min(r.detection.box.width, r.detection.box.height) >= MIN_FACE_PX)
      .map(r => ({ score: +r.detection.score.toFixed(3), size: Math.round(r.detection.box.width), d: Array.from(r.descriptor, v => +v.toFixed(4)) }));
  } finally { t.dispose(); }
}

const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const x = a[i] - b[i]; s += x * x; } return Math.sqrt(s); };
const readJSON = (f, def) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return def; } };
const writeJSON = (f, o) => fs.writeFileSync(f, JSON.stringify(o));
const today = () => new Date().toISOString().slice(0, 10);

module.exports = { faces, dist, readJSON, writeJSON, today };
