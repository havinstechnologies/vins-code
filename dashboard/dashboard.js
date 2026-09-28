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
const continueLearning = document.querySelector("#continue-learning");
const continueLabel = document.querySelector("#continue-label");
const trackButtons = [...document.querySelectorAll("[data-track]")];
const trackCards = [...document.querySelectorAll("[data-track-card]")];
const activityTime = document.querySelector("#activity-time");
const quickNote = document.querySelector("#quick-note");
const saveNoteButton = document.querySelector("#save-note");
const noteStatus = document.querySelector("#note-status");
const noteCount = document.querySelector("#note-count");
const workspaceNavigationLinks = [...document.querySelectorAll("[data-workspace-link]")];
const activityFeed = document.querySelector("#activity-feed");
const scoreStreak = document.querySelector("#score-streak");
const streakWeek = document.querySelector("#streak-week");
const progressEls = Object.fromEntries(
  ["points", "points-detail", "streak", "streak-best", "badges", "practice", "pending", "done", "done-rate", "rank"]
    .map((key) => [key, document.querySelector(`#progress-${key}`)]),
);
let signIns = [];
let activityLog = [];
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
  { name: "Practice pro", earned: (p) => p.practiceSolved.length >= PRACTICE_PROBLEMS.length },
  { name: "Task finisher", earned: (p) => p.tasks.some((task) => task.done) },
];

const renderStats = () => {
  if (!progress.loaded) return;
  const earned = BADGES.filter((badge) => badge.earned(progress));
  const done = progress.tasks.filter((task) => task.done).length;
  const days = progress.currentStreak;
  if (statStreak) statStreak.textContent = `${days} ${days === 1 ? "day" : "days"}`;
  if (statBadges) statBadges.textContent = `${earned.length} / ${BADGES.length}`;
  if (statPractice) statPractice.textContent = `${progress.practiceSolved.length} / ${PRACTICE_PROBLEMS.length}`;
  if (statTasksPending) statTasksPending.textContent = String(progress.tasks.length - done);
  if (statTasksDone) statTasksDone.textContent = String(done);

  const solved = progress.practiceSolved.length;
  const points = computeScore({ practiceSolved: solved, tasksDone: done, currentStreak: days });
  const set = (key, text) => { if (progressEls[key]) progressEls[key].textContent = text; };
  set("points", String(points));
  set("points-detail", `Practice ${solved * SCORE_RULES.practicePoints} · Tasks ${Math.min(done, SCORE_RULES.taskPointsCap) * SCORE_RULES.taskPoints} · Streak ${days * SCORE_RULES.streakPoints}`);
  set("streak", `${days} ${days === 1 ? "day" : "days"}`);
  set("streak-best", `Best streak: ${progress.longestStreak} ${progress.longestStreak === 1 ? "day" : "days"}`);
  if (scoreStreak) scoreStreak.textContent = `${days} ${days === 1 ? "day" : "days"}`;
  renderStreakWeek();
  set("badges", `${earned.length} / ${BADGES.length}`);
  set("practice", `${solved} / ${PRACTICE_PROBLEMS.length}`);
  set("pending", String(progress.tasks.length - done));
  set("done", String(done));
  set("done-rate", progress.tasks.length ? `${Math.round((done / progress.tasks.length) * 100)}% of your tasks` : "No tasks yet");
  renderRank();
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
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });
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
      cell("", `${entry.practiceSolved} / ${PRACTICE_PROBLEMS.length}`, "solved"),
    );
    return row;
  }));
};

const startLeaderboard = () => {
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
  practiceList.replaceChildren(...PRACTICE_PROBLEMS.map((problem) => {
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
    .slice(0, 12);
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
  userData.logActivity(type, label).catch(() => {
    // The action itself already succeeded; a missing log entry is not shown as an error.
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
    startLeaderboard();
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
