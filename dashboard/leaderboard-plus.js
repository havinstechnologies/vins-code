// Advanced leaderboard: live podium, stats, search / sort / online filter and rich rows.
// Reads the shared leaderboard collection (any signed-in user can read; it holds names and numbers only).
// Rendering is keyed and in-place: live updates move rows smoothly (FLIP) and tween numbers instead of
// rebuilding the DOM, so nothing flickers, replays its entrance animation, or reloads avatars.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  getFirestore, collection, query, orderBy, limit, onSnapshot,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { avatarSrc } from "../shared/avatar.js";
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
  practice: { label: "Practice", get: (r) => r.practicePoints },
  tests: { label: "Tests", get: (r) => r.testPoints },
  static: { label: "Static", get: (r) => r.taskPoints },
  play: { label: "Play", get: (r) => r.playPoints - r.practicePoints },
};
const MEDALS = ["🥇", "🥈", "🥉"];
const EASE = "cubic-bezier(.22,.9,.24,1)";
const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const host = document.getElementById("leaderboard");
let rows = [];
let me = null;
let sortKey = "points";
let search = "";
let onlineOnly = false;
let firstPaint = true;

// ---------- helpers ----------
const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const fmt = (n) => Number(n || 0).toLocaleString();
const isOnline = (r) => Boolean(r.lastSeen && Date.now() - r.lastSeen.getTime() < ONLINE_MS);
const ago = (d) => {
  if (!d) return "Not seen yet";
  const s = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (s < 120) return "Online now";
  if (s < 3600) return `Active ${Math.round(s / 60)}m ago`;
  if (s < 86400) return `Active ${Math.round(s / 3600)}h ago`;
  return `Active ${Math.round(s / 86400)}d ago`;
};
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const setAttr = (el, name, value) => { if (el.getAttribute(name) !== value) el.setAttribute(name, value); };
const setFlag = (el, name, on) => { if (on) el.dataset[name] = "true"; else delete el.dataset[name]; };
const animate = (el, frames, options) => (reduceMotion || !el.animate ? null : el.animate(frames, options));

// Smoothly counts a number element from its last value to the new one.
function tweenNumber(el, to, { prefix = "", suffix = "", duration = 700 } = {}) {
  const from = Number(el.dataset.value ?? 0);
  el.dataset.value = String(to);
  cancelAnimationFrame(el._raf || 0);
  if (reduceMotion || from === to) { setText(el, `${prefix}${fmt(to)}${suffix}`); return; }
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - t) ** 3;
    setText(el, `${prefix}${fmt(Math.round(from + (to - from) * eased))}${suffix}`);
    if (t < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}

function makeAvatar(size = "") {
  const wrap = h("span", `lbp-avatar lbp-avatar-img ${size}`);
  const img = document.createElement("img");
  img.alt = ""; img.decoding = "async"; img.loading = "lazy";
  wrap.append(img);
  wrap.setAttribute("aria-hidden", "true");
  return wrap;
}
function updateAvatar(wrap, r) {
  const img = wrap.firstElementChild;
  const src = avatarSrc(r.id, avatars.get(r.id));
  if (img.getAttribute("src") !== src) img.setAttribute("src", src);
  setFlag(wrap, "online", isOnline(r));
}

// ---------- layout (built once) ----------
host.classList.add("lbp-ready");
const ui = h("div", "lbp");
ui.innerHTML = `
  <div class="lbp-stats" id="lbp-stats"></div>
  <div class="lbp-podium" id="lbp-podium" aria-label="Top three learners"></div>
  <div class="lbp-me" id="lbp-me" hidden></div>
  <div class="lbp-controls">
    <label class="lbp-search"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <span class="visually-hidden">Search learners</span><input id="lbp-search" type="search" placeholder="Search learners" autocomplete="off"></label>
    <div class="lbp-seg" role="group" aria-label="Sort by" id="lbp-sort"><span class="lbp-seg-pill" aria-hidden="true"></span></div>
    <button class="lbp-toggle" type="button" id="lbp-online" aria-pressed="false"><span class="lbp-dot" aria-hidden="true"></span>Online only</button>
  </div>
  <div class="lbp-list-head" aria-hidden="true"><span>#</span><span>Learner</span><span>Points</span><span>Streak</span><span>Tasks</span><span>Practice</span><span>Tests</span><span>Static</span><span>Play</span></div>
  <ol class="lbp-list" id="lbp-list" aria-label="Leaderboard"></ol>`;
