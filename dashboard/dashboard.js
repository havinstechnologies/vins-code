import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  NOTE_MAX_LENGTH,
  ONLINE_WINDOW_MS,
  PRACTICE_PROBLEMS,
  SCORE_RULES,
  computeScore,
  createUserData,
  displayNameFor,
  takeLegacyLocalData,
} from "../shared/user-data.js";
import { createMessaging } from "../shared/messaging.js";
import { createContent, DEFAULT_SETTINGS } from "../shared/content.js";

const firebaseConfig = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
  authDomain: "codeinit-bf520.firebaseapp.com",
  projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app",
  messagingSenderId: "85108962011",
  appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
  measurementId: "G-MQR44G1QYQ",
};

// Every dashboard page lives in its own folder (dashboard/tasks/, dashboard/learn/, …).
// URLs are built from this script's location so they work from any of those folders.
const DASHBOARD_URL = new URL("./", import.meta.url);
const SITE_URL = new URL("../", import.meta.url);
const LOGIN_URL = new URL("../login/", import.meta.url);
const pageUrl = (path) => new URL(path, DASHBOARD_URL).href;
const currentPage = document.body.dataset.page || "overview";

const NAV_ITEMS = [
  { page: "overview", path: "", label: "Dashboard", icon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><rect x=\"3\" y=\"3\" width=\"7\" height=\"9\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"5\" rx=\"1\"/><rect x=\"14\" y=\"12\" width=\"7\" height=\"9\" rx=\"1\"/><rect x=\"3\" y=\"16\" width=\"7\" height=\"5\" rx=\"1\"/></svg>" },
  { page: "tasks", path: "tasks/", label: "Tasks", icon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><path d=\"m9 11 3 3L22 4\"/><path d=\"M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11\"/></svg>" },
  { page: "courses", path: "courses/", label: "Courses", icon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><path d=\"M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z\"/><path d=\"M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z\"/></svg>" },
  { page: "practice", path: "practice/", label: "Practice", icon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><polyline points=\"16 18 22 12 16 6\"/><polyline points=\"8 6 2 12 8 18\"/></svg>" },
  { page: "notes", path: "notes/", label: "Notes", icon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><path d=\"M12 20h9\"/><path d=\"M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z\"/></svg>" },
  { page: "games", path: "games/", label: "Games", icon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><line x1=\"6\" y1=\"11\" x2=\"10\" y2=\"11\"/><line x1=\"8\" y1=\"9\" x2=\"8\" y2=\"13\"/><line x1=\"15\" y1=\"12\" x2=\"15.01\" y2=\"12\"/><line x1=\"18\" y1=\"10\" x2=\"18.01\" y2=\"10\"/><path d=\"M17.32 5H6.68a4 4 0 0 0-3.98 3.59C2.6 9.42 2 14.46 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.41-1.41A2 2 0 0 1 9.83 16h4.34a2 2 0 0 1 1.41.59L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.54-.6-6.58-.69-7.26A4 4 0 0 0 17.32 5z\"/></svg>" },
  { page: "learn", path: "learn/", label: "Learn", icon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><path d=\"M22 10 12 5 2 10l10 5 10-5z\"/><path d=\"M6 12v5c3 3 9 3 12 0v-5\"/><path d=\"M22 10v6\"/></svg>" },
  { page: "activity", path: "activity/", label: "Activity", icon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><path d=\"M22 12h-4l-3 9L9 3l-3 9H2\"/></svg>" },
  { page: "messaging", path: "messaging/", label: "Messaging", icon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><path d=\"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z\"/></svg>" },
  { page: "leaderboard", path: "leaderboard/", label: "Leaderboard", icon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" focusable=\"false\"><path d=\"M6 9H4.5a2.5 2.5 0 0 1 0-5H6\"/><path d=\"M18 9h1.5a2.5 2.5 0 0 0 0-5H18\"/><path d=\"M4 22h16\"/><path d=\"M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22\"/><path d=\"M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22\"/><path d=\"M18 2H6v7a6 6 0 0 0 12 0V2Z\"/></svg>" },
];

const PROFILE_MENU_HTML = `<div class="profile-menu" id="profile-menu">
  <button class="profile-trigger" id="profile-trigger" type="button" aria-expanded="false" aria-controls="profile-panel" aria-label="Open profile menu"><span class="user-avatar" id="user-avatar" aria-hidden="true">AI</span></button>
  <div class="profile-panel" id="profile-panel" hidden>
    <div class="profile-identity">
      <span class="user-avatar profile-panel-avatar" id="profile-panel-avatar" aria-hidden="true">AI</span>
      <div class="profile-details">
        <strong id="profile-name">Engineer</strong>
        <span id="nav-user-email">your account</span>
      </div>
    </div>
    <dl class="profile-stats" aria-label="Your progress">
      <div class="profile-stat profile-stat-wide"><dt>Total points</dt><dd id="stat-points">—</dd></div>
      <div class="profile-stat"><dt>Current streak</dt><dd id="stat-streak">—</dd></div>
      <div class="profile-stat"><dt>Badges earned</dt><dd id="stat-badges">—</dd></div>
      <div class="profile-stat"><dt>Practice problems</dt><dd id="stat-practice">—</dd></div>
      <div class="profile-stat"><dt>Tasks pending</dt><dd id="stat-tasks-pending">—</dd></div>
      <div class="profile-stat"><dt>Tasks completed</dt><dd id="stat-tasks-done">—</dd></div>
    </dl>
    <ul class="profile-badges" id="profile-badges" aria-label="Badges earned"></ul>
    <div class="profile-notify">
      <div><strong>Notifications</strong><span data-notify-status>Checking…</span></div>
      <button data-notify-toggle type="button" disabled>…</button>
    </div>
    <button class="logout" id="logout" type="button">Sign out</button>
  </div>
</div>`;

// Builds the shared header: logo, one link per page, and the profile menu.
const renderHeader = () => {
  const host = document.querySelector("#app-header");
  if (!host) return;
  const bar = document.createElement("div");
  bar.className = "container header-bar";

  const brand = document.createElement("a");
  brand.className = "brand";
  brand.href = SITE_URL.href;
  brand.setAttribute("aria-label", "Code Init home");
  const logo = document.createElement("img");
  logo.src = new URL("assets/code-init-logo.png", SITE_URL).href;
  logo.alt = "";
  const name = document.createElement("span");
  name.innerHTML = "Code<span>Init</span>";
  brand.append(logo, name);

  const nav = document.createElement("nav");
  nav.className = "workspace-top-nav";
  nav.setAttribute("aria-label", "Dashboard pages");
  NAV_ITEMS.forEach((item) => {
    const link = document.createElement("a");
    link.className = "workspace-top-link";
    link.href = pageUrl(item.path);
    if (item.page === currentPage) link.setAttribute("aria-current", "page");
    // Icons are fixed SVG strings from this file, not user data.
    link.innerHTML = `<span class="workspace-top-icon" aria-hidden="true">${item.icon}</span>`;
    const label = document.createElement("span");
    label.textContent = item.label;
    link.append(label);
    nav.append(link);
  });

  const menuHolder = document.createElement("div");
  menuHolder.innerHTML = PROFILE_MENU_HTML;
  bar.append(brand, nav, ...menuHolder.children);
  host.append(bar);
};

