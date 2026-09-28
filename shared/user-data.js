// Per-account data for CodeInit.
// Everything is stored in Firestore and in the gs://codeinit-bf520.firebasestorage.app
// bucket under the signed-in user's own folder: users/{uid}/...
// The security rules (firestore.rules, storage.rules) only let an account reach its own folder.
// Nothing is kept in the browser: the Firestore SDK uses its default in-memory cache.
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import {
  getStorage,
  ref,
  uploadString,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-storage.js";

export const STORAGE_BUCKET = "gs://codeinit-bf520.firebasestorage.app";
// The project's Firestore database is named "default" (not the usual "(default)").
export const FIRESTORE_DATABASE = "default";
export const NOTE_MAX_LENGTH = 400;
export const LEARNING_PATH_KEYS = ["generative-ai", "agentic-ai", "fde"];

const pad = (value, size = 2) => String(value).padStart(size, "0");

// Local calendar date of the login, e.g. 2026-09-28.
export const dateKey = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// Time-based file name for a login record, e.g. 15-11-31-324.json.
const timeKey = (date) =>
  `${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}`;

export const displayNameFor = (user) => {
  const email = user?.email || "";
  const rawName = user?.displayName?.trim() || email.split("@")[0] || "Engineer";
  return rawName
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .slice(0, 120);
};

const userAgent = () => (globalThis.navigator?.userAgent || "unknown").slice(0, 300);

export const createUserData = (app, user) => {
  if (!user?.uid || !user.email) throw new Error("A signed-in account with an email is required.");

  const db = getFirestore(app, FIRESTORE_DATABASE);
  const storage = getStorage(app, STORAGE_BUCKET);
  const { uid, email } = user;
  const name = displayNameFor(user);
  const userDoc = doc(db, "users", uid);
  const noteDoc = doc(userDoc, "notes", "quick");
  const identity = () => ({ email, name, updatedAt: serverTimestamp() });

  return {
    uid,
    email,
    name,

    // Called once per sign-in: updates the profile, adds a dated login record in Firestore,
    // and writes a matching JSON file to users/{uid}/logins/{YYYY-MM-DD}/ in Storage.
    async recordLogin({ rememberSession } = {}) {
      const now = new Date();
      const date = dateKey(now);
      const agent = userAgent();
      const profile = { ...identity(), lastLoginAt: serverTimestamp(), lastLoginDate: date };
      if (typeof rememberSession === "boolean") profile.rememberSession = rememberSession;

      await setDoc(userDoc, profile, { merge: true });
      await addDoc(collection(userDoc, "logins"), { at: serverTimestamp(), date, email, userAgent: agent });

      const record = JSON.stringify({
        uid,
        email,
        name,
        date,
        loggedInAt: now.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown",
        userAgent: agent,
      });
      await uploadString(
        ref(storage, `users/${uid}/logins/${date}/${timeKey(now)}.json`),
        record,
        "raw",
        { contentType: "application/json" },
      );
      return { date };
    },

    // Reads this account's profile, quick note, and most recent sign-ins.
    async load({ loginCount = 5 } = {}) {
      const [profileSnap, noteSnap, loginSnap] = await Promise.all([
        getDoc(userDoc),
        getDoc(noteDoc),
        getDocs(query(collection(userDoc, "logins"), orderBy("at", "desc"), limit(loginCount))),
      ]);
      const profile = profileSnap.exists() ? profileSnap.data() : {};
      const activeLearningPath = LEARNING_PATH_KEYS.includes(profile.activeLearningPath)
        ? profile.activeLearningPath
        : null;
      return {
        activeLearningPath,
        lastLoginDate: profile.lastLoginDate || null,
        note: noteSnap.exists() ? String(noteSnap.data().text || "") : "",
        noteExists: noteSnap.exists(),
        logins: loginSnap.docs.map((entry) => {
          const data = entry.data();
          return { id: entry.id, date: data.date, at: data.at?.toDate?.() || null };
        }),
      };
    },

    async saveFocus(pathKey) {
      if (!LEARNING_PATH_KEYS.includes(pathKey)) throw new Error("Unknown learning path.");
      await setDoc(userDoc, { ...identity(), activeLearningPath: pathKey }, { merge: true });
    },

    // Saves the note in Firestore and keeps a text copy at users/{uid}/notes/quick-note.txt.
    async saveNote(text) {
      const value = String(text || "").slice(0, NOTE_MAX_LENGTH);
      await setDoc(noteDoc, { text: value, updatedAt: serverTimestamp() });
      await uploadString(
        ref(storage, `users/${uid}/notes/quick-note.txt`),
        value,
        "raw",
        { contentType: "text/plain;charset=utf-8" },
      );
    },
  };
};

// Old versions of the site kept a few values in this browser's localStorage.
// Read them once so they can be moved into the account, then delete them.
const LEGACY_KEYS = {
  focus: "codeInitActiveLearningPath",
  note: "codeInitQuickNote",
  remember: "codeInitRememberSession",
};

export const takeLegacyLocalData = () => {
  const result = { focus: null, note: null };
  try {
    const storage = globalThis.localStorage;
    if (!storage) return result;
    const focus = storage.getItem(LEGACY_KEYS.focus);
    const note = storage.getItem(LEGACY_KEYS.note);
    if (LEARNING_PATH_KEYS.includes(focus)) result.focus = focus;
    if (note) result.note = note.slice(0, NOTE_MAX_LENGTH);
    Object.values(LEGACY_KEYS).forEach((key) => storage.removeItem(key));
  } catch {
    // Browser storage may be blocked; there is nothing to move in that case.
  }
  return result;
};

export const withTimeout = (promise, ms) =>
  Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error("timeout")), ms);
    }),
  ]);