host.querySelector(".leaderboard-head").after(ui);
const $ = (id) => ui.querySelector(`#${id}`);
const listEl = $("lbp-list");
const emptyEl = h("li", "lbp-empty lbp-skeleton-wrap");
emptyEl.append(...Array.from({ length: 5 }, () => h("span", "lbp-skeleton")));
listEl.append(emptyEl);

// Sort segmented control with a sliding pill.
const segEl = $("lbp-sort");
const pill = segEl.querySelector(".lbp-seg-pill");
function movePill() {
  const active = segEl.querySelector('button[aria-pressed="true"]');
  if (!active) return;
  pill.style.width = `${active.offsetWidth}px`;
  pill.style.transform = `translateX(${active.offsetLeft - 3}px)`;
}
Object.entries(SORTS).forEach(([key, s]) => {
  const b = h("button", "", s.label);
  b.type = "button";
  b.setAttribute("aria-pressed", String(key === sortKey));
  b.addEventListener("click", () => {
    if (sortKey === key) return;
    sortKey = key;
    segEl.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    movePill();
    renderList();
  });
  segEl.append(b);
});
requestAnimationFrame(movePill);
window.addEventListener("resize", movePill);
let searchTimer = 0;
$("lbp-search").addEventListener("input", (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { search = e.target.value.trim().toLowerCase(); renderList(); }, 90);
});
$("lbp-online").addEventListener("click", (e) => {
  onlineOnly = !onlineOnly;
  e.currentTarget.setAttribute("aria-pressed", String(onlineOnly));
  renderList();
});

// ---------- stats (built once, numbers tween) ----------
const STAT_DEFS = [
  { key: "learners", label: "Learners", c: "#22d3ee" },
  { key: "online", label: "Online now", c: "#53e69d" },
  { key: "avg", label: "Average points", c: "#a78bfa" },
  { key: "top", label: "Top score", c: "#ffb000" },
  { key: "streak", label: "Longest streak", c: "#ff7a45", suffix: "d" },
  { key: "rank", label: "Your rank", c: "#f472b6", prefix: "#" },
];
const statEls = new Map(STAT_DEFS.map((s, i) => {
  const d = h("div", "lbp-stat");
  d.style.setProperty("--c", s.c);
  d.style.setProperty("--i", i);
  const value = h("strong", "lbp-stat-value", "—");
  d.append(h("span", "lbp-stat-label", s.label), value);
  $("lbp-stats").append(d);
  return [s.key, { box: d, value, def: s }];
}));

function renderStats(all) {
  const online = all.filter(isOnline).length;
  const avg = all.length ? all.reduce((a, r) => a + r.points, 0) / all.length : 0;
  const mine = all.find((r) => r.id === me);
  const values = {
    learners: all.length, online, avg: Math.round(avg), top: all[0]?.points || 0,
    streak: all.reduce((a, r) => Math.max(a, r.currentStreak), 0), rank: mine ? mine.rank : null,
  };
  for (const [key, { box, value, def }] of statEls) {
    if (values[key] === null) { delete value.dataset.value; setText(value, "—"); continue; }
    tweenNumber(value, values[key], { prefix: def.prefix, suffix: def.suffix });
  }
  setFlag(statEls.get("online").box, "live", online > 0);
}

