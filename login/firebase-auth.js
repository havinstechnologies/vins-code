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
import { createUserData, takeLegacyLocalData, withTimeout } from "../shared/user-data.js";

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
const pageWrapper = document.querySelector(".wrapper");
const resetModal = document.querySelector("#reset-modal");
const resetForm = document.querySelector("#reset-form");
const resetEmailInput = document.querySelector("#reset-email");
const resetStatus = document.querySelector("#reset-status");
const resetCloseButton = document.querySelector(".reset-close");
const resetCancelButton = document.querySelector(".reset-cancel");
const resetSubmitButton = document.querySelector(".reset-submit");
const defaultSubmitLabel = submitInput?.value || "Login";
const defaultResetLabel = resetSubmitButton?.textContent || "Send reset link";
const resetConfirmationMessage = "If this email is registered with Code Init, you will receive a reset link. Check your inbox and spam folder.";
let redirectScheduled = false;
let signInInProgress = false;
let lastFocusedElement = null;

const setStatus = (message = "", state = "") => {
  if (!status) return;
  status.textContent = message;
  status.dataset.state = state;
};

const setResetStatus = (message = "", state = "") => {
  if (!resetStatus) return;
  resetStatus.textContent = message;
  resetStatus.dataset.state = state;
};

const openResetModal = () => {
  if (!resetModal || !resetEmailInput) return;
  lastFocusedElement = document.activeElement;
  resetEmailInput.value = emailInput?.value.trim() || "";
  setResetStatus();
  resetModal.hidden = false;
  pageWrapper?.setAttribute("inert", "");
  document.body.classList.add("modal-open");
  resetEmailInput.focus();
  resetEmailInput.select();
};

const closeResetModal = () => {
  if (!resetModal) return;
  resetModal.hidden = true;
  resetForm?.reset();
  setResetStatus();
  pageWrapper?.removeAttribute("inert");
  document.body.classList.remove("modal-open");
  lastFocusedElement?.focus();
  lastFocusedElement = null;
};

const handleModalKeydown = (event) => {
  if (!resetModal || resetModal.hidden) return;

  if (event.key === "Escape") {
    event.preventDefault();
    closeResetModal();
    return;
  }

  if (event.key !== "Tab") return;
  const focusable = [...resetModal.querySelectorAll("button:not([disabled]), input:not([disabled])")];
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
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

const redirectToDashboard = () => {
  if (redirectScheduled) return;
  redirectScheduled = true;
  setStatus("Signed in. Opening your dashboard…", "success");
  window.setTimeout(() => window.location.assign("../dashboard/"), 650);
};

// Clear values that older versions of the site left in this browser.
takeLegacyLocalData();

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!emailInput || !passwordInput || !rememberInput || !submitInput) return;

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password) {
    setStatus("Enter your email and password.", "error");
    return;
  }

  signInInProgress = true;
  submitInput.disabled = true;
  submitInput.value = "Signing in…";
  setStatus("Signing in securely…", "pending");

  try {
    const persistence = rememberInput.checked
      ? browserLocalPersistence
      : browserSessionPersistence;
    await setPersistence(auth, persistence);
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    setStatus("Signed in. Saving this login to your account…", "pending");
    try {
      const userData = createUserData(app, user);
      await withTimeout(userData.recordLogin({ rememberSession: rememberInput.checked }), 6000);
    } catch {
      // Sign-in already succeeded; a failed login record must not block the dashboard.
    }
    redirectToDashboard();
  } catch (error) {
    signInInProgress = false;
    setStatus(messageForAuthError(error), "error");
  } finally {
    submitInput.disabled = false;
    submitInput.value = defaultSubmitLabel;
  }
});

forgotLink?.addEventListener("click", (event) => {
  event.preventDefault();
  openResetModal();
});

resetCloseButton?.addEventListener("click", closeResetModal);
resetCancelButton?.addEventListener("click", closeResetModal);
resetModal?.addEventListener("click", (event) => {
  if (event.target === resetModal) closeResetModal();
});
document.addEventListener("keydown", handleModalKeydown);

resetForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!resetEmailInput || !resetSubmitButton) return;

  const email = resetEmailInput.value.trim();
  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!isValidEmail) {
    setResetStatus("Enter a valid email address.", "error");
    resetEmailInput.focus();
    return;
  }

  resetSubmitButton.disabled = true;
  resetSubmitButton.textContent = "Sending…";
  resetForm.setAttribute("aria-busy", "true");
  setResetStatus("Sending password reset email…", "pending");

  try {
    await sendPasswordResetEmail(auth, email);
    if (emailInput) emailInput.value = email;
    setResetStatus(resetConfirmationMessage, "success");
  } catch (error) {
    if (error?.code === "auth/user-not-found") {
      setResetStatus(resetConfirmationMessage, "success");
    } else {
      setResetStatus(messageForAuthError(error), "error");
    }
  } finally {
    resetSubmitButton.disabled = false;
    resetSubmitButton.textContent = defaultResetLabel;
    resetForm.removeAttribute("aria-busy");
  }
});

onAuthStateChanged(auth, (user) => {
  // During a fresh sign-in, wait until the login record is saved before leaving the page.
  if (user && !signInInProgress) redirectToDashboard();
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