// Old single-page links like /dashboard/#tasks now open the matching page.
const redirectOldSectionLink = () => {
  if (currentPage !== "overview" || !window.location.hash) return;
  const legacy = { "#tasks": "tasks/", "#practice": "practice/", "#notes": "notes/", "#games": "games/", "#tracks": "learn/", "#activity": "activity/", "#leaderboard": "leaderboard/" };
  const target = legacy[window.location.hash];
  if (target) window.location.replace(pageUrl(target));
};

redirectOldSectionLink();
renderHeader();

// Firebase Analytics: records which dashboard page was opened. Optional.
import("https://www.gstatic.com/firebasejs/12.19.0/firebase-analytics.js")
  .then(async ({ getAnalytics, isSupported, logEvent }) => {
    if (!(await isSupported())) return;
    logEvent(getAnalytics(app), "page_view", {
      page_title: document.title,
      page_location: window.location.href,
      dashboard_page: currentPage,
    });
  })
  .catch(() => {
    // Analytics must never stop the dashboard from working.
  });

const learningPaths = {
  "generative-ai": {
    name: "Generative AI",
    description: "Build reliable LLM applications with retrieval, evaluation, and production patterns.",
    href: new URL("#generative-ai", SITE_URL).href,
  },
  "agentic-ai": {
    name: "Agentic AI",
    description: "Design safe agents that reason, use tools, manage context, and run workflows.",
    href: new URL("#agentic-ai", SITE_URL).href,
  },
  fde: {
    name: "Forward Deployed Engineering",
    description: "Translate real customer problems into integrated, production-ready AI systems.",
    href: new URL("#fde", SITE_URL).href,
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
const continueLearning = document.querySelector("#continue-learning");
const continueLabel = document.querySelector("#continue-label");
const trackButtons = [...document.querySelectorAll("[data-track]")];
const trackCards = [...document.querySelectorAll("[data-track-card]")];
const activityTime = document.querySelector("#activity-time");
const quickNote = document.querySelector("#quick-note");
const saveNoteButton = document.querySelector("#save-note");
const noteStatus = document.querySelector("#note-status");
const noteCount = document.querySelector("#note-count");
const activityFeed = document.querySelector("#activity-feed");
const scoreStreak = document.querySelector("#score-streak");
const streakWeek = document.querySelector("#streak-week");
const progressEls = Object.fromEntries(
  ["points", "points-detail", "points-tile", "points-detail-tile", "streak", "streak-best", "badges", "practice", "pending", "done", "done-rate", "rank"]
    .map((key) => [key, document.querySelector(`#progress-${key}`)]),
);
let signIns = [];
let activityLog = [];
const statPoints = document.querySelector("#stat-points");
const statStreak = document.querySelector("#stat-streak");
const statBadges = document.querySelector("#stat-badges");
const statPractice = document.querySelector("#stat-practice");
const statTasksPending = document.querySelector("#stat-tasks-pending");
const statTasksDone = document.querySelector("#stat-tasks-done");
const profileBadges = document.querySelector("#profile-badges");
const taskForm = document.querySelector("#task-form");
const taskInput = document.querySelector("#task-input");
const taskAddButton = document.querySelector("#task-add");
const taskList = document.querySelector("#task-list");
const taskStatus = document.querySelector("#task-status");
const practiceList = document.querySelector("#practice-list");
const practiceStatus = document.querySelector("#practice-status");
const leaderboardBody = document.querySelector("#leaderboard-body");
const onlineCount = document.querySelector("#online-count");
let userData = null;
let messagingApi = null;
const content = createContent(app);
let practiceProblems = PRACTICE_PROBLEMS;
let settings = { ...DEFAULT_SETTINGS };
let courses = [];
let courseProgress = {};
let certificates = {};
let notificationsEnabled = false;
let leaderboardRows = [];
let heartbeatTimer = 0;
let publishTimer = 0;
const HEARTBEAT_MS = 60 * 1000;

// Everything the profile stats and badges are worked out from.
const progress = {
  loaded: false,
  currentStreak: 0,
  longestStreak: 0,
  focus: null,
  hasNote: false,
  practiceSolved: [],
  tasks: [],
};

const BADGES = [
  { name: "First day", earned: (p) => p.longestStreak >= 1 },
  { name: "3-day streak", earned: (p) => p.longestStreak >= 3 },
  { name: "7-day streak", earned: (p) => p.longestStreak >= 7 },
  { name: "Path chosen", earned: (p) => Boolean(p.focus) },
  { name: "Note taker", earned: (p) => p.hasNote },
  { name: "Problem solver", earned: (p) => p.practiceSolved.length >= 1 },
  { name: "Practice pro", earned: (p) => p.practiceSolved.length >= practiceProblems.length },
  { name: "Task finisher", earned: (p) => p.tasks.some((task) => task.done) },
  { name: "First lesson", earned: () => Object.values(courseProgress).some((done) => done.length > 0) },
  { name: "Course finisher", earned: () => Object.keys(certificates).length > 0 },
];

const renderStats = () => {
  if (!progress.loaded) return;
  const earned = BADGES.filter((badge) => badge.earned(progress));
  const done = progress.tasks.filter((task) => task.done).length;
  const days = progress.currentStreak;
  if (statStreak) statStreak.textContent = `${days} ${days === 1 ? "day" : "days"}`;
  if (statBadges) statBadges.textContent = `${earned.length} / ${BADGES.length}`;
  if (statPractice) statPractice.textContent = `${progress.practiceSolved.length} / ${practiceProblems.length}`;
  if (statTasksPending) statTasksPending.textContent = String(progress.tasks.length - done);
  if (statTasksDone) statTasksDone.textContent = String(done);

  const solved = progress.practiceSolved.length;
  const points = computeScore({ practiceSolved: solved, tasksDone: done, currentStreak: days });
  const set = (key, text) => { if (progressEls[key]) progressEls[key].textContent = text; };
  const breakdown = `Practice ${solved * SCORE_RULES.practicePoints} · Tasks ${Math.min(done, SCORE_RULES.taskPointsCap) * SCORE_RULES.taskPoints} · Streak ${days * SCORE_RULES.streakPoints}`;
  set("points", String(points));
  set("points-detail", breakdown);
  set("points-tile", String(points));
  set("points-detail-tile", breakdown);
  if (statPoints) statPoints.textContent = String(points);
  set("streak", `${days} ${days === 1 ? "day" : "days"}`);
  set("streak-best", `Best streak: ${progress.longestStreak} ${progress.longestStreak === 1 ? "day" : "days"}`);
  if (scoreStreak) scoreStreak.textContent = `${days} ${days === 1 ? "day" : "days"}`;
  renderStreakWeek();
  set("badges", `${earned.length} / ${BADGES.length}`);
  set("practice", `${solved} / ${practiceProblems.length}`);
  set("pending", String(progress.tasks.length - done));
  set("done", String(done));
  set("done-rate", progress.tasks.length ? `${Math.round((done / progress.tasks.length) * 100)}% of your tasks` : "No tasks yet");
  renderRank();
  renderReadiness();
  schedulePublish();
  if (profileBadges) {
    profileBadges.replaceChildren(...earned.map((badge) => {
      const item = document.createElement("li");
      item.textContent = badge.name;
      return item;
    }));
  }
};

// Shares this account's name and progress numbers on the batch leaderboard.
const publishProgress = async () => {
  if (!userData || !progress.loaded) return;
  const done = progress.tasks.filter((task) => task.done).length;
  try {
    await userData.publishLeaderboard({
      practiceSolved: progress.practiceSolved.length,
      tasksDone: done,
      tasksTotal: progress.tasks.length,
      currentStreak: progress.currentStreak,
      longestStreak: progress.longestStreak,
    });
  } catch {
    // The dashboard keeps working if the leaderboard cannot be updated.
  }
};

const schedulePublish = () => {
  window.clearTimeout(publishTimer);
  publishTimer = window.setTimeout(publishProgress, 800);
};

const startHeartbeat = () => {
  window.clearInterval(heartbeatTimer);
  heartbeatTimer = window.setInterval(() => {
    if (document.visibilityState === "visible") publishProgress();
  }, HEARTBEAT_MS);
};

const localDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const fullDateFormat = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "short" });

