import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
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

import("https://www.gstatic.com/firebasejs/12.19.0/firebase-analytics.js")
  .then(async ({ getAnalytics, isSupported }) => {
    if (await isSupported()) getAnalytics(app);
  })
  .catch(() => {
    // Analytics is optional and must never prevent authentication.
  });

const form = document.querySelector(".login_box");
const emailInput = document.querySelector("#user");
const passwordInput = document.querySelector("#pass");
const rememberInput = document.querySelector("#remember");
const submitInput = form?.querySelector('.input-submit[type="submit"]');
const forgotLink = document.querySelector("#forgot-password");
const status = document.querySelector("#auth-status");
const rememberPreferenceKey = "codeInitRememberSession";
const defaultSubmitLabel = submitInput?.value || "Login";
let redirectScheduled = false;

const setStatus = (message = "", state = "") => {
  if (!status) return;
  status.textContent = message;
  status.dataset.state = state;
};

const readRememberPreference = () => {
  try {
    return window.localStorage.getItem(rememberPreferenceKey) === "true";
  } catch {
    return false;
  }
};

const syncRememberPreference = () => {
  if (!rememberInput) return;
  try {
    if (rememberInput.checked) {
      window.localStorage.setItem(rememberPreferenceKey, "true");
    } else {
      window.localStorage.removeItem(rememberPreferenceKey);
    }
  } catch {
    // Authentication remains available when browser storage is blocked.
  }
};

const messageForAuthError = (error) => {
  switch (error?.code) {
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "Email or password is incorrect.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait and try again.";
    case "auth/network-request-failed":
      return "Network error. Check your connection and try again.";
    case "auth/operation-not-allowed":
      return "Email and password sign-in is not enabled yet.";
    default:
      return "Unable to sign in right now. Please try again.";
  }
};

const redirectToHome = () => {
  if (redirectScheduled) return;
  redirectScheduled = true;
  setStatus("Signed in. Redirecting…", "success");
  window.setTimeout(() => window.location.assign("../"), 650);
};

if (rememberInput) {
  rememberInput.checked = readRememberPreference();
}

rememberInput?.addEventListener("change", syncRememberPreference);

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!emailInput || !passwordInput || !rememberInput || !submitInput) return;

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password) {
    setStatus("Enter your email and password.", "error");
    return;
  }

  syncRememberPreference();
  submitInput.disabled = true;
  submitInput.value = "Signing in…";
  setStatus("Signing in securely…", "pending");

  try {
    const persistence = rememberInput.checked
      ? browserLocalPersistence
      : browserSessionPersistence;
    await setPersistence(auth, persistence);
    await signInWithEmailAndPassword(auth, email, password);
    redirectToHome();
  } catch (error) {
    setStatus(messageForAuthError(error), "error");
  } finally {
    submitInput.disabled = false;
    submitInput.value = defaultSubmitLabel;
  }
});

forgotLink?.addEventListener("click", async (event) => {
  event.preventDefault();
  const currentEmail = emailInput?.value.trim() || "";
  const enteredEmail = window.prompt(
    "Enter your email address to reset your password:",
    currentEmail,
  );

  if (enteredEmail === null) return;

  const email = enteredEmail.trim();
  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!isValidEmail) {
    setStatus("Enter a valid email address.", "error");
    emailInput?.focus();
    return;
  }

  if (emailInput) emailInput.value = email;
  setStatus("Sending password reset email…", "pending");
  try {
    await sendPasswordResetEmail(auth, email);
    setStatus("Password reset email sent. Check your inbox.", "success");
  } catch (error) {
    setStatus(messageForAuthError(error), "error");
  }
});

onAuthStateChanged(auth, (user) => {
  if (user) redirectToHome();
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
