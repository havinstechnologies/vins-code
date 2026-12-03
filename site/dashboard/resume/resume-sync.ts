// AI Resume Builder: keeps every resume in the signed-in Code Init account (Firestore).
//
// The editor (/ai-resume/, same origin) works on localStorage. This script:
//   1. loads the account's resumes + settings into localStorage before the editor opens,
//   2. watches the editor's localStorage writes ("storage" events) and saves changes to the account,
//   3. when the page is left, saves once more and wipes the browser copy, so the account is the only copy kept.
// Firestore: users/{uid}/resumes/{resumeId}  and  users/{uid}/resumeApp/state
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged, connectAuthEmulator } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  getFirestore, connectFirestoreEmulator, collection, doc, getDoc, getDocs, setDoc, deleteDoc, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
  authDomain: "codeinit-bf520.firebaseapp.com",
  projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app",
  messagingSenderId: "85108962011",
  appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
  measurementId: "G-MQR44G1QYQ",
};

const RESUME_KEY = "resume-storage";     // editor's resumes (zustand persist)
const AI_KEY = "ai-config-storage";      // old: AI keys typed by users (removed, AI is built in)
const OWNER_KEY = "ci-resume-owner";     // which account the browser copy belongs to
const MAX_DOC_CHARS = 900000;            // matches firestore.rules
const SAVE_DELAY_MS = 1200;

const frame = document.getElementById("lab-frame");
const badge = document.getElementById("resume-sync");

const setStatus = (state, text) => {
  if (!badge) return;
  badge.dataset.state = state;
  badge.textContent = text;
};