// Last 7 days. A day counts as used if it is inside the current streak,
// or if a sign-in or action was recorded on it.
const renderStreakWeek = () => {
  if (!streakWeek) return;
  const today = new Date();
  const used = new Set(
    [...signIns.map((entry) => entry.at), ...activityLog.map((entry) => entry.at)]
      .filter(Boolean)
      .map(localDateKey),
  );
  for (let offset = 0; offset < progress.currentStreak; offset += 1) {
    used.add(localDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset)));
  }
  const days = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const active = used.has(localDateKey(day));
    const item = document.createElement("li");
    item.dataset.active = String(active);
    item.dataset.today = String(offset === 0);
    item.title = `${fullDateFormat.format(day)}: ${active ? "used" : "not used"}`;
    const letter = document.createElement("span");
    letter.textContent = weekdayFormat.format(day);
    const label = document.createElement("span");
    label.className = "visually-hidden";
    label.textContent = `${fullDateFormat.format(day)}, ${active ? "used" : "not used"}`;
    item.append(letter, label);
    days.push(item);
  }
  streakWeek.replaceChildren(...days);
};

const renderRank = () => {
  const el = progressEls.rank;
  if (!el) return;
  const index = leaderboardRows.findIndex((row) => row.uid === userData?.uid);
  el.textContent = index >= 0 ? `Rank #${index + 1} of ${leaderboardRows.length}` : "Rank —";
};

const isOnline = (row) => Boolean(row.lastSeen) && Date.now() - row.lastSeen.getTime() < ONLINE_WINDOW_MS;

const renderLeaderboard = () => {
  if (!leaderboardBody) return;
  const online = leaderboardRows.filter(isOnline).length;
  if (onlineCount) onlineCount.textContent = `${online} online`;
  if (!leaderboardRows.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.className = "leaderboard-empty";
    cell.textContent = "No learners on the board yet.";
    row.append(cell);
    leaderboardBody.replaceChildren(row);
    return;
  }
  leaderboardBody.replaceChildren(...leaderboardRows.map((entry, index) => {
    const row = document.createElement("tr");
    row.dataset.me = String(entry.uid === userData?.uid);
    const cell = (className, text, sub) => {
      const td = document.createElement("td");
      if (className) td.className = className;
      td.textContent = text;
      if (sub) {
        const small = document.createElement("small");
        small.className = "leaderboard-sub";
        small.textContent = sub;
        td.append(small);
      }
      return td;
    };

    const nameCell = document.createElement("td");
    const nameWrap = document.createElement("span");
    nameWrap.className = "leaderboard-name";
    const dot = document.createElement("span");
    dot.className = "presence-dot";
    dot.dataset.online = String(isOnline(entry));
    dot.title = isOnline(entry) ? "Online now" : "Offline";
    const name = document.createElement("span");
    name.textContent = entry.name;
    nameWrap.append(dot, name);
    if (entry.uid === userData?.uid) {
      const you = document.createElement("span");
      you.className = "you-tag";
      you.textContent = "You";
      nameWrap.append(you);
    }
    const status = document.createElement("small");
    status.className = "leaderboard-sub";
    status.textContent = isOnline(entry) ? "Online now" : "Offline";
    nameCell.append(nameWrap, status);

    const taskRate = entry.tasksTotal ? Math.round((entry.tasksDone / entry.tasksTotal) * 100) : 0;
    row.append(
      cell("leaderboard-rank", `#${index + 1}`),
      nameCell,
      cell("leaderboard-points", String(entry.points)),
      cell("", `${entry.currentStreak} ${entry.currentStreak === 1 ? "day" : "days"}`, `Best ${entry.longestStreak}`),
      cell("", `${entry.tasksDone} / ${entry.tasksTotal}`, `${taskRate}% done`),
      cell("", `${entry.practiceSolved} / ${practiceProblems.length}`, "solved"),
    );
    return row;
  }));
};

const startLeaderboard = () => {
  // Only the leaderboard page and the rank on the overview need live leaderboard data.
  if (!leaderboardBody && !progressEls.rank) return;
  if (settings.showLeaderboard === false) return;
  userData.watchLeaderboard(
    (rows) => {
      leaderboardRows = rows;
      renderLeaderboard();
      renderRank();
    },
    () => {
      if (!leaderboardBody) return;
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 6;
      cell.className = "leaderboard-empty";
      cell.textContent = "Could not load the leaderboard. Refresh to try again.";
      row.append(cell);
      leaderboardBody.replaceChildren(row);
    },
  );
  // Refresh the online dots even when nothing else changes.
  window.setInterval(renderLeaderboard, 30 * 1000);
};

