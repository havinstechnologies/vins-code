import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
  authDomain: "codeinit-bf520.firebaseapp.com",
  projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app",
  messagingSenderId: "85108962011",
  appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
  measurementId: "G-MQR44G1QYQ",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const logoutButton = document.querySelector("#logout");
const gateMessage = document.querySelector("#auth-gate-message");
const dashboardStatus = document.querySelector("#dashboard-status");
const userName = document.querySelector("#user-name");
const userEmail = document.querySelector("#user-email");
const navUserEmail = document.querySelector("#nav-user-email");
const userAvatar = document.querySelector("#user-avatar");

const setGateError = (message) => {
  document.body.dataset.auth = "error";
  if (gateMessage) gateMessage.textContent = message;
};

const displayIdentity = (user) => {
  const email = user.email || "Authenticated account";
  const rawName = user.displayName?.trim() || email.split("@")[0] || "Engineer";
  const name = rawName
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "AI";

  if (userName) userName.textContent = `${name}.`;
  if (userEmail) userEmail.textContent = email;
  if (navUserEmail) navUserEmail.textContent = email;
  if (userAvatar) userAvatar.textContent = initials;
  document.body.dataset.auth = "ready";
};

onAuthStateChanged(
  auth,
  (user) => {
    if (!user) {
      window.location.replace("../login/");
      return;
    }
    displayIdentity(user);
  },
  () => setGateError("We could not verify your session. Please return to login and try again."),
);

logoutButton?.addEventListener("click", async () => {
  logoutButton.disabled = true;
  if (dashboardStatus) dashboardStatus.textContent = "Signing out…";

  try {
    await signOut(auth);
    try {
      window.localStorage.removeItem("codeInitRememberSession");
    } catch {
      // Continue when browser storage is unavailable.
    }
    window.location.replace("../login/");
  } catch {
    logoutButton.disabled = false;
    if (dashboardStatus) dashboardStatus.textContent = "Unable to sign out. Please try again.";
  }
});

const blockInspectionShortcut = (event) => {
  const key = event.key.toLowerCase();
  const modifier = event.ctrlKey || event.metaKey;
  const viewSource = modifier && !event.shiftKey && !event.altKey && key === "u";
  const commonDevTools = modifier && event.shiftKey && ["i", "j", "c", "k"].includes(key);
  const macDevTools = event.metaKey && event.altKey && ["i", "j", "c", "u"].includes(key);
  if (key === "f12" || viewSource || commonDevTools || macDevTools) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
};

document.addEventListener("contextmenu", (event) => event.preventDefault(), { capture: true });
document.addEventListener("keydown", blockInspectionShortcut, { capture: true });
