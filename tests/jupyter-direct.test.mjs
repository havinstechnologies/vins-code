// Tests for the standalone /jupyterlite/lab/ Code Init bootstrap.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
let passed = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log("PASS", name); }
  catch (error) { console.log("FAIL", name, "-", error.message); process.exitCode = 1; }
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ci-direct-"));
fs.writeFileSync(path.join(tmp, "firebase-stub.js"), `
export const initializeApp = () => ({ name: "codeinit" });
export const getApps = () => [];
export const getApp = () => ({ name: "codeinit" });
export const getAuth = (app) => ({ app });
export const onAuthStateChanged = (auth, cb) => { globalThis.__directAuthCallback = cb; };
`);

const source = fs.readFileSync(path.join(REPO, "jupyterlite/lab/codeinit-direct.js"), "utf8")
  .replace(/from "https:\/\/www\.gstatic\.com\/firebasejs\/[^\"]+"/g, 'from "./firebase-stub.js"')
  .replace('from "../../dashboard/jupyter/kernel-bridge.js"', 'from "./kernel-bridge.js"');
fs.copyFileSync(path.join(REPO, "dashboard/jupyter/kernel-bridge.js"), path.join(tmp, "kernel-bridge.js"));
const modulePath = path.join(tmp, "codeinit-direct.js");
fs.writeFileSync(modulePath, source);

Object.defineProperty(globalThis, "window", { configurable: true, value: globalThis });
Object.defineProperty(globalThis, "self", { configurable: true, value: globalThis });
Object.defineProperty(globalThis, "top", { configurable: true, value: globalThis });
Object.defineProperty(globalThis, "location", { configurable: true, value: { search: "?api=veera" } });
globalThis.btoa = (value) => Buffer.from(value, "binary").toString("base64");

const intervalCallbacks = [];
globalThis.setInterval = (callback, delay) => {
  intervalCallbacks.push({ callback, delay });
  return intervalCallbacks.length;
};

let models = [{ id: "kernel-1", name: "python" }];
const runningChanged = {
  handlers: [],
  connect(handler) { this.handlers.push(handler); },
  fire() { this.handlers.forEach((handler) => handler()); },
};
const executed = [];
const disposed = [];
const kernels = {
  running: () => models,
  runningChanged,
  connectTo: ({ model }) => ({
    requestExecute(message) {
      executed.push({ kernel: model.id, ...message });
      return { done: Promise.resolve() };
    },
    dispose() { disposed.push(model.id); },
  }),
};
globalThis.jupyterapp = { serviceManager: { kernels }, restored: Promise.resolve() };

const shim = fs.readFileSync(path.join(REPO, "dashboard/jupyter/codeinit_ai.py"), "utf8");
const fetched = [];
globalThis.fetch = async (url) => {
  fetched.push(String(url));
  return { ok: true, status: 200, text: async () => shim };
};

const direct = await import(pathToFileURL(modulePath).href);
const waitUntil = async (predicate, label) => {
  for (let i = 0; i < 50; i++) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  throw new Error(`timed out waiting for ${label}`);
};

await t("validates API tags from the direct Jupyter URL", async () => {
  assert.equal(direct.connectionTagFromUrl({ search: "" }), "veera", "missing tag uses the default");
  assert.equal(direct.connectionTagFromUrl({ search: "?api=vardan" }), "vardan");
  assert.equal(direct.connectionTagFromUrl({ search: "?api=veera" }), "veera");
  assert.equal(direct.connectionTagFromUrl({ search: "?api=ABI" }), "abi", "tag matching is case-insensitive");
  assert.throws(() => direct.connectionTagFromUrl({ search: "?api=unknown" }), /vardan, veera, abi/);
  assert.throws(() => direct.buildKernelBootstrap(shim, "token", "unknown"), /Invalid/);
});

await t("starts only as a top-level standalone page", async () => {
  assert.equal(direct.isStandalonePage({ top: 1, self: 1 }), true);
  assert.equal(direct.isStandalonePage({ top: 1, self: 2 }), false);
  assert.equal(typeof globalThis.__directAuthCallback, "function", "Firebase auth listener registered");
  assert.equal(executed.length, 0, "no kernel receives code before authentication");
});

let token = "firebase-token-1";
const tokenRefreshFlags = [];
const user = {
  uid: "user-1",
  async getIdToken(forceRefresh) {
    tokenRefreshFlags.push(Boolean(forceRefresh));
    return token;
  },
};
globalThis.__directAuthCallback(user);
await waitUntil(() => executed.length === 1, "initial kernel injection");

await t("silently injects the authenticated shim into the current kernel", async () => {
  const run = executed[0];
  assert.equal(run.kernel, "kernel-1");
  assert.equal(run.silent, true);
  assert.equal(run.store_history, false);
  assert.equal(run.stop_on_error, false);
  assert.match(run.code, /_sys\.modules\["codeinit_ai"\] = _mod/);
  assert.match(run.code, /_mod\.set_default_connection_tag\("veera"\)/);
  assert.match(run.code, /_mod\.connect\("firebase-token-1"\)/);
  assert.match(run.code, /_sys\.modules\.get\("codeinit_ai"\)/, "updates an existing module in place");
  const encoded = run.code.match(/_b64\.b64decode\("([^\"]+)"\)/)[1];
  assert.equal(Buffer.from(encoded, "base64").toString("utf8"), shim);
  assert.deepEqual(disposed, ["kernel-1"], "temporary kernel connection is disposed");
  assert.equal(fetched.length, 1, "shim is loaded once");
  assert.equal(globalThis.__codeInitDirect.state, "ready");
  assert.ok(!JSON.stringify(globalThis.__codeInitDirect).includes("firebase-token"), "diagnostics expose no token");
});

await t("does not inject the same kernel twice for an ordinary running change", async () => {
  runningChanged.fire();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(executed.length, 1);
});

await t("automatically injects a newly started kernel", async () => {
  models = [{ id: "kernel-2", name: "python" }];
  runningChanged.fire();
  await waitUntil(() => executed.length === 2, "new kernel injection");
  assert.equal(executed.at(-1).kernel, "kernel-2");
  assert.match(executed.at(-1).code, /firebase-token-1/);
});

await t("refreshes authentication and reconnects the active kernel", async () => {
  assert.equal(intervalCallbacks.length, 1, "one refresh timer is installed");
  assert.equal(intervalCallbacks[0].delay, 30 * 60 * 1000);
  token = "firebase-token-2";
  intervalCallbacks[0].callback();
  await waitUntil(() => executed.length === 3, "token refresh injection");
  assert.equal(tokenRefreshFlags.at(-1), true, "Firebase token is force-refreshed");
  assert.equal(executed.at(-1).kernel, "kernel-2");
  assert.match(executed.at(-1).code, /firebase-token-2/);
  assert.equal(fetched.length, 1, "cached shim source is reused");
});

await t("reports signed-out state without injecting", async () => {
  const before = executed.length;
  globalThis.__directAuthCallback(null);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(executed.length, before);
  assert.equal(globalThis.__codeInitDirect.state, "signed-out");
});

await t("direct lab HTML and config load the integration", async () => {
  const html = fs.readFileSync(path.join(REPO, "jupyterlite/lab/index.html"), "utf8");
  const config = JSON.parse(fs.readFileSync(path.join(REPO, "jupyterlite/jupyter-lite.json"), "utf8"));
  assert.match(html, /<script type="module" src="\.\/codeinit-direct\.js"><\/script>/);
  assert.equal(config["jupyter-config-data"].exposeAppInBrowser, "true");
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} direct Jupyter checks passed`);
process.exit(process.exitCode || 0);
