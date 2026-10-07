// Advanced leaderboard: live podium, stats, search / sort / online filter and rich rows.
// Reads the shared leaderboard collection (any signed-in user can read; it holds names and numbers only).
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  getFirestore, collection, query, orderBy, limit, onSnapshot,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { cartoonAvatarURL } from "../shared/avatar.js";
import { loadAllAvatars } from "../shared/avatar-store.js";

let avatars = new Map();

const profileHref = (id) => `../profile/?u=${encodeURIComponent(id)}`;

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
const SORTS = {
  points: { label: "Points", get: (r) => r.points },
  streak: { label: "Streak", get: (r) => r.currentStreak },
  tasks: { label: "Tasks", get: (r) => r.tasksDone },
  practice: { label: "Practice", get: (r) => r.practiceSolved },
};

const host = document.getElementById("leaderboard");
let rows = [];
let me = null;
let sortKey = "points";
let search = "";
let onlineOnly = false;

// ---------- helpers ----------
const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const fmt = (n) => Number(n || 0).toLocaleString();
const isOnline = (r) => r.lastSeen && Date.now() - r.lastSeen.getTime() < ONLINE_MS;
const ago = (d) => {
  if (!d) return "Not seen yet";
  const s = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (s < 120) return "Online now";
  if (s < 3600) return `Active ${Math.round(s / 60)}m ago`;
  if (s < 86400) return `Active ${Math.round(s / 3600)}h ago`;
  return `Active ${Math.round(s / 86400)}d ago`;
};
const avatar = (r, size = "") => {
  // Cartoon avatar from the learner's id (photos are not shared on the leaderboard).
  const a = h("span", `lbp-avatar lbp-avatar-img ${size}`);
  const img = document.createElement("img");
  img.src = cartoonAvatarURL(r.id, avatars.get(r.id));
  img.alt = "";
  img.decoding = "async";
  a.append(img);
  a.setAttribute("aria-hidden", "true");
  if (isOnline(r)) a.dataset.online = "true";
  return a;
};

// ---------- layout ----------
host.classList.add("lbp-ready");
const ui = h("div", "lbp");
ui.innerHTML = `
  <div class="lbp-stats" id="lbp-stats"></div>
  <div class="lbp-podium" id="lbp-podium" aria-label="Top three learners"></div>
  <div class="lbp-me" id="lbp-me" hidden></div>
  <div class="lbp-controls">
    <label class="lbp-search"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <span class="visually-hidden">Search learners</span><input id="lbp-search" type="search" placeholder="Search learners" autocomplete="off"></label>
    <div class="lbp-seg" role="group" aria-label="Sort by" id="lbp-sort"></div>
    <button class="lbp-toggle" type="button" id="lbp-online" aria-pressed="false"><span class="lbp-dot" aria-hidden="true"></span>Online only</button>
  </div>
  <div class="lbp-list-head" aria-hidden="true"><span>#</span><span>Learner</span><span>Points</span><span>Streak</span><span>Tasks</span><span>Practice</span></div>
  <ol class="lbp-list" id="lbp-list" aria-label="Leaderboard"><li class="lbp-empty">Loading leaderboard…</li></ol>`;
host.querySelector(".leaderboard-head").after(ui);
const $ = (id) => ui.querySelector(`#${id}`);

Object.entries(SORTS).forEach(([key, s]) => {
  const b = h("button", "", s.label);
  b.type = "button";
  b.setAttribute("aria-pressed", String(key === sortKey));
  b.addEventListener("click", () => {
    sortKey = key;
    $("lbp-sort").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    renderList();
  });
  $("lbp-sort").append(b);
});
$("lbp-search").addEventListener("input", (e) => { search = e.target.value.trim().toLowerCase(); renderList(); });
$("lbp-online").addEventListener("click", (e) => {
  onlineOnly = !onlineOnly;
  e.currentTarget.setAttribute("aria-pressed", String(onlineOnly));
  renderList();
});

// ---------- render ----------
const ranked = () => [...rows].sort((a, b) => b.points - a.points || b.currentStreak - a.currentStreak).map((r, i) => ({ ...r, rank: i + 1 }));

