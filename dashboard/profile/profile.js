// Profile page: /dashboard/profile/ (your own) or /dashboard/profile/?u=<uid> (another learner).
// Other learners' profiles only use the shared leaderboard entry (name and progress numbers).
// Your own profile also shows private account details, which only you can read.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, query, orderBy, limit,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { avatarImg, cartoonAvatarURL, mascotStill } from "../../shared/avatar.js";
import { loadAvatar, saveAvatar } from "../../shared/avatar-store.js";
import { openAvatarEditor } from "./avatar-editor.js";
import { mascotSheets, createMascot } from "../../shared/mascot.js";

const firebaseConfig = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
  authDomain: "codeinit-bf520.firebaseapp.com",
  projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app",
  messagingSenderId: "85108962011",
  appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
  measurementId: "G-MQR44G1QYQ",
};
const ONLINE_MS = 2 * 60 * 1000;
const LEVEL = 100;
const PATHS = { "generative-ai": "Generative AI", "agentic-ai": "Agentic AI", fde: "Forward Deployed Engineering" };

const $ = (id) => document.getElementById(id);
const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const fmt = (n) => Number(n || 0).toLocaleString();
const toDate = (v) => (v && typeof v.toDate === "function" ? v.toDate() : v instanceof Date ? v : null);
const ago = (d) => {
  if (!d) return "Not active yet";
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < ONLINE_MS / 1000) return "Online now";
  if (s < 3600) return `Active ${Math.round(s / 60)} min ago`;
  if (s < 86400) return `Active ${Math.round(s / 3600)} h ago`;
  return `Active ${Math.round(s / 86400)} days ago`;
};

const BADGES = [
  { icon: "🌱", name: "First steps", test: (r) => r.points > 0, hint: "Earn your first points" },
  { icon: "🧩", name: "Problem solver", test: (r) => r.practiceSolved >= 1, hint: "Solve a practice problem" },
  { icon: "🔥", name: "On fire", test: (r) => r.longestStreak >= 3, hint: "Reach a 3-day streak" },
  { icon: "⚡", name: "Week warrior", test: (r) => r.longestStreak >= 7, hint: "Reach a 7-day streak" },
  { icon: "✅", name: "Task master", test: (r) => r.tasksDone >= 10, hint: "Complete 10 tasks" },
  { icon: "💯", name: "Centurion", test: (r) => r.points >= 100, hint: "Reach 100 points" },
  { icon: "🏅", name: "Top 3", test: (r) => r.rank > 0 && r.rank <= 3, hint: "Reach the top 3" },
  { icon: "👑", name: "Leader", test: (r) => r.rank === 1, hint: "Be #1 on the leaderboard" },
];

const norm = (id, x = {}) => ({
  id, name: typeof x.name === "string" && x.name ? x.name : "Learner",
  points: Number(x.points) || 0, currentStreak: Number(x.currentStreak) || 0, longestStreak: Number(x.longestStreak) || 0,
  tasksDone: Number(x.tasksDone) || 0, tasksTotal: Number(x.tasksTotal) || 0, practiceSolved: Number(x.practiceSolved) || 0,
  lastSeen: toDate(x.lastSeen),
});

