// Code Init integration for the standalone /jupyterlite/lab/ page.
// The dashboard wrapper has its own helper, so this module intentionally runs only at top level.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { LOCAL_IMPORTS_PY, watchDocumentKernels } from "../../dashboard/jupyter/kernel-bridge.js";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
  authDomain: "codeinit-bf520.firebaseapp.com",
  projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app",
  messagingSenderId: "85108962011",
  appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
  measurementId: "G-MQR44G1QYQ",
};
const SHIM_URL = new URL("../../dashboard/jupyter/codeinit_ai.py", import.meta.url);
const APP_WAIT_MS = 60_000;
const APP_POLL_MS = 100;
const TOKEN_REFRESH_MS = 30 * 60 * 1000;
const CONNECTION_TAGS = ["vardan", "veera", "abi"];
const DEFAULT_CONNECTION_TAG = "veera";

let currentUser = null;
let selectedConnectionTag = DEFAULT_CONNECTION_TAG;
let shimPromise = null;
let startPromise = null;
let watchedKernels = null;
let refreshTimer = 0;
const injectedKernels = new Set();
const pendingKernels = new Map();

function publishState(state, detail = "") {
  // Deliberately exposes diagnostics only—never an auth token or provider key.
  window.__codeInitDirect = { state, detail, updatedAt: Date.now() };
}

export function isStandalonePage(target = window) {
  try { return target.top === target.self; } catch { return false; }
}

export function connectionTagFromUrl(locationLike = window.location) {
  const raw = new URLSearchParams(locationLike?.search || "").get("api");
  if (!raw) return DEFAULT_CONNECTION_TAG;
  const tag = raw.trim().toLowerCase();
  if (!CONNECTION_TAGS.includes(tag)) {
    throw new Error(`Unknown API tag "${raw}". Use one of: ${CONNECTION_TAGS.join(", ")}.`);
  }
  return tag;
}

export function buildKernelBootstrap(source, token, connectionTag = DEFAULT_CONNECTION_TAG) {
  if (!CONNECTION_TAGS.includes(connectionTag)) throw new Error("Invalid Code Init connection tag.");
  const encoded = btoa(unescape(encodeURIComponent(source)));
  return [
    "import base64 as _b64, sys as _sys, types as _types",
    `_src = _b64.b64decode("${encoded}").decode("utf-8")`,
    '_mod = _sys.modules.get("codeinit_ai") or _types.ModuleType("codeinit_ai")',
    '_mod.__file__ = "codeinit_ai.py"',
    'exec(compile(_src, "codeinit_ai.py", "exec"), _mod.__dict__)',
    '_sys.modules["codeinit_ai"] = _mod',
    `_mod.set_default_connection_tag(${JSON.stringify(connectionTag)})`,
    `_mod.connect(${JSON.stringify(token)})`,
    "del _b64, _sys, _types, _src, _mod",
  ].join("\n");
}

export async function waitForJupyterApp({ timeout = APP_WAIT_MS, poll = APP_POLL_MS } = {}) {
  const deadline = Date.now() + timeout;
  while (Date.now() <= deadline) {
    if (window.jupyterapp?.serviceManager?.kernels) return window.jupyterapp;
    await new Promise((resolve) => setTimeout(resolve, poll));
  }
  throw new Error("JupyterLite application did not become ready.");
}

async function shimSource() {
  if (!shimPromise) {
    shimPromise = fetch(SHIM_URL).then(async (response) => {
      if (!response.ok) throw new Error(`Could not load Code Init integration (${response.status}).`);
      return response.text();
    }).catch((error) => {
      shimPromise = null;
      throw error;
    });
  }
  return shimPromise;
}

async function injectKernel(kernels, model, token, force = false) {
  if (!force && injectedKernels.has(model.id)) return false;
  if (pendingKernels.has(model.id)) return pendingKernels.get(model.id);

  const pending = (async () => {
    const connection = kernels.connectTo({ model });
    try {
      const code = buildKernelBootstrap(await shimSource(), token, selectedConnectionTag);
      const future = connection.requestExecute({
        code,
        silent: true,
        store_history: false,
        stop_on_error: false,
      });
      await future.done;
      injectedKernels.add(model.id);
      return true;
    } finally {
      connection.dispose?.();
    }
  })();
  pendingKernels.set(model.id, pending);
  try { return await pending; }
  finally { pendingKernels.delete(model.id); }
}

export async function connectRunningKernels({ forceTokenRefresh = false, forceInjection = false } = {}) {
  if (!currentUser) return false;
  const app = await waitForJupyterApp();
  await app.restored?.catch?.(() => {});
  const kernels = app.serviceManager.kernels;
  const models = [...(kernels.running?.() || [])];
  const activeIds = new Set(models.map((model) => model.id));
  for (const id of injectedKernels) if (!activeIds.has(id)) injectedKernels.delete(id);
  if (!models.length) {
    publishState("waiting-for-kernel");
    return false;
  }

  const token = await currentUser.getIdToken(forceTokenRefresh);
  const results = await Promise.all(models.map((model) => injectKernel(kernels, model, token, forceInjection)));
  publishState("ready", `${selectedConnectionTag} · ${injectedKernels.size} kernel${injectedKernels.size === 1 ? "" : "s"}`);
  return results.some(Boolean);
}

// Every open notebook's kernel (including after a restart): local-file imports always,
// plus the Code Init AI shim when signed in.
let docWatcher = null;
async function prepareDocumentKernel(kernel) {
  let code = LOCAL_IMPORTS_PY;
  if (currentUser) code += `\n${buildKernelBootstrap(await shimSource(), await currentUser.getIdToken(), selectedConnectionTag)}`;
  await kernel.requestExecute({ code, silent: true, store_history: false, stop_on_error: false }).done;
}

function watchKernelChanges(app) {
  const kernels = app.serviceManager.kernels;
  if (watchedKernels === kernels) return;
  watchedKernels = kernels;
  if (!docWatcher && app.shell) docWatcher = watchDocumentKernels(app, prepareDocumentKernel);
  kernels.runningChanged?.connect?.(() => {
    connectRunningKernels().catch((error) => publishState("error", error.message));
  });
}

export async function startDirectCodeInit() {
  if (startPromise) return startPromise;
  startPromise = (async () => {
    selectedConnectionTag = connectionTagFromUrl();
    publishState("starting", `API tag: ${selectedConnectionTag}`);
    const app = await waitForJupyterApp();
    await app.restored?.catch?.(() => {});
    watchKernelChanges(app);

    let firebaseApp;
    try { firebaseApp = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG); }
    catch { firebaseApp = getApp(); }

    onAuthStateChanged(getAuth(firebaseApp), (user) => {
      currentUser = user || null;
      injectedKernels.clear();
      docWatcher?.refresh();
      if (!currentUser) {
        publishState("signed-out", "Sign in to Code Init, then reload this page.");
        return;
      }
      connectRunningKernels().catch((error) => publishState("error", error.message));
    });

    if (!refreshTimer) {
      refreshTimer = setInterval(() => {
        connectRunningKernels({ forceTokenRefresh: true, forceInjection: true })
          .catch((error) => publishState("error", error.message));
        docWatcher?.refresh();
      }, TOKEN_REFRESH_MS);
    }
    return true;
  })().catch((error) => {
    startPromise = null;
    publishState("error", error.message);
    throw error;
  });
  return startPromise;
}

if (isStandalonePage()) {
  startDirectCodeInit().catch(() => {});
}