// ---------- podium (3 fixed cards, contents update in place) ----------
const podEls = [2, 1, 3].map((place) => {
  const card = h("article", "lbp-pod");
  card.dataset.place = String(place);
  const medal = h("span", "lbp-pod-medal", MEDALS[place - 1]);
  medal.setAttribute("aria-hidden", "true");
  const av = makeAvatar("lbp-avatar-lg");
  const name = h("a", "lbp-link lbp-pod-name");
  const pts = h("span", "lbp-pod-pts");
  const ptsB = h("b", "", "0");
  pts.append(ptsB, document.createTextNode(" pts"));
  const meta = h("span", "lbp-pod-meta");
  const you = h("span", "lbp-you", "You");
  card.append(medal, av, name, pts, meta, h("div", "lbp-pod-step", `#${place}`), you);
  card.hidden = true;
  $("lbp-podium").append(card);
  return { place, card, av, name, ptsB, meta, you, id: null };
});

function renderPodium(all) {
  for (const pod of podEls) {
    const r = all[pod.place - 1];
    pod.card.hidden = !r;
    if (!r) { pod.id = null; continue; }
    const changed = pod.id !== null && pod.id !== r.id;
    pod.id = r.id;
    updateAvatar(pod.av, r);
    setText(pod.name, r.name);
    setAttr(pod.name, "href", profileHref(r.id));
    tweenNumber(pod.ptsB, r.points, { duration: 900 });
    setText(pod.meta, `🔥 ${r.currentStreak}d · ✓ ${r.tasksDone} · ◇ ${r.practiceSolved}`);
    setFlag(pod.card, "me", r.id === me);
    pod.you.hidden = r.id !== me;
    setAttr(pod.card, "aria-label", `Rank ${r.rank}: ${r.name}, ${r.points} points`);
    if (changed) animate(pod.card, [{ transform: "scale(.94)", opacity: 0.4 }, { transform: "scale(1.02)", opacity: 1 }, { transform: "none" }], { duration: 520, easing: EASE });
  }
}

// ---------- your position (built once) ----------
const meEls = (() => {
  const box = $("lbp-me");
  const left = h("div", "lbp-me-left");
  const rank = h("span", "lbp-me-rank", "#–");
  const txt = h("div");
  const sub = h("span");
  txt.append(h("strong", "", "Your position"), sub);
  left.append(rank, txt);
  const right = h("div", "lbp-me-right");
  const goal = h("span");
  const track = h("div", "lbp-me-track");
  const fill = h("span");
  track.append(fill);
  right.append(goal, track);
  box.append(left, right);
  return { box, rank, sub, goal, fill };
})();

function renderMe(all) {
  const i = all.findIndex((r) => r.id === me);
  if (i < 0) { meEls.box.hidden = true; return; }
  const r = all[i];
  const ahead = all[i - 1], behind = all[i + 1];
  const pct = all.length > 1 ? Math.round(((all.length - 1 - i) / (all.length - 1)) * 100) : 100;
  meEls.box.hidden = false;
  tweenNumber(meEls.rank, r.rank, { prefix: "#" });
  setText(meEls.sub, `Ahead of ${pct}% of learners · ${fmt(r.points)} pts`);
  setText(meEls.goal, ahead ? `${fmt(ahead.points - r.points + 1)} pts to pass #${ahead.rank} ${ahead.name}`
    : behind ? `Leading by ${fmt(r.points - behind.points)} pts` : "You're the only learner so far");
  const floor = behind ? behind.points : 0;
  const width = ahead ? Math.max(4, Math.min(100, ((r.points - floor) / Math.max(1, ahead.points - floor)) * 100)) : 100;
  requestAnimationFrame(() => { meEls.fill.style.width = `${width}%`; });
}

// ---------- list (keyed rows, FLIP reordering) ----------
const rowEls = new Map();