function render({ person, board, isMe, meRow, user, priv, avatar = null, db = null }) {
  const pf = $("pf");
  pf.dataset.state = "ready";
  document.title = `${isMe ? "Your profile" : person.name} — Code Init`;

  // Hero
  let liveMascot = null;
  const paintAvatar = (cfg) => {
    pf.style.setProperty("--pf-cover", `url("${mascotStill(cfg) || cartoonAvatarURL(person.id, cfg)}")`);
    liveMascot?.destroy(); liveMascot = null;
    const sheets = mascotSheets(cfg);
    if (sheets) {
      // An interactive mascot: it follows the visitor's cursor and reacts when clicked.
      liveMascot = createMascot({ ...sheets, size: 150, label: `${person.name}'s mascot`, className: "pf-mascot" });
      $("pf-avatar").replaceChildren(liveMascot.el);
      $("pf-avatar").dataset.mascot = "true";
    } else {
      delete $("pf-avatar").dataset.mascot;
      const img = avatarImg({ seed: person.id, config: cfg, photoURL: isMe ? user.photoURL : null, name: person.name, size: 132, className: "pf-avatar" });
      $("pf-avatar").replaceChildren(img);
    }
    if (isMe) {
      const edit = h("button", "pf-edit");
      edit.type = "button";
      edit.setAttribute("aria-label", "Edit picture");
      edit.title = "Edit picture: cartoon or your photo";
      edit.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/></svg>';
      edit.addEventListener("click", openEditor);
      $("pf-avatar").append(edit);
    }
  };
  let current = avatar;
  const openEditor = () => openAvatarEditor({
    seed: person.id,
    config: current,
    onSave: async (cfg) => { current = db ? await saveAvatar(db, person.id, cfg) : cfg; paintAvatar(current); },
  });
  paintAvatar(current);
  // Arriving from the "Change your profile" hint (?edit=1) opens the picture editor straight away.
  if (isMe && new URLSearchParams(location.search).get("edit") === "1") {
    history.replaceState(null, "", location.pathname);
    setTimeout(openEditor, 450);
  }
  if (person.lastSeen && Date.now() - person.lastSeen.getTime() < ONLINE_MS) $("pf-avatar").dataset.online = "true";
  $("pf-name").textContent = person.name;
  $("pf-status").textContent = ago(person.lastSeen);
  const tags = [];
  if (person.rank) tags.push([person.rank <= 3 ? `${["🥇", "🥈", "🥉"][person.rank - 1]} Rank #${person.rank}` : `Rank #${person.rank}`, `place-${Math.min(person.rank, 4)}`]);
  tags.push([`Level ${Math.floor(person.points / LEVEL) + 1}`, "level"]);
  if (isMe) tags.push(["You", "you"]);
  $("pf-tags").replaceChildren(...tags.map(([t, c]) => h("span", `pf-tag pf-tag-${c}`, t)));
  const actions = isMe
    ? [["../python/", "Open Python"], ["../leaderboard/", "Leaderboard"]]
    : [["../profile/", "My profile"], ["../leaderboard/", "Leaderboard"]];
  $("pf-actions").replaceChildren(...actions.map(([href, t], i) => { const a = h("a", i ? "pf-btn" : "pf-btn pf-btn-primary", t); a.href = href; return a; }));
  if (isMe) {
    const b = h("button", "pf-btn pf-btn-edit", "✏️ Edit picture");
    b.type = "button";
    b.addEventListener("click", openEditor);
    $("pf-actions").prepend(b);
  }

  // Level
  const lvl = Math.floor(person.points / LEVEL) + 1, into = person.points % LEVEL;
  $("pf-level-meta").textContent = `${LEVEL - into} pts to Level ${lvl + 1}`;
  const level = $("pf-level");
  level.replaceChildren();
  const ring = h("div", "pf-level-ring");
  ring.style.setProperty("--p", Math.round((into / LEVEL) * 100));
  ring.append(h("strong", "", String(lvl)), h("small", "", "level"));
  const info = h("div", "pf-level-info");
  const track = h("div", "pf-level-track");
  const fill = h("span");
  fill.style.width = `${(into / LEVEL) * 100}%`;
  track.append(fill);
  info.append(h("strong", "", `${fmt(person.points)} total points`), track, h("small", "", `${into} / ${LEVEL} this level`));
  level.append(ring, info);

  // Badges
  const earned = BADGES.filter((b) => b.test(person));
  $("pf-badges-meta").textContent = `${earned.length} of ${BADGES.length}`;
  $("pf-badges").replaceChildren(...BADGES.map((b) => {
    const on = b.test(person);
    const li = h("li", "pf-badge");
    li.dataset.on = String(on);
    li.title = on ? b.name : `Locked: ${b.hint}`;
    li.append(h("span", "pf-badge-icon", b.icon), h("span", "pf-badge-name", b.name));
    return li;
  }));

  // Compare (when viewing someone else)
  if (!isMe && meRow) {
    $("pf-compare-card").hidden = false;
    $("pf-compare-name").textContent = person.name;
    const diff = meRow.points - person.points;
    $("pf-compare-meta").textContent = diff === 0 ? "Tied on points" : diff > 0 ? `You lead by ${fmt(diff)} pts` : `${fmt(-diff)} pts behind`;
    const rowsC = [["Points", "points"], ["Current streak", "currentStreak"], ["Best streak", "longestStreak"], ["Tasks done", "tasksDone"], ["Practice solved", "practiceSolved"]];
    $("pf-compare").replaceChildren(...rowsC.map(([label, k]) => {
      const a = meRow[k], b = person[k], max = Math.max(1, a, b);
      const li = h("li");
      const you = h("div", "pf-cmp-side pf-cmp-you");
      const yb = h("span", "pf-cmp-bar"); yb.style.width = `${(a / max) * 100}%`;
      you.append(h("b", "", fmt(a)), yb);
      const them = h("div", "pf-cmp-side pf-cmp-them");
      const tb = h("span", "pf-cmp-bar"); tb.style.width = `${(b / max) * 100}%`;
      them.append(tb, h("b", "", fmt(b)));
      if (a > b) li.dataset.win = "you"; else if (b > a) li.dataset.win = "them";
      li.append(you, h("span", "pf-cmp-label", label), them);
      return li;
    }));
  }

  // Private account details (own profile only)
  if (isMe && priv) {
    $("pf-private").hidden = false;
    const items = [
      ["Email", user.email || "—"],
      ["Learning path", PATHS[priv.profile?.activeLearningPath] || "Not chosen"],
      ["Last sign-in", toDate(priv.profile?.lastLoginAt)?.toLocaleString() || "—"],
      ["Account created", user.metadata?.creationTime ? new Date(user.metadata.creationTime).toLocaleDateString() : "—"],
      ["Python files", fmt(priv.pyFiles)],
      ["Actions in the last 30 days", fmt(priv.recent)],
    ];
    $("pf-dl").replaceChildren(...items.map(([k, v]) => { const d = h("div"); d.append(h("dt", "", k), h("dd", "", v)); return d; }));
  }
}