// ---- Push notifications (Firebase Cloud Messaging) ----
const NOTIFY_TEXT = {
  on: ["On for this browser", "Turn off"],
  off: ["Off", "Turn on"],
  blocked: ["Blocked in your browser settings", "Blocked"],
  unsupported: ["Not supported in this browser", "Unavailable"],
  error: ["Could not update. Try again.", "Try again"],
};

// The switch appears in the profile menu and on the Messaging page; update both.
let notifyState = "off";
const renderNotifyState = (state) => {
  notifyState = state;
  const [statusText, buttonText] = NOTIFY_TEXT[state] || NOTIFY_TEXT.off;
  document.querySelectorAll("[data-notify-status]").forEach((el) => { el.textContent = statusText; });
  document.querySelectorAll("[data-notify-toggle]").forEach((toggle) => {
    toggle.textContent = buttonText;
    toggle.disabled = state === "blocked" || state === "unsupported";
    toggle.setAttribute("aria-pressed", String(state === "on"));
  });
};

const messageList = document.querySelector("#message-list");
const deviceList = document.querySelector("#device-list");

const renderMessages = (messages) => {
  if (!messageList) return;
  if (!messages.length) {
    const empty = document.createElement("li");
    empty.className = "list-empty";
    empty.textContent = "No messages yet.";
    messageList.replaceChildren(empty);
    return;
  }
  messageList.replaceChildren(...messages.map((message) => {
    const item = document.createElement("li");
    const head = document.createElement("div");
    head.className = "message-head";
    const title = document.createElement("strong");
    title.textContent = message.title;
    head.append(title);
    if (message.at) {
      const time = document.createElement("time");
      time.dateTime = message.at.toISOString();
      time.textContent = loginDateFormat.format(message.at);
      head.append(time);
    }
    item.append(head);
    if (message.body) {
      const body = document.createElement("p");
      body.textContent = message.body;
      item.append(body);
    }
    if (message.link && /^https?:\/\//.test(message.link)) {
      const link = document.createElement("a");
      link.href = message.link;
      link.textContent = "Open link";
      item.append(link);
    }
    return item;
  }));
};

// Turns a browser user-agent string into something readable.
const describeBrowser = (userAgent) => {
  const browser = /Edg\//.test(userAgent) ? "Edge"
    : /OPR\//.test(userAgent) ? "Opera"
    : /Chrome\//.test(userAgent) ? "Chrome"
    : /Firefox\//.test(userAgent) ? "Firefox"
    : /Safari\//.test(userAgent) ? "Safari"
    : "Browser";
  const system = /Android/.test(userAgent) ? "Android"
    : /iPhone|iPad/.test(userAgent) ? "iOS"
    : /Mac OS X/.test(userAgent) ? "macOS"
    : /Windows/.test(userAgent) ? "Windows"
    : /Linux/.test(userAgent) ? "Linux"
    : "";
  return system ? `${browser} on ${system}` : browser;
};

