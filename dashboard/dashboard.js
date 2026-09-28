import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  NOTE_MAX_LENGTH,
  createUserData,
  displayNameFor,
  takeLegacyLocalData,
} from "../shared/user-data.js";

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
const loginHistory = document.querySelector("#login-history");
let userData = null;

const setGateError = (message) => {
  document.body.dataset.auth = "error";
  if (gateMessage) gateMessage.textContent = message;
};

const updateNoteCount = () => {
  if (noteCount) noteCount.textContent = `${quickNote?.value.length || 0}/400`;
};

const setNoteStatus = (message) => {
  if (noteStatus) noteStatus.textContent = message;
};

const saveQuickNote = async () => {
  if (!quickNote || !userData) return;
  if (saveNoteButton) saveNoteButton.disabled = true;
  setNoteStatus("Saving to your account…");
  try {
    await userData.saveNote(quickNote.value);
    setNoteStatus(quickNote.value.trim() ? "Note saved to your account" : "Note cleared");
  } catch {
    setNoteStatus("Could not save note. Check your connection and try again.");
  } finally {
    if (saveNoteButton) saveNoteButton.disabled = false;
  }
};

const loginDateFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const renderLoginHistory = (logins) => {
  if (!loginHistory) return;
  loginHistory.replaceChildren();
  if (!logins.length) {
    const empty = document.createElement("li");
    empty.textContent = "Your sign-ins will appear here.";
    loginHistory.append(empty);
    return;
  }
  logins.forEach((login) => {
    const item = document.createElement("li");
    if (login.at) {
      const time = document.createElement("time");
      time.dateTime = login.at.toISOString();
      time.textContent = loginDateFormat.format(login.at);
      item.append(time);
    } else {
      item.textContent = login.date || "Saving…";
    }
    loginHistory.append(item);
  });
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
  if (workspaceDetail) workspaceDetail.textContent = "Your focus is saved to your account.";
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
  const name = displayNameFor(user);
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

  syncWorkspaceNavigation();
};

// Loads this account's saved focus, note, and sign-in history from Firestore.
// Values left in this browser by older versions are moved into the account once, then deleted.
const loadAccountData = async () => {
  if (!userData) return;
  setNoteStatus("Loading from your account…");
  if (quickNote) quickNote.disabled = true;
  if (saveNoteButton) saveNoteButton.disabled = true;
  try {
    const legacy = takeLegacyLocalData();
    const data = await userData.load();

    let focus = data.activeLearningPath;
    if (!focus && legacy.focus) {
      focus = legacy.focus;
      await userData.saveFocus(focus);
    }
    if (focus) renderFocus(focus);

    let note = data.note;
    if (!data.noteExists && legacy.note) {
      note = legacy.note;
      await userData.saveNote(note);
    }
    if (quickNote) quickNote.value = note;
    updateNoteCount();
    setNoteStatus("Notes save to your account");
    renderLoginHistory(data.logins);
  } catch {
    setNoteStatus("Could not load your saved data. Refresh to try again.");
    renderLoginHistory([]);
  } finally {
    if (quickNote) quickNote.disabled = false;
    if (saveNoteButton) saveNoteButton.disabled = false;
  }
};

trackButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const pathKey = button.dataset.track;
    if (!Object.hasOwn(learningPaths, pathKey) || !userData) return;
    renderFocus(pathKey, true);
    userData.saveFocus(pathKey).catch(() => {
      if (dashboardStatus) dashboardStatus.textContent = "Could not save your focus to your account. Check your connection.";
    });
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
    try {
      userData = createUserData(app, user);
    } catch {
      setGateError("This account has no email address, so its data cannot be loaded.");
      return;
    }
    personalizeWorkspace();
    document.body.dataset.auth = "ready";
    loadAccountData();
  },
  () => setGateError("We could not verify your session. Please return to login and try again."),
);

logoutButton?.addEventListener("click", async () => {
  logoutButton.disabled = true;
  if (dashboardStatus) dashboardStatus.textContent = "Signing out…";

  try {
    await signOut(auth);
    window.location.replace("../login/");
  } catch {
    logoutButton.disabled = false;
    if (dashboardStatus) dashboardStatus.textContent = "Unable to sign out. Please try again.";
  }
});