function notFound() {
  $("pf").dataset.state = "ready";
  $("pf-name").textContent = "Profile not found";
  $("pf-status").textContent = "This learner is not on the leaderboard yet.";
  $("pf-avatar").replaceChildren(avatarImg({ seed: "unknown", size: 132, className: "pf-avatar" }));
}

let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
const db = getFirestore(app, "default");
let done = false;
onAuthStateChanged(getAuth(app), async (user) => {
  if (!user || done) return;
  done = true;
  const wanted = new URLSearchParams(location.search).get("u");
  const target = wanted && /^[A-Za-z0-9_-]{1,128}$/.test(wanted) ? wanted : user.uid;
  const isMe = target === user.uid;
  try {
    const snap = await getDocs(query(collection(db, "leaderboard"), orderBy("points", "desc"), limit(500)));
    const board = snap.docs.map((d, i) => ({ ...norm(d.id, d.data()), rank: i + 1 }));
    let person = board.find((r) => r.id === target);
    const meRow = board.find((r) => r.id === user.uid) || null;
    let priv = null;
    if (isMe) {
      const since = Date.now() - 30 * 86400000;
      const [profile, py, act] = await Promise.all([
        getDoc(doc(db, "users", user.uid)).then((d) => (d.exists() ? d.data() : {})).catch(() => ({})),
        getDocs(collection(db, "users", user.uid, "pythonFiles")).then((s) => s.size).catch(() => 0),
        getDocs(query(collection(db, "users", user.uid, "activity"), orderBy("at", "desc"), limit(500)))
          .then((s) => s.docs.filter((d) => (toDate(d.data().at)?.getTime() || 0) >= since).length).catch(() => 0),
      ]);
      priv = { profile, pyFiles: py, recent: act };
      if (!person) person = { ...norm(user.uid, { name: profile.name || user.displayName || user.email?.split("@")[0], currentStreak: profile.currentStreak, longestStreak: profile.longestStreak }), rank: 0 };
    }
    if (!person) { notFound(); return; }
    const avatar = await loadAvatar(db, target);
    render({ person, board, isMe, meRow, user, priv, avatar, db });
  } catch (error) {
    console.error(error);
    $("pf").dataset.state = "ready";
    $("pf-name").textContent = "Could not load this profile";
    $("pf-status").textContent = "Check your connection and refresh.";
  }
});

// Local preview hook (not used in production).
if (window.__pfMock) render(window.__pfMock);