const renderDevices = (devices) => {
  if (!deviceList) return;
  if (!devices.length) {
    const empty = document.createElement("li");
    empty.className = "list-empty";
    empty.textContent = "No browsers have notifications on.";
    deviceList.replaceChildren(empty);
    return;
  }
  deviceList.replaceChildren(...devices.map((device) => {
    const item = document.createElement("li");
    const text = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = describeBrowser(device.userAgent);
    text.append(name);
    if (device.updatedAt) {
      const when = document.createElement("small");
      when.textContent = `Last used ${loginDateFormat.format(device.updatedAt)}`;
      text.append(when);
    }
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "task-delete";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Remove ${describeBrowser(device.userAgent)}`);
    remove.addEventListener("click", async () => {
      remove.disabled = true;
      try {
        await userData.removeDevice(device.id);
        await loadMessagingPage();
        const status = document.querySelector("#device-status");
        if (status) status.textContent = "Browser removed";
      } catch {
        remove.disabled = false;
        const status = document.querySelector("#device-status");
        if (status) status.textContent = "Could not remove that browser.";
      }
    });
    item.append(text, remove);
    return item;
  }));
};

const activityChart = document.querySelector("#activity-chart");
const readinessRing = document.querySelector("#readiness-ring");

// ---- Graph of the last 14 days ----
const CHART_DAYS = 14;
const chartDayFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

const renderActivityChart = () => {
  if (!activityChart) return;
  const today = new Date();
  const counts = [];
  const events = [...activityLog.map((entry) => entry.at), ...signIns.map((entry) => entry.at)].filter(Boolean);
  for (let offset = CHART_DAYS - 1; offset >= 0; offset -= 1) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const key = localDateKey(day);
    counts.push({ day, total: events.filter((at) => localDateKey(at) === key).length });
  }
  const best = Math.max(...counts.map((entry) => entry.total), 1);
  const total = counts.reduce((sum, entry) => sum + entry.total, 0);

  activityChart.replaceChildren(...counts.map((entry, index) => {
    const column = document.createElement("div");
    column.className = "chart-col";
    column.dataset.today = String(index === counts.length - 1);
    column.title = `${fullDateFormat.format(entry.day)}: ${entry.total} ${entry.total === 1 ? "action" : "actions"}`;
    const bar = document.createElement("span");
    bar.className = "chart-bar";
    bar.style.height = `${Math.max((entry.total / best) * 100, entry.total ? 8 : 3)}%`;
    bar.dataset.empty = String(entry.total === 0);
    const label = document.createElement("small");
    label.textContent = index % 2 === 0 || index === counts.length - 1 ? chartDayFormat.format(entry.day) : "";
    column.append(bar, label);
    return column;
  }));
  activityChart.setAttribute("aria-label", `Your activity over the last ${CHART_DAYS} days: ${total} actions in total, busiest day ${best}.`);

  const totalEl = document.querySelector("#chart-total");
  if (totalEl) totalEl.textContent = `${total} ${total === 1 ? "action" : "actions"}`;
  const bestEl = document.querySelector("#chart-best");
  if (bestEl) bestEl.textContent = `busiest day ${best}`;
};

// ---- Placement readiness ----
// A simple score out of 100 from what the account has done. It is worked out in the
// browser for guidance only; it is not stored or shared.
const READINESS_PARTS = [
  {
    label: "Practice problems",
    weight: 30,
    ratio: () => (practiceProblems.length ? progress.practiceSolved.length / practiceProblems.length : 0),
    detail: () => `${progress.practiceSolved.length} of ${practiceProblems.length} solved`,
    next: () => "Solve another practice problem",
  },
  {
    label: "Tasks completed",
    weight: 15,
    ratio: () => Math.min(progress.tasks.filter((task) => task.done).length / 10, 1),
    detail: () => `${progress.tasks.filter((task) => task.done).length} of 10 counted`,
    next: () => "Complete another task",
  },
  {
    label: "Daily habit",
    weight: 20,
    ratio: () => Math.min(progress.currentStreak / 7, 1),
    detail: () => `${progress.currentStreak} of 7 day streak`,
    next: () => "Keep your streak going tomorrow",
  },
  {
    label: "Badges earned",
    weight: 10,
    ratio: () => BADGES.filter((badge) => badge.earned(progress)).length / BADGES.length,
    detail: () => `${BADGES.filter((badge) => badge.earned(progress)).length} of ${BADGES.length} badges`,
    next: () => "Earn another badge",
  },
  {
    label: "Course lessons",
    weight: 15,
    ratio: () => {
      const total = courses.reduce((sum, course) => sum + course.lessons.length, 0);
      if (!total) return 0;
      const done = courses.reduce((sum, course) => sum + lessonsDone(course.id).length, 0);
      return done / total;
    },
    detail: () => {
      const total = courses.reduce((sum, course) => sum + course.lessons.length, 0);
      const done = courses.reduce((sum, course) => sum + lessonsDone(course.id).length, 0);
      return total ? `${done} of ${total} lessons` : "No courses loaded";
    },
    next: () => "Finish another lesson",
  },
  {
    label: "Learning path chosen",
    weight: 10,
    ratio: () => (progress.focus ? 1 : 0),
    detail: () => (progress.focus ? "Chosen" : "Not chosen yet"),
    next: () => "Choose your learning path",
  },
];

const readinessLevel = (score) => {
  if (score >= 85) return "Interview ready";
  if (score >= 65) return "Nearly ready";
  if (score >= 40) return "Building up";
  return "Getting started";
};

const renderReadiness = () => {
  if (!readinessRing) return;
  const parts = READINESS_PARTS.map((part) => {
    const ratio = Math.min(Math.max(part.ratio(), 0), 1);
    return { ...part, ratio, earned: Math.round(part.weight * ratio) };
  });
  const score = Math.min(parts.reduce((sum, part) => sum + part.earned, 0), 100);

  const circumference = 2 * Math.PI * 42;
  readinessRing.innerHTML = `
    <svg viewBox="0 0 100 100" focusable="false" aria-hidden="true">
      <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="9"></circle>
      <circle cx="50" cy="50" r="42" fill="none" stroke="url(#readiness-gradient)" stroke-width="9"
        stroke-linecap="round" stroke-dasharray="${circumference}"
        stroke-dashoffset="${circumference * (1 - score / 100)}" transform="rotate(-90 50 50)"></circle>
      <defs>
        <linearGradient id="readiness-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffb000"></stop>
          <stop offset="1" stop-color="#ff5c00"></stop>
        </linearGradient>
      </defs>
    </svg>
    <strong>${score}<small>%</small></strong>`;
  readinessRing.setAttribute("aria-label", `Placement readiness ${score} percent: ${readinessLevel(score)}`);

  const level = document.querySelector("#readiness-level");
  if (level) level.textContent = readinessLevel(score);

  const list = document.querySelector("#readiness-parts");
  if (list) {
    list.replaceChildren(...parts.map((part) => {
      const item = document.createElement("li");
      const top = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = part.label;
      const points = document.createElement("span");
      points.textContent = `${part.earned}/${part.weight}`;
      top.append(name, points);
      const track = document.createElement("div");
      track.className = "readiness-bar";
      const fill = document.createElement("span");
      fill.style.width = `${part.ratio * 100}%`;
      track.append(fill);
      const detail = document.createElement("small");
      detail.textContent = part.detail();
      item.append(top, track, detail);
      return item;
    }));
  }

  const next = document.querySelector("#readiness-next");
  if (next) {
    const weakest = parts.filter((part) => part.ratio < 1).sort((a, b) => (b.weight - b.earned) - (a.weight - a.earned))[0];
    next.textContent = weakest ? `Next step: ${weakest.next()}.` : "You have completed every part of the score.";
  }
};

// ---- Courses, lessons and certificates ----
const courseGrid = document.querySelector("#course-grid");
const lessonList = document.querySelector("#lesson-list");
const certificateBox = document.querySelector("#certificate");
const courseIdFromUrl = () => new URLSearchParams(window.location.search).get("id") || "";
const lessonsDone = (courseId) => courseProgress[courseId] || [];
const courseById = (courseId) => courses.find((course) => course.id === courseId) || null;
const isCourseFinished = (course) => Boolean(course) && lessonsDone(course.id).length >= course.lessons.length;

const setCourseStatus = (message) => {
  const status = document.querySelector("#course-status");
  if (status) status.textContent = message;
};

const renderCourseList = () => {
  if (!courseGrid) return;
  if (!courses.length) {
    const empty = document.createElement("p");
    empty.className = "list-empty";
    empty.textContent = "No courses yet.";
    courseGrid.replaceChildren(empty);
    return;
  }
  courseGrid.replaceChildren(...courses.map((course) => {
    const done = lessonsDone(course.id).length;
    const percent = Math.round((done / course.lessons.length) * 100);
    const card = document.createElement("article");
    card.className = "course-card";
    card.dataset.done = String(done >= course.lessons.length);

    const path = document.createElement("span");
    path.className = "course-card-path";
    path.textContent = course.path || "Course";
    const title = document.createElement("h2");
    title.textContent = course.title;
    const summary = document.createElement("p");
    summary.textContent = course.summary;

    const bar = document.createElement("div");
    bar.className = "readiness-bar";
    const fill = document.createElement("span");
    fill.style.width = `${percent}%`;
    bar.append(fill);

    const meta = document.createElement("div");
    meta.className = "course-card-meta";
    const count = document.createElement("span");
    count.textContent = `${done} of ${course.lessons.length} lessons`;
    const pct = document.createElement("strong");
    pct.textContent = `${percent}%`;
    meta.append(count, pct);

    const open = document.createElement("a");
    open.className = "workspace-card-link";
    open.href = `${pageUrl("course/")}?id=${encodeURIComponent(course.id)}`;
    open.textContent = done === 0 ? "Start course →" : done >= course.lessons.length ? "Review course →" : "Continue course →";

    card.append(path, title, summary, bar, meta, open);
    if (certificates[course.id]) {
      const badge = document.createElement("a");
      badge.className = "course-certificate";
      badge.href = `${pageUrl("certificate/")}?course=${encodeURIComponent(course.id)}`;
      badge.textContent = "Certificate earned";
      card.append(badge);
    }
    return card;
  }));
};

const renderCoursePage = () => {
  if (!lessonList) return;
  const course = courseById(courseIdFromUrl());
  const setText = (id, text) => {
    const el = document.querySelector(id);
    if (el) el.textContent = text;
  };
  if (!course) {
    setText("#course-title", "Course not found");
    setText("#course-summary", "Pick a course from the courses page.");
    const empty = document.createElement("li");
    empty.className = "list-empty";
    empty.textContent = "No lessons to show.";
    lessonList.replaceChildren(empty);
    return;
  }
  document.title = `${course.title} — Code Init`;
  setText("#course-path", course.path || "Course");
  setText("#course-title", course.title);
  setText("#course-summary", course.summary);

  const done = lessonsDone(course.id);
  const percent = Math.round((done.length / course.lessons.length) * 100);
  setText("#course-progress-text", `${done.length} of ${course.lessons.length} lessons finished`);
  setText("#course-progress-percent", `${percent}%`);
  const bar = document.querySelector("#course-progress-bar");
  if (bar) bar.style.width = `${percent}%`;

  lessonList.replaceChildren(...course.lessons.map((lesson, index) => {
    const item = document.createElement("li");
    item.className = "lesson";
    item.dataset.done = String(done.includes(lesson.id));

    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = done.includes(lesson.id);
    const text = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = `${index + 1}. ${lesson.title}`;
    text.append(title);
    if (lesson.summary) {
      const summary = document.createElement("p");
      summary.textContent = lesson.summary;
      text.append(summary);
    }
    if (lesson.minutes) {
      const minutes = document.createElement("small");
      minutes.textContent = `${lesson.minutes} min`;
      text.append(minutes);
    }
    label.append(checkbox, text);
    item.append(label);

    checkbox.addEventListener("change", async () => {
      const wanted = checkbox.checked;
      checkbox.disabled = true;
      const next = wanted
        ? [...lessonsDone(course.id), lesson.id]
        : lessonsDone(course.id).filter((id) => id !== lesson.id);
      try {
        courseProgress[course.id] = await userData.saveCourseProgress(course.id, next);
        setCourseStatus(wanted ? "Lesson marked as finished" : "Lesson marked as not finished");
        logActivity(wanted ? "lesson_completed" : "lesson_reopened", `${wanted ? "Finished" : "Reopened"} lesson: ${lesson.title}`);
        if (isCourseFinished(course) && !certificates[course.id]) {
          try {
            certificates[course.id] = await userData.issueCertificate(course.id, course.title);
            setCourseStatus("Course finished. Your certificate is ready.");
          } catch {
            setCourseStatus("Course finished, but the certificate could not be created yet.");
          }
        }
        renderCoursePage();
        renderReadiness();
        renderStats();
      } catch {
        checkbox.checked = !wanted;
        checkbox.disabled = false;
        setCourseStatus("Could not save that lesson. Check your connection.");
      }
    });
    return item;
  }));

  const footer = document.querySelector("#course-footer");
  if (footer) {
    const finished = isCourseFinished(course);
    footer.hidden = !finished;
    const link = document.querySelector("#certificate-link");
    if (link) link.href = `${pageUrl("certificate/")}?course=${encodeURIComponent(course.id)}`;
    const text = document.querySelector("#course-done-text");
    if (text) {
      text.textContent = certificates[course.id]
        ? "Every lesson is finished and your certificate has been issued."
        : "Every lesson is finished.";
    }
  }
};

const renderCertificatePage = () => {
  if (!certificateBox) return;
  const status = document.querySelector("#certificate-status");
  const actions = document.querySelector("#certificate-actions");
  const requested = new URLSearchParams(window.location.search).get("course") || "";
  const earned = Object.keys(certificates);
  // Only fall back to another certificate when no particular course was asked for.
  const courseId = requested ? (certificates[requested] ? requested : "") : earned[0] || "";
  const certificate = certificates[courseId];

  if (!certificate) {
    certificateBox.hidden = true;
    if (actions) actions.hidden = true;
    if (status) {
      const name = courseById(requested)?.title;
      status.textContent = requested
        ? `No certificate yet for ${name || "that course"}. Finish every lesson to earn it.`
        : "No certificate yet. Finish every lesson in a course to earn one.";
    }
    return;
  }
  const setText = (id, text) => {
    const el = document.querySelector(id);
    if (el) el.textContent = text;
  };
  setText("#certificate-name", userData?.name || "Engineer");
  setText("#certificate-course", certificate.courseTitle || courseById(courseId)?.title || "Course");
  setText("#certificate-date", certificate.issuedAt
    ? new Intl.DateTimeFormat(undefined, { day: "numeric", month: "long", year: "numeric" }).format(certificate.issuedAt)
    : "");
  certificateBox.hidden = false;
  if (actions) actions.hidden = false;
  if (status) status.textContent = earned.length > 1 ? `You have ${earned.length} certificates.` : "";
};

document.querySelector("#print-certificate")?.addEventListener("click", () => window.print());

const loadCourses = async () => {
  if (!courseGrid && !lessonList && !certificateBox) return;
  try {
    const [list, saved] = await Promise.all([content.courses(), userData.loadCourseProgress()]);
    courses = list;
    courseProgress = saved.progress;
    certificates = saved.certificates;
    renderCourseList();
    renderCoursePage();
    renderCertificatePage();
    renderReadiness();
  } catch {
    setCourseStatus("Could not load your courses. Refresh to try again.");
    const status = document.querySelector("#certificate-status");
    if (status && certificateBox) status.textContent = "Could not load your certificate. Refresh to try again.";
  }
};

const gamesList = document.querySelector("#games-list");

const renderGames = (games) => {
  if (!gamesList) return;
  gamesList.replaceChildren(...games.map((game) => {
    const item = document.createElement("li");
    const title = document.createElement("strong");
    title.textContent = game.title;
    item.append(title);
    if (game.description) {
      const text = document.createElement("p");
      text.textContent = game.description;
      item.append(text);
    }
    if (game.link) {
      const link = document.createElement("a");
      link.className = "workspace-card-link";
      link.href = game.link.startsWith("#") ? new URL(game.link, SITE_URL).href : game.link;
      link.textContent = game.cta;
      item.append(link);
    }
    return item;
  }));
};

// Notices you add in the Firebase console, shown to every signed-in user.
const renderAnnouncements = (announcements) => {
  const host = document.querySelector("#announcements");
  if (!host) return;
  if (!announcements.length) {
    host.hidden = true;
    return;
  }
  host.hidden = false;
  host.replaceChildren(...announcements.map((item) => {
    const row = document.createElement("article");
    row.className = "announcement";
    const title = document.createElement("strong");
    title.textContent = item.title;
    row.append(title);
    if (item.body) {
      const body = document.createElement("p");
      body.textContent = item.body;
      row.append(body);
    }
    if (item.link && /^https?:\/\//.test(item.link)) {
      const link = document.createElement("a");
      link.href = item.link;
      link.textContent = "Read more";
      row.append(link);
    }
    if (item.at) {
      const time = document.createElement("time");
      time.dateTime = item.at.toISOString();
      time.textContent = loginDateFormat.format(item.at);
      row.append(time);
    }
    return row;
  }));
};

const renderBanner = () => {
  const banner = document.querySelector("#site-banner");
  if (!banner) return;
  banner.textContent = settings.announcementBanner;
  banner.hidden = !settings.announcementBanner;
};

// Fetches everything that is not user data: content, notices and settings.
const loadSiteContent = async () => {
  const [fetchedSettings, problems, games, announcements] = await Promise.all([
    content.settings(),
    content.practiceProblems(),
    gamesList ? content.games() : Promise.resolve([]),
    document.querySelector("#announcements") ? content.announcements() : Promise.resolve([]),
  ]);
  settings = fetchedSettings;
  practiceProblems = problems;
  renderBanner();
  renderPractice();
  renderStats();
  if (gamesList) renderGames(games);
  renderAnnouncements(announcements);
};

const loadMessagingPage = async () => {
  if (!userData || (!messageList && !deviceList)) return;
  const [messages, devices] = await Promise.allSettled([userData.listMessages(), userData.listDevices()]);
  if (messages.status === "fulfilled") renderMessages(messages.value);
  else {
    renderMessages([]);
    const status = document.querySelector("#message-status");
    if (status) status.textContent = "Could not load your messages. Refresh to try again.";
  }
  if (devices.status === "fulfilled") renderDevices(devices.value);
  else {
    renderDevices([]);
    const status = document.querySelector("#device-status");
    if (status) status.textContent = "Could not load your browsers. Refresh to try again.";
  }
};

// Shows a message that arrives while the page is open.
const showToast = ({ title, body, link }) => {
  let region = document.querySelector("#toast-region");
  if (!region) {
    region = document.createElement("div");
    region.id = "toast-region";
    region.className = "toast-region";
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    document.body.append(region);
  }
  const toast = document.createElement("div");
  toast.className = "toast";
  const heading = document.createElement("strong");
  heading.textContent = title;
  const text = document.createElement("p");
  text.textContent = body;
  toast.append(heading, text);
  if (link && /^https?:\/\//.test(link)) {
    const open = document.createElement("a");
    open.href = link;
    open.textContent = "Open";
    toast.append(open);
  }
  const close = document.createElement("button");
  close.type = "button";
  close.className = "toast-close";
  close.setAttribute("aria-label", "Dismiss notification");
  close.textContent = "×";
  close.addEventListener("click", () => toast.remove());
  toast.append(close);
  region.append(toast);
  window.setTimeout(() => toast.remove(), 10000);

  // Keep a copy in the account so it shows in the message history.
  userData?.saveMessage({ title, body, link })
    .then(() => loadMessagingPage())
    .catch(() => {});
};

const startMessaging = async (user) => {
  try {
    messagingApi = await createMessaging(app, user);
  } catch {
    renderNotifyState("unsupported");
    return;
  }
  renderNotifyState(messagingApi.status(notificationsEnabled));
  try {
    await messagingApi.resume(notificationsEnabled, showToast);
  } catch {
    // Token refresh failed; the switch still works when clicked.
  }
};

const toggleNotifications = async () => {
  const toggles = [...document.querySelectorAll("[data-notify-toggle]")];
  if (!messagingApi || !userData || !toggles.length) return;
  const wasOn = notifyState === "on";
  toggles.forEach((toggle) => { toggle.disabled = true; });
  try {
    let state;
    if (wasOn) {
      state = await messagingApi.disable();
      notificationsEnabled = false;
      await userData.saveNotificationsEnabled(false);
    } else {
      state = await messagingApi.enable(showToast);
      if (state === "on") {
        notificationsEnabled = true;
        await userData.saveNotificationsEnabled(true);
      }
    }
    renderNotifyState(state);
  } catch {
    renderNotifyState("error");
    toggles.forEach((toggle) => { toggle.disabled = false; });
  }
};

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-notify-toggle]")) toggleNotifications();
});

const setTaskStatus = (message) => {
  if (taskStatus) taskStatus.textContent = message;
};

const renderTasks = () => {
  if (!taskList) return;
  taskList.replaceChildren();
  if (!progress.tasks.length) {
    const empty = document.createElement("li");
    empty.className = "list-empty";
    empty.textContent = "No tasks yet. Add your first one above.";
    taskList.append(empty);
    return;
  }
  progress.tasks.forEach((task) => {
    const item = document.createElement("li");
    item.className = "task-item";
    item.dataset.done = String(task.done);

    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    const title = document.createElement("span");
    title.textContent = task.title;
    label.append(checkbox, title);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "task-delete";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Delete task: ${task.title}`);

    checkbox.addEventListener("change", async () => {
      const wanted = checkbox.checked;
      checkbox.disabled = true;
      try {
        await userData.setTaskDone(task, wanted);
        task.done = wanted;
        item.dataset.done = String(wanted);
        setTaskStatus(wanted ? "Task completed" : "Task moved back to pending");
        renderStats();
        logActivity(wanted ? "task_completed" : "task_reopened", `${wanted ? "Completed" : "Reopened"} task: ${task.title}`);
      } catch {
        checkbox.checked = !wanted;
        setTaskStatus("Could not update the task. Check your connection.");
      } finally {
        checkbox.disabled = false;
      }
    });

    remove.addEventListener("click", async () => {
      remove.disabled = true;
      try {
        await userData.deleteTask(task.id);
        progress.tasks = progress.tasks.filter((entry) => entry.id !== task.id);
        renderTasks();
        renderStats();
        setTaskStatus("Task deleted");
        logActivity("task_deleted", `Deleted task: ${task.title}`);
        taskInput?.focus();
      } catch {
        remove.disabled = false;
        setTaskStatus("Could not delete the task. Check your connection.");
      }
    });

    item.append(label, remove);
    taskList.append(item);
  });
};