function renderStats(all) {
  const online = all.filter(isOnline).length;
  const avg = all.length ? all.reduce((a, r) => a + r.points, 0) / all.length : 0;
  const mine = all.find((r) => r.id === me);
  const best = all.reduce((a, r) => Math.max(a, r.currentStreak), 0);
  const stats = [
    { label: "Learners", value: fmt(all.length), c: "#22d3ee" },
    { label: "Online now", value: fmt(online), c: "#53e69d", live: online > 0 },
    { label: "Average points", value: fmt(Math.round(avg)), c: "#a78bfa" },
    { label: "Top score", value: fmt(all[0]?.points || 0), c: "#ffb000" },
    { label: "Longest streak", value: `${fmt(best)}d`, c: "#ff7a45" },
    { label: "Your rank", value: mine ? `#${mine.rank}` : "—", c: "#f472b6" },
  ];
  $("lbp-stats").replaceChildren(...stats.map((s) => {
    const d = h("div", "lbp-stat");
    d.style.setProperty("--c", s.c);
    d.append(h("span", "lbp-stat-label", s.label), h("strong", "lbp-stat-value", s.value));
    if (s.live) d.dataset.live = "true";
    return d;
  }));
}

function renderPodium(all) {
  const top = all.slice(0, 3);
  if (!top.length) { $("lbp-podium").replaceChildren(); return; }
  const order = [top[1], top[0], top[2]].filter(Boolean);   // 2nd, 1st, 3rd
  const medal = ["🥇", "🥈", "🥉"];
  $("lbp-podium").replaceChildren(...order.map((r) => {
    const card = h("article", "lbp-pod");
    card.dataset.place = String(r.rank);
    if (r.id === me) card.dataset.me = "true";
    const crown = h("span", "lbp-pod-medal", medal[r.rank - 1]);
    crown.setAttribute("aria-hidden", "true");
    const name = h("a", "lbp-link lbp-pod-name", r.name);
    name.href = profileHref(r.id);
    const pts = h("span", "lbp-pod-pts");
    pts.append(h("b", "", fmt(r.points)), document.createTextNode(" pts"));
    const meta = h("span", "lbp-pod-meta", `🔥 ${r.currentStreak}d · ✓ ${r.tasksDone} · ◇ ${r.practiceSolved}`);
    const step = h("div", "lbp-pod-step", `#${r.rank}`);
    card.setAttribute("aria-label", `Rank ${r.rank}: ${r.name}, ${r.points} points`);
    card.append(crown, avatar(r, "lbp-avatar-lg"), name, pts, meta, step);
    if (r.id === me) card.append(h("span", "lbp-you", "You"));
    return card;
  }));
}

function renderMe(all) {
  const i = all.findIndex((r) => r.id === me);
  const box = $("lbp-me");
  if (i < 0) { box.hidden = true; return; }
  const r = all[i];
  const ahead = all[i - 1], behind = all[i + 1];
  const pct = all.length > 1 ? Math.round(((all.length - 1 - i) / (all.length - 1)) * 100) : 100;
  box.hidden = false;
  box.replaceChildren();
  const left = h("div", "lbp-me-left");
  left.append(h("span", "lbp-me-rank", `#${r.rank}`));
  const txt = h("div");
  txt.append(h("strong", "", "Your position"), h("span", "", `Ahead of ${pct}% of learners · ${fmt(r.points)} pts`));
  left.append(txt);
  const right = h("div", "lbp-me-right");
  const goal = ahead ? ahead.points - r.points + 1 : 0;
  right.append(h("span", "", ahead ? `${fmt(goal)} pts to pass #${ahead.rank} ${ahead.name}` : behind ? `Leading by ${fmt(r.points - behind.points)} pts` : "You're the only learner so far"));
  const track = h("div", "lbp-me-track");
  const fill = h("span");
  const span = ahead ? ahead.points - (behind ? behind.points : 0) : 1;
  fill.style.width = `${ahead ? Math.max(4, Math.min(100, ((r.points - (behind ? behind.points : 0)) / Math.max(1, span)) * 100)) : 100}%`;
  track.append(fill);
  right.append(track);
  box.append(left, right);
}