function createRow(id) {
  const li = h("li", "lbp-row");
  const refs = {};
  refs.rank = h("span", "lbp-rank");
  const who = h("span", "lbp-who");
  refs.av = makeAvatar();
  const nameWrap = h("span", "lbp-who-text");
  const nm = h("strong", "");
  refs.link = h("a", "lbp-link");
  refs.you = h("span", "lbp-you", "You");
  nm.append(refs.link, refs.you);
  refs.status = h("small", "");
  nameWrap.append(nm, refs.status);
  who.append(refs.av, nameWrap);
  const pts = h("span", "lbp-pts");
  refs.pts = h("b", "", "0");
  const bar = h("span", "lbp-bar");
  refs.fill = h("span");
  bar.append(refs.fill);
  pts.append(refs.pts, bar);
  const streak = h("span", "lbp-cell");
  refs.flame = h("b", "");
  refs.best = h("small", "");
  streak.append(refs.flame, refs.best);
  const tasks = h("span", "lbp-cell");
  refs.tasks = h("b", "");
  refs.ring = h("span", "lbp-ring");
  tasks.append(refs.tasks, refs.ring);
  const practice = h("span", "lbp-cell");
  refs.practice = h("b", "", "0");
  practice.append(refs.practice, h("small", "", "practice pts"));
  const tests = h("span", "lbp-cell");
  refs.tests = h("b", "", "0");
  tests.append(refs.tests, h("small", "", "test pts"));
  const statics = h("span", "lbp-cell");
  refs.statics = h("b", "", "0");
  statics.append(refs.statics, h("small", "", "static pts"));
  const play = h("span", "lbp-cell");
  refs.play = h("b", "", "0");
  play.append(refs.play, h("small", "", "games + dynamic"));
  li.append(refs.rank, who, pts, streak, tasks, practice, tests, statics, play);
  li.addEventListener("click", (e) => { if (!e.target.closest("a")) location.href = profileHref(id); });
  li._refs = refs;
  li._id = id;
  return li;
}

function updateRow(li, r, max, maxStreak) {
  const x = li._refs;
  const prevRank = Number(li.dataset.place || 0);
  li.dataset.place = String(r.rank);
  setFlag(li, "me", r.id === me);
  setText(x.rank, r.rank <= 3 ? MEDALS[r.rank - 1] : `#${r.rank}`);
  updateAvatar(x.av, r);
  setText(x.link, r.name);
  setAttr(x.link, "href", profileHref(r.id));
  x.you.hidden = r.id !== me;
  setText(x.status, ago(r.lastSeen));
  x.status.className = isOnline(r) ? "lbp-online" : "";
  tweenNumber(x.pts, r.points);
  const width = `${Math.max(2, (r.points / max) * 100)}%`;
  if (x.fill.style.width !== width) requestAnimationFrame(() => { x.fill.style.width = width; });
  setText(x.flame, `🔥 ${r.currentStreak}`);
  x.flame.style.setProperty("--heat", (r.currentStreak / maxStreak).toFixed(2));
  setText(x.best, `best ${r.longestStreak}`);
  const rate = r.tasksTotal ? Math.round((r.tasksDone / r.tasksTotal) * 100) : 0;
  setText(x.tasks, `${r.tasksDone}/${r.tasksTotal}`);
  x.ring.style.setProperty("--p", rate);
  x.ring.title = `${rate}% of tasks done`;
  tweenNumber(x.practice, r.practicePoints || 0);
  x.practice.title = `${r.practiceDays || 0} day${r.practiceDays === 1 ? "" : "s"} practised (50 pts a day) · ${r.practiceSolved} practice problems solved`;
  tweenNumber(x.tests, r.testPoints);
  tweenNumber(x.statics, r.taskPoints || 0);
  tweenNumber(x.play, (r.playPoints || 0) - (r.practicePoints || 0));
  x.play.title = `Games ${r.gamePoints || 0} pts · ${r.dynamicSolved || 0} dynamic tasks, ${r.dynamicPoints || 0} pts (30 each)`;
  setAttr(li, "aria-label", `Rank ${r.rank}, ${r.name}, ${r.points} points, streak ${r.currentStreak} days, tasks ${r.tasksDone} of ${r.tasksTotal}, practice points ${r.practicePoints || 0}, test points ${r.testPoints}, static task points ${r.taskPoints || 0}, games and dynamic task points ${(r.playPoints || 0) - (r.practicePoints || 0)}`);
  // A rank improvement gets a short glow so live changes are easy to follow.
  if (prevRank && r.rank < prevRank) animate(li, [{ boxShadow: "0 0 0 1px rgba(83,230,157,.7), 0 0 26px -6px rgba(83,230,157,.6)" }, { boxShadow: "0 0 0 0 rgba(83,230,157,0)" }], { duration: 1400, easing: "ease-out" });
}