const setPracticeStatus = (message) => {
  if (practiceStatus) practiceStatus.textContent = message;
};

const renderPractice = () => {
  if (!practiceList) return;
  const intro = document.querySelector("#practice-intro");
  if (intro) intro.textContent = settings.practiceIntro;
  practiceList.replaceChildren(...practiceProblems.map((problem) => {
    const item = document.createElement("li");
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = progress.practiceSolved.includes(problem.id);
    const text = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = problem.title;
    const path = document.createElement("small");
    path.textContent = problem.path;
    text.append(title, path);
    label.append(checkbox, text);
    item.append(label);

    checkbox.addEventListener("change", async () => {
      const previous = progress.practiceSolved;
      const next = checkbox.checked
        ? [...previous, problem.id]
        : previous.filter((id) => id !== problem.id);
      checkbox.disabled = true;
      try {
        progress.practiceSolved = await userData.savePracticeSolved(next);
        setPracticeStatus(checkbox.checked ? "Marked as solved" : "Marked as not solved");
        renderStats();
        logActivity(checkbox.checked ? "practice_solved" : "practice_unsolved", `${checkbox.checked ? "Solved" : "Unmarked"}: ${problem.title}`);
      } catch {
        checkbox.checked = !checkbox.checked;
        setPracticeStatus("Could not save your progress. Check your connection.");
      } finally {
        checkbox.disabled = false;
      }
    });
    return item;
  }));
};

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
    progress.hasNote = Boolean(quickNote.value.trim());
    renderStats();
    logActivity("note_saved", quickNote.value.trim() ? "Saved a note" : "Cleared the note");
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

