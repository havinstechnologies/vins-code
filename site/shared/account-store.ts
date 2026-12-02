// Settings and work in progress, saved on the learner's account (never in the browser):
//   users/{uid}/prefs/{name}   one JSON text per tool: "ui" (theme, hints), "voice", "jupyter", "genai", "apis",
//                              "interview", "notes", "test"
//   users/{uid}/drafts/{key}   code drafts
// prefs(name) loads once per page and is shared by every caller; setPrefs(name, patch) merges and saves
// (debounced). Anything an older version left in this browser is moved to the account once, then deleted:
// pass its localStorage/sessionStorage keys as `legacy` (key -> field; JSON lists/objects are parsed, other values stay text).
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseApp, DB_NAME } from "../dashboard/notes/notes-shared.js";

const app = firebaseApp();
const db = getFirestore(app, DB_NAME);
export const accountUser = new Promise<any>((resolve) => {
  const stop = onAuthStateChanged(getAuth(app), (user) => { if (user) { stop(); resolve(user); } });
});

const loaded = new Map();   // name -> Promise<object>
const timers = new Map();
const SAVE_MS = 600;

function takeLegacy(legacy) {
  const out: Record<string, any> = {};
  for (const [key, field] of Object.entries<string>(legacy || {})) {
    for (const area of [globalThis.localStorage, globalThis.sessionStorage]) {
      let raw = null;
      try { raw = area?.getItem(key); } catch { /* storage blocked */ }
      if (raw == null) continue;
      if (!(field in out)) {
        // Lists and objects were saved as JSON; anything else (e.g. "1.2", "light") stays text, as the page used it.
        try { out[field] = /^\s*[[{]/.test(raw) ? JSON.parse(raw) : raw; } catch { out[field] = raw; }
      }
      try { area.removeItem(key); } catch { /* storage blocked */ }
    }
  }
  return out;
}

/** The saved settings for one tool (an object; {} when nothing is saved yet). */
export function prefs(name, legacy?) {
  if (!loaded.has(name)) {
    loaded.set(name, (async () => {
      const user = await accountUser;
      const snap = await getDoc(doc(db, "users", user.uid, "prefs", name));
      let data = {};
      try { data = snap.exists() ? JSON.parse(snap.data().data || "{}") : {}; } catch { data = {}; }
      const old = takeLegacy(legacy);
      const moved = Object.keys(old).filter((k) => !(k in data));
      if (moved.length) {
        for (const k of moved) data[k] = old[k];
        await write(user, name, data);
      }
      return data;
    })().catch((err) => { console.error(err); loaded.delete(name); return {}; }));
  }
  return loaded.get(name);
}

function write(user, name, data) {
  return setDoc(doc(db, "users", user.uid, "prefs", name), { data: JSON.stringify(data), updatedAt: serverTimestamp() });
}

/** Merges `patch` into a tool's settings and saves it to the account shortly after (null deletes a field). */
export async function setPrefs(name, patch) {
  const data = await prefs(name);
  for (const [k, v] of Object.entries(patch)) { if (v == null) delete data[k]; else data[k] = v; }
  clearTimeout(timers.get(name)?.id);
  return new Promise<void>((resolve) => {
    const run = async () => {
      timers.delete(name);
      try { await write(await accountUser, name, data); } catch (err) { console.error(err); }
      resolve();
    };
    timers.set(name, { id: setTimeout(run, SAVE_MS), run });
  });
}

// ---------- code drafts ----------
const draftId = (key) => String(key).replace(/[^A-Za-z0-9_.:-]/g, "_").slice(0, 120);
/** A saved code draft, or null. */
export async function getDraft(key, legacyKey?) {
  const user = await accountUser;
  const ref = doc(db, "users", user.uid, "drafts", draftId(key));
  const snap = await getDoc(ref);
  if (snap.exists()) return String(snap.data().code ?? "");
  const old = legacyKey ? takeLegacy({ [legacyKey]: "code" }).code : undefined;
  if (typeof old === "string" && old) { await setDoc(ref, { code: old.slice(0, 50000), updatedAt: serverTimestamp() }); return old; }
  return null;
}
const draftTimers = new Map();
/** Saves a code draft shortly after the last change; null/"" deletes it. */
export function saveDraft(key, code) {
  clearTimeout(draftTimers.get(key)?.id);
  const run = async () => {
    draftTimers.delete(key);
    try {
      const user = await accountUser;
      const ref = doc(db, "users", user.uid, "drafts", draftId(key));
      if (code == null || code === "") await deleteDoc(ref);
      else await setDoc(ref, { code: String(code).slice(0, 50000), updatedAt: serverTimestamp() });
    } catch (err) { console.error(err); }
  };
  draftTimers.set(key, { id: setTimeout(run, 800), run });
}

// Leaving the page: send anything still waiting instead of dropping it.
addEventListener("pagehide", () => {
  for (const map of [timers, draftTimers]) for (const t of [...map.values()]) { clearTimeout(t.id); t.run(); }
});
