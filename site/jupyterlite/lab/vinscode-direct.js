// Vins Code integration for the standalone /jupyterlite/lab/ page.
// The dashboard wrapper has its own helper, so this module intentionally runs only at top level.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { LOCAL_IMPORTS_PY, watchDocumentKernels } from "../../dashboard/jupyter/kernel-bridge.js";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAIJgNt0nogwrrZMXCikLxmxH-w5NA-eA4",
  authDomain: "vins-code.firebaseapp.com",
  projectId: "vins-code",
  storageBucket: "vins-code.firebasestorage.app",
  messagingSenderId: "581062302779",
  appId: "1:581062302779:web:c3ab1f51c0e3d04d95d01e",
  measurementId: "G-0DBVT391NB",
};
const SHIM_URL = new URL("../../dashboard/jupyter/vinscode_ai.py", import.meta.url);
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
  window.__vinsCodeDirect = { state, detail, updatedAt: Date.now() };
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
  if (!CONNECTION_TAGS.includes(connectionTag)) throw new Error("Invalid Vins Code connection tag.");
  const encoded = btoa(unescape(encodeURIComponent(source)));
  return [
    "import base64 as _b64, sys as _sys, types as _types",
    `_src = _b64.b64decode("${encoded}").decode("utf-8")`,
    '_mod = _sys.modules.get("vinscode_ai") or _types.ModuleType("vinscode_ai")',
    '_mod.__file__ = "vinscode_ai.py"',
    'exec(compile(_src, "vinscode_ai.py", "exec"), _mod.__dict__)',
    '_sys.modules["vinscode_ai"] = _mod',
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
      if (!response.ok) throw new Error(`Could not load Vins Code integration (${response.status}).`);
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
// plus the Vins Code AI shim when signed in.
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

export async function startDirectVinsCode() {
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
        publishState("signed-out", "Sign in to Vins Code, then reload this page.");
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
  startDirectVinsCode().catch(() => {});
}