const ACTIVITY_ICONS = {
  login: "→",
  task_added: "+",
  task_completed: "✓",
  task_reopened: "↺",
  task_deleted: "×",
  practice_solved: "★",
  practice_unsolved: "☆",
  note_saved: "✎",
  lesson_completed: "✓",
  lesson_reopened: "↺",
  focus_set: "◎",
};

// Shows sign-ins and logged actions together, newest first.
const renderActivity = () => {
  if (!activityFeed) return;
  const items = [
    ...signIns.map((login) => ({ type: "login", label: "Signed in", at: login.at })),
    ...activityLog,
  ]
    .filter((item) => item.at)
    .sort((a, b) => b.at - a.at)
    .slice(0, Number(activityFeed.dataset.limit) || 12);
  if (!items.length) {
    const empty = document.createElement("li");
    empty.className = "list-empty";
    empty.textContent = "Your actions will appear here.";
    activityFeed.replaceChildren(empty);
    return;
  }
  activityFeed.replaceChildren(...items.map((item) => {
    const row = document.createElement("li");
    row.dataset.type = item.type;
    const icon = document.createElement("span");
    icon.className = "activity-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = ACTIVITY_ICONS[item.type] || "•";
    const text = document.createElement("span");
    text.className = "activity-text";
    text.textContent = item.label;
    const time = document.createElement("time");
    time.dateTime = item.at.toISOString();
    time.textContent = loginDateFormat.format(item.at);
    row.append(icon, text, time);
    return row;
  }));
};

