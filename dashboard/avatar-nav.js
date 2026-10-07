// Shows the account's photo (or its cartoon avatar) in the header profile button and menu,
// and adds a "View profile" link to the profile menu. Loaded on every dashboard page.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { cartoonAvatarURL } from "../shared/avatar.js";
import { cachedAvatar, loadAvatar } from "../shared/avatar-store.js";

const firebaseConfig = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
  authDomain: "codeinit-bf520.firebaseapp.com",
  projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app",
  messagingSenderId: "85108962011",
  appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
  measurementId: "G-MQR44G1QYQ",
};
const profileUrl = new URL("./profile/", import.meta.url).href;

const paint = (user, config) => {
  // A saved cartoon wins over the account photo.
  const photo = !config && user.photoURL && /^https:\/\//.test(user.photoURL) ? user.photoURL : null;
  const url = cartoonAvatarURL(user.uid, config);
  ["user-avatar", "profile-panel-avatar"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    // Background image so dashboard.js can keep writing initials into the element without removing it.
    el.style.backgroundImage = photo ? `url("${photo}"), url("${url}")` : `url("${url}")`;
    el.classList.add("has-avatar");
  });
  const panel = document.getElementById("profile-panel");
  if (panel && !panel.querySelector(".profile-view-link")) {
    const a = document.createElement("a");
    a.className = "profile-view-link";
    a.href = profileUrl;
    a.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>View profile</span>';
    const logout = panel.querySelector("#logout");
    logout ? logout.before(a) : panel.append(a);
  }
};

let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
const whenHeader = (fn) => {
  // The header is drawn by dashboard.js; wait for it if needed.
  if (document.getElementById("user-avatar")) { fn(); return; }
  const mo = new MutationObserver(() => { if (document.getElementById("user-avatar")) { mo.disconnect(); fn(); } });
  mo.observe(document.body, { childList: true, subtree: true });
};

onAuthStateChanged(getAuth(app), async (user) => {
  if (!user) return;
  whenHeader(() => paint(user, cachedAvatar(user.uid)));        // instant, from this browser's cache
  const saved = await loadAvatar(getFirestore(app, "default"), user.uid);
  whenHeader(() => paint(user, saved));
  window.addEventListener("avatar:changed", (e) => { if (e.detail.uid === user.uid) paint(user, e.detail.config); });
});
