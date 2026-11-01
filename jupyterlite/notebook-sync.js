// Keeps the learner's Jupyter notebooks and files on their Code Init account: users/{uid}/notebooks/{fileId}.
// JupyterLite is configured to keep files in memory only (jupyter-lite.json: contentsStorageDrivers), so nothing
// stays in the browser. This module, loaded on every JupyterLite page:
//   1. restores the account's files into JupyterLite when the page opens,
//   2. saves every save / new file / rename / delete back to the account straight away,
//   3. once, moves files an older version left in this browser's storage (IndexedDB) to the account, then deletes them.
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, collection, doc, getDocs, setDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseApp, DB_NAME } from "../dashboard/notes/notes-shared.js";

const MAX_CONTENT = 900000;   // characters per file (Firestore documents are limited to 1 MiB)
const APP_WAIT_MS = 60000;

const app = firebaseApp();
const db = getFirestore(app, DB_NAME);
const signedIn = new Promise((resolve) => {
  const stop = onAuthStateChanged(getAuth(app), (user) => { if (user) { stop(); resolve(user); } });
});

function publish(state, detail = "") { window.__codeInitNotebooks = { state, detail, at: Date.now() }; }

async function waitForApp() {
  const start = Date.now();
  while (Date.now() - start < APP_WAIT_MS) {
    const lab = window.jupyterapp;
    if (lab?.serviceManager?.contents) { await lab.serviceManager.ready; return lab; }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("JupyterLite did not start");
}

// Same path -> same document id.
async function fileId(path) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(path)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function serialise(model) {
  if (model.type === "directory") return "";
  if (model.type === "notebook") {
    const nb = typeof model.content === "string" ? JSON.parse(model.content) : model.content;
    let text = JSON.stringify(nb);
    if (text.length > MAX_CONTENT && Array.isArray(nb?.cells)) {
      // Too big with outputs (usually images): keep the code and drop the outputs.
      text = JSON.stringify({ ...nb, cells: nb.cells.map((c) => (c.cell_type === "code" ? { ...c, outputs: [], execution_count: null } : c)) });
    }
    return text;
  }
  return typeof model.content === "string" ? model.content : JSON.stringify(model.content ?? "");
}

function parse(d) {
  if (d.type === "directory") return { type: "directory" };
  if (d.type === "notebook") return { type: "notebook", format: "json", content: JSON.parse(d.content) };
  return { type: "file", format: d.format || "text", content: d.content };
}

async function start() {
  const user = await signedIn;
  const lab = await waitForApp();
  const contents = lab.serviceManager.contents;
  const col = collection(db, "users", user.uid, "notebooks");
  const remote = new Map();   // path -> document id
  let quiet = false;          // true while restoring, so restored files aren't uploaded again

  async function upload(model) {
    if (!model?.path) return;
    const content = serialise(model);
    if (content.length > MAX_CONTENT) { publish("too-large", model.path); console.warn(`Not saved to your account (over ${MAX_CONTENT} characters): ${model.path}`); return; }
    const id = await fileId(model.path);
    await setDoc(doc(col, id), { path: model.path.slice(0, 300), type: model.type, format: model.format || "", content, updatedAt: serverTimestamp() });
    remote.set(model.path, id);
  }
  async function uploadTree(path) {
    const model = await contents.get(path, { content: true });
    await upload(model);
    if (model.type === "directory") for (const child of model.content || []) await uploadTree(child.path);
  }
  async function forget(path) {
    for (const [p, id] of [...remote]) {
      if (p === path || p.startsWith(`${path}/`)) { remote.delete(p); await deleteDoc(doc(col, id)); }
    }
  }

  // 1. Restore from the account (parents before children).
  publish("restoring");
  const snap = await getDocs(col);
  const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.path.split("/").length - b.path.split("/").length);
  quiet = true;
  for (const d of docs) {
    remote.set(d.path, d.id);
    try { await contents.save(d.path, parse(d)); } catch (err) { console.error("Could not restore", d.path, err); }
  }
  quiet = false;

  // 2. Save changes as they happen.
  let queue = Promise.resolve();   // changes are saved one after another, in the order they happened
  contents.fileChanged.connect((_, change) => {
    if (quiet) return;
    const run = async () => {
      if (change.type === "save" || change.type === "new") await uploadTree(change.newValue.path);
      else if (change.type === "rename") { await forget(change.oldValue.path); await uploadTree(change.newValue.path); }
      else if (change.type === "delete") await forget(change.oldValue.path);
      publish("saved", change.newValue?.path || change.oldValue?.path || "");
    };
    queue = queue.then(run).catch((err) => { publish("error", err.message); console.error(err); });
  });

  // 3. Move files an older version kept in this browser to the account, then delete them from the browser.
  await moveBrowserFiles(contents, remote, upload).catch((err) => console.error(err));
  publish("ready", `${remote.size} file${remote.size === 1 ? "" : "s"}`);
}

async function moveBrowserFiles(contents, remote, upload) {
  if (!indexedDB.databases) return;
  const names = (await indexedDB.databases()).map((d) => d.name).filter((n) => n?.startsWith("JupyterLite Storage"));
  for (const name of names) {
    const files = await new Promise((resolve) => {
      const open = indexedDB.open(name);
      open.onerror = () => resolve([]);
      open.onsuccess = () => {
        const idb = open.result;
        if (!idb.objectStoreNames.contains("files")) { idb.close(); resolve([]); return; }
        const req = idb.transaction("files").objectStore("files").getAll();
        req.onsuccess = () => { idb.close(); resolve(req.result || []); };
        req.onerror = () => { idb.close(); resolve([]); };
      };
    });
    files.sort((a, b) => String(a?.path).split("/").length - String(b?.path).split("/").length);
    for (const model of files) {
      if (!model?.path || remote.has(model.path)) continue;
      await upload(model);
      try { await contents.save(model.path, parse({ ...model, content: serialise(model) })); } catch { /* shown after a refresh */ }
    }
    await new Promise((resolve) => { const del = indexedDB.deleteDatabase(name); del.onsuccess = del.onerror = del.onblocked = () => resolve(); });
  }
}

start().catch((err) => { publish("error", err.message); console.error(err); });