// Saves an action to this account's activity log and shows it straight away.
const logActivity = (type, label) => {
  if (!userData) return;
  activityLog.unshift({ type, label, at: new Date() });
  renderActivity();
  renderActivityChart();
  userData.logActivity(type, label).catch(() => {
    // The action itself already succeeded; a missing log entry is not shown as an error.
  });
};

const renderFocus = (pathKey, announce = false) => {
  const path = learningPaths[pathKey];
  if (!path) return;

  if (continueLearning) continueLearning.href = path.href;
  if (continueLabel) continueLabel.textContent = `Continue ${path.name}`;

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

  if (activityTime) {
    activityTime.textContent = `Active ${new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }).format(now)}`;
  }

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
    const data = await userData.load(
      currentPage === "activity" ? { loginCount: 50, activityCount: 50 }
        : activityChart ? { loginCount: 50, activityCount: 100 }
        : undefined,
    );

    let focus = data.activeLearningPath;
    if (!focus && legacy.focus) {
      focus = legacy.focus;
      await userData.saveFocus(focus);
    }
    if (focus) renderFocus(focus);
    progress.focus = focus;

    let note = data.note;
    if (!data.noteExists && legacy.note) {
      note = legacy.note;
      await userData.saveNote(note);
    }
    if (quickNote) quickNote.value = note;
    updateNoteCount();
    setNoteStatus(data.failed.note ? "Could not load your note. Refresh to try again." : "Notes save to your account");
    signIns = data.logins;
    activityLog = data.activity;
    renderActivity();
    renderActivityChart();

    notificationsEnabled = data.profile.notificationsEnabled === true;
    progress.hasNote = Boolean(note.trim());
    progress.practiceSolved = data.practiceSolved;
    progress.tasks = data.tasks;
    try {
      const streak = await userData.recordVisit(data.profile);
      progress.currentStreak = streak.currentStreak;
      progress.longestStreak = streak.longestStreak;
    } catch {
      // Show the saved streak if today's visit could not be recorded.
      progress.currentStreak = data.profile.currentStreak || 0;
      progress.longestStreak = data.profile.longestStreak || 0;
    }
    progress.loaded = true;

    renderTasks();
    renderPractice();
    renderStats();
    if (data.failed.tasks) setTaskStatus("Could not load your tasks. Refresh to try again.");
    if (data.failed.practice) setPracticeStatus("Could not load your practice progress. Refresh to try again.");
    if (taskInput) taskInput.disabled = false;
    if (taskAddButton) taskAddButton.disabled = false;
    await publishProgress();
    startHeartbeat();
    startMessaging(userData.user);
    loadMessagingPage();
  } catch {
    setNoteStatus("Could not load your saved data. Refresh to try again.");
    renderActivity();
    setTaskStatus("Could not load your tasks. Refresh to try again.");
    setPracticeStatus("Could not load your practice progress. Refresh to try again.");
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
    progress.focus = pathKey;
    renderStats();
    userData.saveFocus(pathKey).then(() => {
      logActivity("focus_set", `Chose the ${learningPaths[pathKey].name} path`);
    }).catch(() => {
      if (dashboardStatus) dashboardStatus.textContent = "Could not save your focus to your account. Check your connection.";
    });
  });
});

quickNote?.addEventListener("input", () => {
  updateNoteCount();
  if (noteStatus) noteStatus.textContent = "Unsaved changes";
});
saveNoteButton?.addEventListener("click", saveQuickNote);

taskForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!userData || !taskInput) return;
  const title = taskInput.value.trim();
  if (!title) {
    setTaskStatus("Type a task first.");
    taskInput.focus();
    return;
  }
  taskInput.disabled = true;
  if (taskAddButton) taskAddButton.disabled = true;
  try {
    const added = await userData.addTask(title);
    progress.tasks.push(added);
    taskInput.value = "";
    renderTasks();
    renderStats();
    setTaskStatus("Task added");
    logActivity("task_added", `Added task: ${added.title}`);
  } catch {
    setTaskStatus("Could not add the task. Check your connection.");
  } finally {
    taskInput.disabled = false;
    if (taskAddButton) taskAddButton.disabled = false;
    taskInput.focus();
  }
});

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
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") publishProgress();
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
      window.location.replace(LOGIN_URL.href);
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
    loadSiteContent();
    loadCourses();
    startLeaderboard();
  },
  () => setGateError("We could not verify your session. Please return to login and try again."),
);

logoutButton?.addEventListener("click", async () => {
  logoutButton.disabled = true;
  if (dashboardStatus) dashboardStatus.textContent = "Signing out…";

  try {
    await signOut(auth);
    window.location.replace(LOGIN_URL.href);
  } catch {
    logoutButton.disabled = false;
    if (dashboardStatus) dashboardStatus.textContent = "Unable to sign out. Please try again.";
  }
});