function renderList() {
  const all = ranked();
  const max = Math.max(1, ...all.map((r) => r.points));
  const maxStreak = Math.max(1, ...all.map((r) => r.currentStreak));
  const get = SORTS[sortKey].get;
  let view = all.filter((r) => (!search || r.name.toLowerCase().includes(search)) && (!onlineOnly || isOnline(r)));
  if (sortKey !== "points") view = [...view].sort((a, b) => get(b) - get(a) || a.rank - b.rank);

  // FLIP step 1: remember where every visible row is now.
  const before = new Map();
  for (const [id, li] of rowEls) if (li.isConnected) before.set(id, li.getBoundingClientRect().top);

  const keep = new Set(view.map((r) => r.id));
  for (const [id, li] of rowEls) {
    if (keep.has(id)) continue;
    rowEls.delete(id);
    li.remove(); // removed immediately so remaining rows glide into place without a late jump
  }

  const ordered = view.map((r) => {
    let li = rowEls.get(r.id);
    if (!li) { li = createRow(r.id); rowEls.set(r.id, li); }
    updateRow(li, r, max, maxStreak);
    return li;
  });

  if (!view.length) {
    emptyEl.className = "lbp-empty";
    emptyEl.replaceChildren(all.length ? "No learners match." : "No learners on the board yet.");
    if (!emptyEl.isConnected) listEl.append(emptyEl);
  } else emptyEl.remove();

  // Re-append in order (existing nodes are moved, not rebuilt).
  for (const li of ordered) listEl.append(li);

  // FLIP step 2: animate rows from their old position to the new one; brand-new rows fade up.
  ordered.forEach((li, i) => {
    const top = before.get(li._id);
    if (top === undefined) {
      animate(li, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
        { duration: 420, delay: firstPaint ? Math.min(i, 14) * 32 : 0, easing: EASE, fill: "backwards" });
      return;
    }
    const dy = top - li.getBoundingClientRect().top;
    if (Math.abs(dy) > 1) animate(li, [{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 520, easing: EASE });
  });
}

// ---------- render ----------
const ranked = () => [...rows].sort((a, b) => b.points - a.points || b.currentStreak - a.currentStreak).map((r, i) => ({ ...r, rank: i + 1 }));

function renderAll() {
  const all = ranked();
  renderStats(all);
  renderPodium(all);
  renderMe(all);
  renderList();
  if (firstPaint) { firstPaint = false; ui.dataset.ready = "true"; }
}

// Coalesce bursts of snapshot events into one frame.
let pending = 0;
const scheduleRender = () => { if (!pending) pending = requestAnimationFrame(() => { pending = 0; renderAll(); }); };

// ---------- live data ----------
let learnRows = [];
let testRows = new Map();
let taskRows = new Map();   // static task points (dashboard/tasks): days, quizzes, subtopic steps and tests
let playRows = new Map();   // Games best scores, solved Dynamic tasks and practice days (dashboard/play-sync.js)
// Points from the other boards for one learner, added to their total.
function extra(id) {
  const n = (map) => Number(map.get(id)?.points) || 0;
  const p = playRows.get(id) || {};
  return {
    testPoints: n(testRows), taskPoints: n(taskRows), playPoints: n(playRows),
    gamePoints: Number(p.gamePoints) || 0, dynamicSolved: Number(p.dynamicSolved) || 0, dynamicPoints: Number(p.dynamicPoints) || 0,
    practiceDays: Number(p.practiceDays) || 0, practicePoints: Number(p.practicePoints) || 0,
  };
}
const extraTotal = (x) => x.testPoints + x.taskPoints + x.playPoints;
function mergeRows() {
  const seen = new Set();
  rows = learnRows.map((r) => {
    seen.add(r.id);
    const x = extra(r.id);
    return { ...r, ...x, points: r.learnPoints + extraTotal(x) };
  });
  for (const [id, d] of [...testRows, ...taskRows, ...playRows]) {
    if (seen.has(id)) continue;
    seen.add(id);
    const x = extra(id);
    rows.push({
      id, name: typeof d.name === "string" && d.name ? d.name : "Learner", learnPoints: 0, ...x, points: extraTotal(x),
      currentStreak: 0, longestStreak: 0, tasksDone: 0, tasksTotal: 0, practiceSolved: 0,
      lastSeen: d.updatedAt && typeof d.updatedAt.toDate === "function" ? d.updatedAt.toDate() : null,
    });
  }
  scheduleRender();
}
let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
const db = getFirestore(app, "default");
let unsub = null;
onAuthStateChanged(getAuth(app), (user) => {
  if (!user) return;
  me = user.uid;
  if (unsub) return;
  loadAllAvatars(db).then((m) => { avatars = m; if (rows.length) scheduleRender(); });
  const onError = (err) => {
    console.error(err);
    emptyEl.className = "lbp-empty";
    emptyEl.replaceChildren("Could not load the leaderboard. Refresh to try again.");
    if (!emptyEl.isConnected) listEl.append(emptyEl);
  };
  unsub = onSnapshot(query(collection(db, "leaderboard"), orderBy("points", "desc"), limit(200)), (snap) => {
    learnRows = snap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id, name: typeof x.name === "string" && x.name ? x.name : "Learner",
        learnPoints: Number(x.points) || 0, currentStreak: Number(x.currentStreak) || 0, longestStreak: Number(x.longestStreak) || 0,
        tasksDone: Number(x.tasksDone) || 0, tasksTotal: Number(x.tasksTotal) || 0, practiceSolved: Number(x.practiceSolved) || 0,
        lastSeen: x.lastSeen && typeof x.lastSeen.toDate === "function" ? x.lastSeen.toDate() : null,
      };
    });
    mergeRows();
  }, onError);
  // Test points (written by the test backend): added to each learner's total.
  onSnapshot(query(collection(db, "testLeaderboard"), orderBy("points", "desc"), limit(200)), (snap) => {
    testRows = new Map(snap.docs.map((d) => [d.id, d.data()]));
    mergeRows();
  }, (err) => console.error(err));
  // Static task points (saved by the Tasks pages): shown in their own column and added to each learner's total.
  onSnapshot(query(collection(db, "taskLeaderboard"), orderBy("points", "desc"), limit(200)), (snap) => {
    taskRows = new Map(snap.docs.map((d) => [d.id, d.data()]));
    mergeRows();
  }, (err) => console.error(err));
  // Games and Dynamic task points (saved by play-sync.js): shown in the Play column and added to each learner's total.
  onSnapshot(query(collection(db, "playLeaderboard"), orderBy("points", "desc"), limit(200)), (snap) => {
    playRows = new Map(snap.docs.map((d) => [d.id, d.data()]));
    mergeRows();
  }, (err) => console.error(err));
});
// Refresh "Active Xm ago" labels and online state every 30s (in place — no animation replay).
setInterval(() => { if (rows.length && !document.hidden) scheduleRender(); }, 30000);

// Local preview hook (not used in production).
if (window.__lbMock) {
  me = window.__lbMock.me; rows = window.__lbMock.rows; renderAll();
  window.__lbMock.update = (next) => { rows = next; scheduleRender(); };
}
