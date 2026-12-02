// build.mjs: site/ -> dist/ (what Cloudflare serves as static files).
//   - every .ts file is compiled to .js with esbuild (types stripped, imports kept as written)
//     and then obfuscated: string-array RC4 encryption, hex identifiers, control-flow flattening
//   - everything else (CSS, images, fonts, vendored JupyterLite / AI Resume builds) is copied as is
// Pages are not built here: worker/site.ts renders them from worker/pages/*.tsx.
//
// usage: node build.mjs          full build (runs on every Cloudflare deploy, via wrangler.json "build")
//        node build.mjs --fast   skip obfuscation (local development)

import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";
import JavaScriptObfuscator from "javascript-obfuscator";

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, "site");
const OUT = join(ROOT, "dist");
const FAST = process.argv.includes("--fast");

// Service worker and Web Workers (Pyodide): gentler control-flow so they stay fast.
const GENTLE = new Set([
  "firebase-messaging-sw.js",
  "dashboard/python/py-worker.js",
  "dashboard/visualizer/viz-worker.js",
]);

// Large generated data: string-encrypt only, no control-flow flattening.
const DATA = (rel) => rel === "dashboard/tasks/static/tasks-data.js" || rel.startsWith("dashboard/tasks/static/subtopics/");

function optionsFor(rel) {
  const gentle = GENTLE.has(rel);
  const data = DATA(rel);
  return {
    // module safety: keep top-level export/import bindings and Firebase/API object shapes
    target: "browser",
    renameGlobals: false,
    renameProperties: false,
    // string "encryption"
    stringArray: true,
    stringArrayEncoding: ["rc4"],
    stringArrayThreshold: 1,
    stringArrayIndexShift: true,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayWrappersCount: 2,
    stringArrayWrappersChainedCalls: true,
    stringArrayWrappersType: "function",
    splitStrings: !data,
    splitStringsChunkLength: 8,
    // identifier + logic obfuscation
    identifierNamesGenerator: "hexadecimal",
    controlFlowFlattening: !data,
    controlFlowFlatteningThreshold: gentle ? 0.5 : 0.75,
    deadCodeInjection: false,
    numbersToExpressions: !data,
    simplify: true,
    transformObjectKeys: !data,
    unicodeEscapeSequence: false,
    compact: true,
    selfDefending: false,
    disableConsoleOutput: false,
  };
}

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(full);
    else yield full;
  }
}

rmSync(OUT, { recursive: true, force: true });
let compiled = 0;
let copied = 0;
const started = Date.now();

for (const file of files(SRC)) {
  const rel = relative(SRC, file).replace(/\\/g, "/");
  if (rel.endsWith(".d.ts")) continue;
  mkdirSync(join(OUT, dirname(rel)), { recursive: true });
  if (!rel.endsWith(".ts")) {
    cpSync(file, join(OUT, rel));
    copied++;
    continue;
  }
  const outRel = rel.slice(0, -3) + ".js";
  const { code } = await transform(readFileSync(file, "utf8"), {
    loader: "ts",
    target: "es2022",
    sourcefile: rel,
    tsconfigRaw: { compilerOptions: { verbatimModuleSyntax: true } },
  });
  const js = FAST ? code : JavaScriptObfuscator.obfuscate(code, optionsFor(outRel)).getObfuscatedCode();
  writeFileSync(join(OUT, outRel), js);
  compiled++;
}

console.log(`dist/: ${compiled} TypeScript file(s) compiled${FAST ? "" : " + obfuscated"}, ${copied} file(s) copied in ${((Date.now() - started) / 1000).toFixed(1)}s`);