let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
const auth = getAuth(app);
const db = getFirestore(app, "default");
// Local testing only: `firebase emulators:start` (see firebase.json).
if (["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("emulator")) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

const parse = (text) => { try { return text ? JSON.parse(text) : null; } catch { return null; } };

let uid = null;
let started = false;
// What the account currently holds, to send only what changed.
const synced = { resumes: new Map(), state: null };

const resumesRef = () => collection(db, "users", uid, "resumes");
const appDoc = (id) => doc(db, "users", uid, "resumeApp", id);

// Split the editor's saved store into one string per resume + the rest ("state").
function splitResumeStore(text) {
  const stored = parse(text);
  if (!stored || typeof stored !== "object") return null;
  const resumes = new Map();
  for (const [id, resume] of Object.entries(stored.state?.resumes || {})) resumes.set(id, JSON.stringify(resume));
  const rest = { ...stored, state: { ...(stored.state || {}) } };
  delete rest.state.resumes;
  return { resumes, state: JSON.stringify(rest) };
}

async function loadAccount() {
  const [resumeSnap, stateSnap, aiSnap] = await Promise.all([
    getDocs(resumesRef()), getDoc(appDoc("state")), getDoc(appDoc("aiConfig")),
  ]);
  // AI is built in now (Code Init AI): remove any AI keys saved by older versions.
  localStorage.removeItem(AI_KEY);
  if (aiSnap.exists()) deleteDoc(appDoc("aiConfig")).catch(() => {});
  const accountHasData = !resumeSnap.empty || stateSnap.exists();
  const owner = localStorage.getItem(OWNER_KEY);

  if (!accountHasData) {
    if (owner && owner !== uid) {
      // Browser copy belongs to another account: never mix it into this one.
      localStorage.removeItem(RESUME_KEY);
    }
    localStorage.setItem(OWNER_KEY, uid);
    // First visit: anything already in this browser (from this account) is uploaded by the first save.
    return;
  }

  // The account is the source of truth: rebuild the editor's storage from it.
  const resumes = {};
  resumeSnap.forEach((d) => {
    const value = d.data().data;
    const resume = parse(value);
    if (resume) { resumes[d.id] = resume; synced.resumes.set(d.id, value); }
  });
  const state = parse(stateSnap.exists() ? stateSnap.data().data : null) || { state: {}, version: 0 };
  synced.state = stateSnap.exists() ? stateSnap.data().data : null;
  state.state = { ...(state.state || {}), resumes };
  if (state.state.activeResumeId && !resumes[state.state.activeResumeId]) state.state.activeResumeId = null;
  localStorage.setItem(RESUME_KEY, JSON.stringify(state));

  localStorage.setItem(OWNER_KEY, uid);
}

let saveTimer = null;
let saving = null;
let dirty = false;

function scheduleSave() {
  dirty = true;
  setStatus("saving", "Saving…");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, SAVE_DELAY_MS);
}

async function saveNow(text = null) {
  clearTimeout(saveTimer);
  if (!uid || !dirty) return;
  if (saving) { await saving; return saveNow(text); }
  dirty = false;
  saving = (async () => {
    const writes = [];
    let tooLarge = null;

    const split = splitResumeStore(text ?? localStorage.getItem(RESUME_KEY));
    if (split) {
      for (const [id, value] of split.resumes) {
        if (synced.resumes.get(id) === value) continue;
        if (value.length > MAX_DOC_CHARS) { tooLarge = parse(value)?.title || id; continue; }
        const title = String(parse(value)?.title || "Resume").slice(0, 200);
        writes.push(setDoc(doc(resumesRef(), id), { title, data: value, updatedAt: serverTimestamp() })
          .then(() => synced.resumes.set(id, value)));
      }
      for (const id of [...synced.resumes.keys()]) {
        if (!split.resumes.has(id)) writes.push(deleteDoc(doc(resumesRef(), id)).then(() => synced.resumes.delete(id)));
      }
      if (split.state !== synced.state) {
        writes.push(setDoc(appDoc("state"), { data: split.state, updatedAt: serverTimestamp() })
          .then(() => { synced.state = split.state; }));
      }
    }


    const results = await Promise.allSettled(writes);
    const failed = results.find((r) => r.status === "rejected");
    if (failed) {
      console.error("AI Resume: could not save to your account", failed.reason);
      dirty = true;
      setStatus("error", "Couldn't save to your account. Retrying…");
      saveTimer = setTimeout(saveNow, 5000);
    } else if (tooLarge) {
      setStatus("error", `"${tooLarge}" is too large to save (try a smaller photo).`);
    } else if (!dirty) {
      setStatus("saved", "Saved to your account");
    }
  })();
  try { await saving; } finally { saving = null; }
}

// The editor (another document on this origin) writes localStorage -> "storage" event here.
window.addEventListener("storage", (event) => {
  if (!started || event.key !== RESUME_KEY) return;
  scheduleSave();
});
// Save straight away when the tab is hidden or closed. Leaving the page also wipes the editor's browser copy
// (it is rebuilt from the account next time).
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveNow(); });
window.addEventListener("pagehide", () => {
  if (!started) return;
  const text = localStorage.getItem(RESUME_KEY);
  dirty = true;
  saveNow(text);
  for (const key of [RESUME_KEY, OWNER_KEY]) localStorage.removeItem(key);
});

onAuthStateChanged(auth, async (user) => {
  if (!user || started) return; // signed-out users are sent to login by dashboard.js
  uid = user.uid;
  // Code Init AI: the editor asks for the current login token to sign its AI requests
  // (checked by the codeinit-genai Worker; the AI keys stay on the server).
  window.codeinitGetIdToken = (forceRefresh = false) => {
    if (!auth.currentUser) return Promise.reject(new Error("Please sign in again."));
    return auth.currentUser.getIdToken(forceRefresh);
  };
  try {
    await loadAccount();
  } catch (error) {
    console.error("AI Resume: could not load your resumes", error);
    setStatus("error", "Couldn't load your resumes. Refresh to try again.");
    return; // don't open the editor on a stale copy
  }
  started = true;
  frame.src = frame.dataset.src;
  setStatus("saved", "Saved to your account");
  // Upload anything that is only in this browser so far (first visit).
  dirty = true;
  saveNow();
});
