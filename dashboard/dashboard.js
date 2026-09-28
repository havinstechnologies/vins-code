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

const learningPaths = {
  "generative-ai": {
    name: "Generative AI",
    description: "Build reliable LLM applications with retrieval, evaluation, and production patterns.",
    href: "../#generative-ai",
  },
  "agentic-ai": {
    name: "Agentic AI",
    description: "Design safe agents that reason, use tools, manage context, and run workflows.",
    href: "../#agentic-ai",
  },
  fde: {
    name: "Forward Deployed Engineering",
    description: "Translate real customer problems into integrated, production-ready AI systems.",
    href: "../#fde",
  },
};

const focusPreferenceKey = "codeInitActiveLearningPath";
const notePreferenceKey = "codeInitQuickNote";
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const logoutButton = document.querySelector("#logout");
const gateMessage = document.querySelector("#auth-gate-message");
const dashboardStatus = document.querySelector("#dashboard-status");
const userName = document.querySelector("#user-name");
const userEmail = document.querySelector("#user-email");
const navUserEmail = document.querySelector("#nav-user-email");
const userAvatar = document.querySelector("#user-avatar");
const profileMenu = document.querySelector("#profile-menu");
const profileTrigger = document.querySelector("#profile-trigger");
const profilePanel = document.querySelector("#profile-panel");
const profileName = document.querySelector("#profile-name");
const profilePanelAvatar = document.querySelector("#profile-panel-avatar");
const greetingLabel = document.querySelector("#greeting-label");
const currentDate = document.querySelector("#current-date");
const activeTrackName = document.querySelector("#active-track-name");
const activeTrackDescription = document.querySelector("#active-track-description");
const continueLearning = document.querySelector("#continue-learning");
const continueLabel = document.querySelector("#continue-label");
const workspaceSummary = document.querySelector("#workspace-summary");
const workspaceDetail = document.querySelector("#workspace-detail");
const trackButtons = [...document.querySelectorAll("[data-track]")];
const trackCards = [...document.querySelectorAll("[data-track-card]")];
const myCoursesFocus = document.querySelector("#my-courses-focus");
const activityFocus = document.querySelector("#activity-focus");
const activityTime = document.querySelector("#activity-time");
const quickNote = document.querySelector("#quick-note");
const saveNoteButton = document.querySelector("#save-note");
const noteStatus = document.querySelector("#note-status");
const noteCount = document.querySelector("#note-count");
const workspaceNavigationLinks = [...document.querySelectorAll("[data-workspace-link]")];

const setGateError = (message) => {
  document.body.dataset.auth = "error";
  if (gateMessage) gateMessage.textContent = message;
};

const readFocusPreference = () => {
  try {
    const preference = window.localStorage.getItem(focusPreferenceKey);
    return Object.hasOwn(learningPaths, preference) ? preference : null;
  } catch {
    return null;
  }
};

const saveFocusPreference = (pathKey) => {
  try {
    window.localStorage.setItem(focusPreferenceKey, pathKey);
  } catch {
    // The dashboard remains usable when browser storage is unavailable.
  }
};

const updateNoteCount = () => {
  if (noteCount) noteCount.textContent = `${quickNote?.value.length || 0}/400`;
};

const loadQuickNote = () => {
  if (!quickNote) return;
  try {
    quickNote.value = window.localStorage.getItem(notePreferenceKey) || "";
  } catch {
    if (noteStatus) noteStatus.textContent = "Local notes unavailable";
  }
  updateNoteCount();
};

const saveQuickNote = () => {
  if (!quickNote) return;
  try {
    window.localStorage.setItem(notePreferenceKey, quickNote.value);
    if (noteStatus) noteStatus.textContent = quickNote.value.trim() ? "Note saved" : "Note cleared";
  } catch {
    if (noteStatus) noteStatus.textContent = "Could not save note";
  }
};

const syncWorkspaceNavigation = () => {
  const activeHash = window.location.hash || "#overview";
  workspaceNavigationLinks.forEach((link) => {
    if (link.getAttribute("href") === activeHash) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });
};

const renderFocus = (pathKey, announce = false) => {
  const path = learningPaths[pathKey];
  if (!path) return;

  if (activeTrackName) activeTrackName.textContent = path.name;
  if (activeTrackDescription) activeTrackDescription.textContent = path.description;
  if (continueLearning) continueLearning.href = path.href;
  if (continueLabel) continueLabel.textContent = `Continue ${path.name}`;
  if (workspaceSummary) workspaceSummary.textContent = `${path.name} selected`;
  if (workspaceDetail) workspaceDetail.textContent = "Your focus is saved on this device for your next visit.";
  if (myCoursesFocus) myCoursesFocus.textContent = path.name;
  if (activityFocus) activityFocus.textContent = `${path.name} selected`;

  trackButtons.forEach((button) => {
    const isActive = button.dataset.track === pathKey;
    button.setAttribute("aria-pressed", String(isActive));
    button.textContent = isActive ? "Current focus" : "Set as focus";
  });
  trackCards.forEach((card) => {
    card.dataset.active = String(card.dataset.trackCard === pathKey);
  });

  if (announce && dashboardStatus) {
    dashboardStatus.textContent = `${path.name} is now your active learning path.`;
  }
};

const formatIdentity = (user) => {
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
  if (profilePanelAvatar) profilePanelAvatar.textContent = initials;
  if (profileName) profileName.textContent = name;
  profileTrigger?.setAttribute("aria-label", `Open profile menu for ${name}`);
};

const personalizeWorkspace = () => {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  if (greetingLabel) greetingLabel.textContent = `${greeting} · Your learning workspace`;
  if (currentDate) {
    currentDate.textContent = new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric",
    }).format(now);
  }

  if (activityTime) {
    activityTime.textContent = `Active ${new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }).format(now)}`;
  }

  loadQuickNote();
  syncWorkspaceNavigation();
  const savedFocus = readFocusPreference();
  if (savedFocus) renderFocus(savedFocus);
};

trackButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const pathKey = button.dataset.track;
    if (!Object.hasOwn(learningPaths, pathKey)) return;
    saveFocusPreference(pathKey);
    renderFocus(pathKey, true);
  });
});

quickNote?.addEventListener("input", () => {
  updateNoteCount();
  if (noteStatus) noteStatus.textContent = "Unsaved changes";
});
saveNoteButton?.addEventListener("click", saveQuickNote);
window.addEventListener("hashchange", syncWorkspaceNavigation);

const setProfileMenu = (open, restoreFocus = false) => {
  if (!profileTrigger || !profilePanel) return;
  profilePanel.hidden = !open;
  profileTrigger.setAttribute("aria-expanded", String(open));
  if (!open && restoreFocus) profileTrigger.focus();
};

profileTrigger?.addEventListener("click", () => {
  setProfileMenu(profilePanel?.hidden ?? true);
});
document.addEventListener("click", (event) => {
  if (profilePanel?.hidden || profileMenu?.contains(event.target)) return;
  setProfileMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || profilePanel?.hidden) return;
  setProfileMenu(false, true);
});
profileMenu?.addEventListener("focusout", (event) => {
  if (event.relatedTarget && !profileMenu.contains(event.relatedTarget)) setProfileMenu(false);
});

onAuthStateChanged(
  auth,
  (user) => {
    if (!user) {
      window.location.replace("../login/");
      return;
    }
    formatIdentity(user);
    personalizeWorkspace();
    document.body.dataset.auth = "ready";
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
