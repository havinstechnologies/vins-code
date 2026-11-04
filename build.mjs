// build.mjs
// Obfuscates every .js under ./src and writes the result to the matching
// path at the repo root (the Firebase hosting "public" dir is ".").
//
// ES-module structure is preserved:
//   - renameGlobals: false      -> exported identifiers are NOT renamed
//   - import/export specifiers  -> left intact by javascript-obfuscator
//   - relative import paths     -> untouched (they are not string-array'd)
//
// "Encryption": every string literal is moved into a string array that is
// RC4-encrypted (stringArrayEncoding: ['rc4']). This is the strongest form of
// string protection available for code that must run unencrypted in a browser.

import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import JavaScriptObfuscator from "javascript-obfuscator";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SRC_DIR = join(__dirname, "src");
const OUT_DIR = __dirname; // served from repo root

// Classic / worker scripts and heavy Pyodide workers: use gentler control-flow so the
// runtime stays fast and robust. Service workers and Web Workers are included here.
const GENTLE = new Set([
  "firebase-messaging-sw.js",
  "dashboard/python/py-worker.js",
  "dashboard/visualizer/viz-worker.js",
]);

/** Base options shared by all files. */
function optionsFor(relPath) {
  const isServiceWorker = GENTLE.has(relPath.replace(/\\/g, "/"));
  return {
    // --- module safety ---
    target: "browser",
    renameGlobals: false, // keep top-level export/import bindings intact
    // --- string "encryption" ---
    stringArray: true,
    stringArrayEncoding: ["rc4"],
    stringArrayThreshold: 1,
    stringArrayIndexShift: true,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayWrappersCount: 2,
    stringArrayWrappersChainedCalls: true,
    stringArrayWrappersType: "function",
    splitStrings: true,
    splitStringsChunkLength: 8,
    // --- identifier + logic obfuscation ---
    identifierNamesGenerator: "hexadecimal",
    renameProperties: false, // Firebase/API object shapes must stay stable
    controlFlowFlattening: true,
    controlFlowFlatteningThreshold: isServiceWorker ? 0.5 : 0.75,
    deadCodeInjection: false, // keep bundle size/perf reasonable
    numbersToExpressions: true,
    simplify: true,
    transformObjectKeys: true,
    unicodeEscapeSequence: false,
    // --- cosmetic ---
    compact: true,
    selfDefending: false, // avoids brittle runtime that can break on reformat
    disableConsoleOutput: false,
  };
}

function collectJsFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...collectJsFiles(full));
    else if (entry.endsWith(".js")) out.push(full);
  }
  return out;
}

const files = collectJsFiles(SRC_DIR);
if (files.length === 0) {
  console.error("No .js files found under src/. Did you create the src/ mirror?");
  process.exit(1);
}

let total = 0;
for (const srcFile of files) {
  const rel = relative(SRC_DIR, srcFile); // e.g. dashboard/dashboard.js
  const outFile = join(OUT_DIR, rel);
  const source = readFileSync(srcFile, "utf8");

  const result = JavaScriptObfuscator.obfuscate(source, optionsFor(rel));
  writeFileSync(outFile, result.getObfuscatedCode(), "utf8");

  const inKb = (Buffer.byteLength(source) / 1024).toFixed(1);
  const outKb = (Buffer.byteLength(result.getObfuscatedCode()) / 1024).toFixed(1);
  console.log(`obfuscated  ${rel}  (${inKb}KB -> ${outKb}KB)`);
  total++;
}
console.log(`\nDone. ${total} file(s) obfuscated from src/ into served paths.`);
