// Saved avatar choices: Firestore avatars/{uid} (anyone signed in can read, only the owner can write).
// Holds small numbers only (which skin, hair, eyes, ... option), never a photo or personal data.
import {
  doc, getDoc, setDoc, getDocs, collection, query, limit, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { cleanConfig } from "./avatar.js";

const cacheKey = (uid) => `ci-avatar:${uid}`;

export const cachedAvatar = (uid) => {
  try { const v = JSON.parse(localStorage.getItem(cacheKey(uid)) || "null"); return v ? cleanConfig(v) : null; } catch { return null; }
};
const remember = (uid, cfg) => {
  try { cfg ? localStorage.setItem(cacheKey(uid), JSON.stringify(cfg)) : localStorage.removeItem(cacheKey(uid)); } catch { /* storage full or blocked */ }
};

export async function loadAvatar(db, uid) {
  try {
    const snap = await getDoc(doc(db, "avatars", uid));
    const cfg = snap.exists() ? cleanConfig(snap.data()) : null;
    remember(uid, cfg);
    return cfg;
  } catch (error) {
    console.warn("avatar:", error.code || error);
    return cachedAvatar(uid);
  }
}

export async function loadAllAvatars(db) {
  const map = new Map();
  try {
    const snap = await getDocs(query(collection(db, "avatars"), limit(1000)));
    snap.forEach((d) => map.set(d.id, cleanConfig(d.data())));
  } catch (error) { console.warn("avatars:", error.code || error); }
  return map;
}

export async function saveAvatar(db, uid, cfg) {
  const clean = cleanConfig(cfg);
  await setDoc(doc(db, "avatars", uid), { ...clean, updatedAt: serverTimestamp() });
  remember(uid, clean);
  window.dispatchEvent(new CustomEvent("avatar:changed", { detail: { uid, config: clean } }));
  return clean;
}
