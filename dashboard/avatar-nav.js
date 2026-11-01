import "./nav-extra.js";
import "./ux.js";
import "./page-visits.js";
// Shows the account's photo (or its cartoon avatar) in the header profile button and menu,
// and adds a "View profile" link to the profile menu. Loaded on every dashboard page.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { avatarSrc } from "../shared/avatar.js";
import { cachedAvatar, loadAvatar } from "../shared/avatar-store.js";
import { themeReady, saveTheme } from "../shared/account-theme.js";
import { setPrefs } from "../shared/account-store.js";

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
  const url = avatarSrc(user.uid, config, user.photoURL);
  ["user-avatar", "profile-panel-avatar"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    // Background image so dashboard.js can keep writing initials into the element without removing it.
    el.style.backgroundImage = `url("${url}")`;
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
  if (panel && !panel.querySelector(".ci-theme-row")) {
    const row = document.createElement("div");
    row.className = "ci-theme-row";
    row.innerHTML = '<span id="ci-theme-label">Dark theme</span><button class="ci-theme-switch" type="button" role="switch" aria-labelledby="ci-theme-label"><span class="ci-theme-knob" aria-hidden="true"></span></button>';
    const sw = row.querySelector(".ci-theme-switch");
    const sync = () => {
      const light = document.documentElement.dataset.theme === "light";
      sw.setAttribute("aria-checked", String(light));
      row.querySelector("#ci-theme-label").textContent = light ? "Light theme" : "Dark theme";
      sw.firstElementChild.textContent = light ? "☀" : "☾";
    };
    sw.addEventListener("click", (event) => {
      event.stopPropagation(); // keep the profile menu open
      const root = document.documentElement;
      root.classList.add("ci-theme-anim");
      const light = root.dataset.theme !== "light";
      if (light) root.dataset.theme = "light"; else delete root.dataset.theme;
      saveTheme(light ? "light" : "dark");
      sync();
      setTimeout(() => root.classList.remove("ci-theme-anim"), 400);
    });
    sync();
    window.addEventListener("theme:changed", sync);
    const link = panel.querySelector(".profile-view-link");
    link ? link.after(row) : panel.append(row);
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

// After login: a small animated arrow + bubble pointing at the profile picture. Click it to edit your profile.
// Shown until the learner has seen it once (saved on the account: prefs/ui.profileHintSeen), never on the
// profile page itself; dismissed on click, × or after 12s.
const showProfileHint = async () => {
  const ui = await themeReady;
  try { sessionStorage.removeItem("ci-profile-hint-seen"); } catch { /* storage blocked */ }
  if (ui.profileHintSeen || location.pathname.includes("/profile/")) return;
  const trigger = document.querySelector(".profile-trigger") || document.getElementById("user-avatar");
  if (!trigger || document.querySelector(".ci-profile-hint")) return;
  ui.profileHintSeen = true;
  setPrefs("ui", { profileHintSeen: true });
  const hint = document.createElement("div");
  hint.className = "ci-profile-hint";
  hint.innerHTML = `
    <svg class="ci-profile-hint-arrow" viewBox="0 0 40 40" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8 34C12 20 20 12 32 8"/><path d="M22 7l10 1-3 9"/></svg>
    <a class="ci-profile-hint-bubble" href="${profileUrl}?edit=1"><span aria-hidden="true">✨</span> Change your profile picture</a>
    <button class="ci-profile-hint-close" type="button" aria-label="Dismiss">×</button>`;
  document.body.append(hint);
  trigger.classList.add("ci-profile-pulse");
  const place = () => {
    const r = trigger.getBoundingClientRect();
    hint.style.top = `${r.bottom + 10}px`;
    hint.style.right = `${Math.max(8, window.innerWidth - r.right + r.width / 2 - 6)}px`;
  };
  place();
  window.addEventListener("resize", place);
  window.addEventListener("scroll", place, { passive: true });
  let timer = 0;
  const close = () => {
    clearTimeout(timer);
    trigger.classList.remove("ci-profile-pulse");
    window.removeEventListener("resize", place);
    window.removeEventListener("scroll", place);
    hint.classList.add("ci-profile-hint-out");
    setTimeout(() => hint.remove(), 260);
  };
  hint.querySelector(".ci-profile-hint-close").addEventListener("click", close);
  trigger.addEventListener("click", close, { once: true });
  timer = setTimeout(close, 12000);
};

onAuthStateChanged(getAuth(app), async (user) => {
  if (!user) return;
  whenHeader(() => paint(user, cachedAvatar(user.uid)));        // instant if this page already loaded it
  whenHeader(() => setTimeout(showProfileHint, 700));            // after the page settles
  const saved = await loadAvatar(getFirestore(app, "default"), user.uid);
  whenHeader(() => paint(user, saved));
  window.addEventListener("avatar:changed", (e) => { if (e.detail.uid === user.uid) paint(user, e.detail.config); });
});

// Once the page has loaded and the browser is idle, fetch the AI Interview page and its scripts in the
// background, so opening it later is instant. Skipped on the interview page itself and on data-saver connections.
const preloadInterview = () => {
  if (location.pathname.includes("/interview/") || navigator.connection?.saveData) return;
  const base = new URL("./interview/", import.meta.url);
  const files = [
    [base.href, "document"],
    [new URL("interview.js", base).href, "script"],
    [new URL("toon.js", base).href, "script"],
    [new URL("../../shared/account-store.js", base).href, "script"],
  ];
  for (const [href, as] of files) {
    if (document.querySelector(`link[rel="prefetch"][href="${href}"]`)) continue;
    const link = document.createElement("link");
    link.rel = "prefetch";
    link.href = href;
    link.as = as;
    document.head.append(link);
  }
};
const whenIdle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
if (document.readyState === "complete") whenIdle(preloadInterview, { timeout: 4000 });
else addEventListener("load", () => whenIdle(preloadInterview, { timeout: 4000 }), { once: true });
