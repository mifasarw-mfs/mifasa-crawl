#!/usr/bin/env node
/* Siba ticker burundu muri parts/. Uyikora rimwe gusa:  node remove-ticker.js  &&  node build.js
   Kopi za kera zibikwa muri parts-backup/. */
const fs = require("fs"), path = require("path");
const dir = path.resolve("parts"), backup = path.resolve("parts-backup");
const rules = [
  ["tickerContent", /^const tickerContent\s*=.*\r?\n/m],
  ["loadTicker()", /^[ \t]*loadTicker\(\);[ \t]*\r?\n/m],
  ["function loadTicker", /^let tickerAnimationId\b.*\r?\nfunction loadTicker\(\)[\s\S]*?^\}\r?\n(\r?\n)?/m],
  ["mifasaTickerItemHTML", /^function mifasaTickerItemHTML\([\s\S]*?^\}\r?\n(\r?\n)?/m],
  ["loadTicker (export)", /\bloadTicker,\s*/]
];
const files = fs.readdirSync(dir).filter(f => f.endsWith(".js")), done = new Map();
const out = files.map(f => {
  const old = fs.readFileSync(path.join(dir, f), "utf8");
  let text = old;
  rules.forEach(([name, re]) => { if (re.test(text)) { text = text.replace(re, ""); done.set(name, f); } });
  return { f, old, text };
});
rules.forEach(([name]) => console.log((done.has(name) ? "  ✓ " : "  ✗ ntibonetse: ") + name + (done.has(name) ? "  (" + done.get(name) + ")" : "")));
if (done.size !== rules.length) { console.error("Nta cyahinduwe. Nyoherereza ubu butumwa."); process.exit(1); }
fs.mkdirSync(backup, { recursive: true });
out.filter(o => o.old !== o.text).forEach(o => { fs.writeFileSync(path.join(backup, o.f), o.old); fs.writeFileSync(path.join(dir, o.f), o.text); });
console.log("Byarangiye. Ubu kora: node build.js");
