// Vins Code: build Magic Resume as static files and publish them into ../ (vins-code/ai-resume/).
// Usage (from vins-code/ai-resume/source):  pnpm install && pnpm run build:vinscode
// Keeps ../fonts (large font files live there only once) and ../source (this folder).
import { execSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const sourceDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const publishDir = resolve(sourceDir, "..");
const clientDir = join(sourceDir, "dist", "client");
const KEEP = new Set(["source", "fonts"]);

execSync("vite build", { cwd: sourceDir, stdio: "inherit" });

if (!existsSync(join(clientDir, "_shell.html"))) {
  throw new Error("SPA shell (dist/client/_shell.html) was not generated");
}
renameSync(join(clientDir, "_shell.html"), join(clientDir, "index.html"));

// Remove the previous published build (everything except source/ and fonts/).
for (const entry of readdirSync(publishDir)) {
  if (!KEEP.has(entry)) rmSync(join(publishDir, entry), { recursive: true, force: true });
}
cpSync(clientDir, publishDir, { recursive: true });

console.log(`Published static build to ${publishDir}`);