function renderList() {
  const all = ranked();
  const max = Math.max(1, ...all.map((r) => r.points));
  const maxStreak = Math.max(1, ...all.map((r) => r.currentStreak));
  const get = SORTS[sortKey].get;
  let view = all.filter((r) => (!search || r.name.toLowerCase().includes(search)) && (!onlineOnly || isOnline(r)));
  if (sortKey !== "points") view = [...view].sort((a, b) => get(b) - get(a) || a.rank - b.rank);
  if (!view.length) { $("lbp-list").replaceChildren(h("li", "lbp-empty", all.length ? "No learners match." : "No learners on the board yet.")); return; }
  $("lbp-list").replaceChildren(...view.map((r, i) => {
    const li = h("li", "lbp-row");
    li.style.setProperty("--i", Math.min(i, 20));
    li.dataset.place = String(r.rank);
    if (r.id === me) li.dataset.me = "true";
    const rank = h("span", "lbp-rank", r.rank <= 3 ? ["🥇", "🥈", "🥉"][r.rank - 1] : `#${r.rank}`);
    const who = h("span", "lbp-who");
    const nameWrap = h("span", "lbp-who-text");
    const nm = h("strong", "");
    const link = h("a", "lbp-link", r.name);
    link.href = profileHref(r.id);
    nm.append(link);
    if (r.id === me) nm.append(h("span", "lbp-you", "You"));
    nameWrap.append(nm, h("small", isOnline(r) ? "lbp-online" : "", ago(r.lastSeen)));
    who.append(avatar(r), nameWrap);
    const pts = h("span", "lbp-pts");
    const bar = h("span", "lbp-bar");
    const fill = h("span");
    fill.style.width = `${Math.max(2, (r.points / max) * 100)}%`;
    bar.append(fill);
    pts.append(h("b", "", fmt(r.points)), bar);
    const streak = h("span", "lbp-cell");
    const flame = h("b", "", `🔥 ${r.currentStreak}`);
    flame.style.setProperty("--heat", (r.currentStreak / maxStreak).toFixed(2));
    streak.append(flame, h("small", "", `best ${r.longestStreak}`));
    const rate = r.tasksTotal ? Math.round((r.tasksDone / r.tasksTotal) * 100) : 0;
    const tasks = h("span", "lbp-cell");
    const ring = h("span", "lbp-ring");
    ring.style.setProperty("--p", rate);
    ring.title = `${rate}% of tasks done`;
    tasks.append(h("b", "", `${r.tasksDone}/${r.tasksTotal}`), ring);
    const practice = h("span", "lbp-cell");
    practice.append(h("b", "", fmt(r.practiceSolved)), h("small", "", "solved"));
    li.setAttribute("aria-label", `Rank ${r.rank}, ${r.name}, ${r.points} points, streak ${r.currentStreak} days, tasks ${r.tasksDone} of ${r.tasksTotal}, practice ${r.practiceSolved}`);
    li.append(rank, who, pts, streak, tasks, practice);
    li.addEventListener("click", (e) => { if (!e.target.closest("a")) location.href = profileHref(r.id); });
    return li;
  }));
}

function renderAll() {
  const all = ranked();
  renderStats(all);
  renderPodium(all);
  renderMe(all);
  renderList();
}

// ---------- live data ----------
let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
const db = getFirestore(app, "default");
let unsub = null;
onAuthStateChanged(getAuth(app), (user) => {
  if (!user) return;
  me = user.uid;
  if (unsub) return;
  loadAllAvatars(db).then((m) => { avatars = m; if (rows.length) renderAll(); });
  unsub = onSnapshot(query(collection(db, "leaderboard"), orderBy("points", "desc"), limit(200)), (snap) => {
    rows = snap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id, name: typeof x.name === "string" && x.name ? x.name : "Learner",
        points: Number(x.points) || 0, currentStreak: Number(x.currentStreak) || 0, longestStreak: Number(x.longestStreak) || 0,
        tasksDone: Number(x.tasksDone) || 0, tasksTotal: Number(x.tasksTotal) || 0, practiceSolved: Number(x.practiceSolved) || 0,
        lastSeen: x.lastSeen && typeof x.lastSeen.toDate === "function" ? x.lastSeen.toDate() : null,
      };
    });
    renderAll();
  }, (err) => {
    console.error(err);
    $("lbp-list").replaceChildren(h("li", "lbp-empty", "Could not load the leaderboard. Refresh to try again."));
  });
});
// Refresh "Active Xm ago" labels and online state every 30s.
setInterval(() => { if (rows.length) renderAll(); }, 30000);

// Local preview hook (not used in production).
if (window.__lbMock) { me = window.__lbMock.me; rows = window.__lbMock.rows; renderAll(); }
