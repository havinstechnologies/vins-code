// Dashboard: the signed-in learner's static task points and test points.
//   taskLeaderboard/{uid}  written by ./tasks/task-sync.js: finished days, quizzes, subtopic steps and tests
//   testLeaderboard/{uid}  written by ./test/js/fde-sync.js: one point per correct answer
//   playLeaderboard/{uid}  written by ./play-sync.js: Games best scores, solved Dynamic tasks (30 each) and practice days (50 each)
// The leaderboard adds these to each learner's learning points (leaderboard/{uid}). dashboard.js shows only the
// learning points, so this module puts the same total and rank as the leaderboard page into the Total points panel.
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, doc, getDoc, collection, query, orderBy, limit, onSnapshot } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseApp, DB_NAME } from "./notes/notes-shared.js";
import { TOPICS } from "./tasks/static/tasks-data.js";
import { refreshPlayTotal, practiceDayId, PRACTICE_DAY_POINTS } from "./play-sync.js";

const $ = (id) => document.getElementById(id);
const line = $("score-static");

// Every static step a learner can finish: per subtopic write, fix and test; per day a fix, a write and a quiz.
const ALL_STEPS = TOPICS.reduce((n, t) => n + (t.subtopics?.length || 0) * 3 + 3, 0);
const fmt = (n) => Number(n).toLocaleString("en-IN");
const num = (data, k) => Number(data?.[k]) || 0;
const setText = (id, text) => { const el = $(id); if (el) el.textContent = text; };

function showStatic(data) {
  const points = num(data, "points");
  const steps = num(data, "daysDone") + num(data, "quizzesDone") + num(data, "subDone") + num(data, "testsDone");
  setText("static-points-tile", fmt(points));
  setText("static-points-detail", `${fmt(steps)} / ${fmt(ALL_STEPS)} steps done`);
  setText("score-static-points", fmt(points));
  if (line) line.hidden = false;
}

function showTests(data) {
  const points = num(data, "points");
  const taken = num(data, "testsTaken");
  setText("test-points-tile", fmt(points));
  setText("test-points-detail", taken ? `${fmt(taken)} test${taken === 1 ? "" : "s"} · ${num(data, "accuracy")}% correct` : "No tests taken yet");
  setText("score-test-points", fmt(points));
  if (line) line.hidden = false;
}

let refreshed = false;
let playData = null;
let practisedToday = null;   // null until checked
function showPlay(data) {
  playData = data;
  // Totals saved before Practice points existed (or with the old 10/15/20 per Dynamic task): re-save them once.
  if (data && !("practicePoints" in data) && !refreshed) { refreshed = true; refreshPlayTotal().catch(console.error); }
  const solved = num(data, "dynamicSolved");
  const days = num(data, "practiceDays");
  const practice = num(data, "practicePoints");
  setText("score-play-points", fmt(num(data, "points") - practice));
  setText("score-practice-points", fmt(practice));
  setText("dynamic-points-tile", fmt(num(data, "dynamicPoints")));
  setText("dynamic-points-detail", solved ? `${fmt(solved)} task${solved === 1 ? "" : "s"} solved · 30 pts each` : "30 points per task solved");
  setText("practice-points-tile", fmt(practice));
  const today = practisedToday == null ? "" : practisedToday ? " · today ✓" : " · not yet today";
  setText("practice-points-detail", `${days ? `${fmt(days)} day${days === 1 ? "" : "s"} practised` : `${PRACTICE_DAY_POINTS} points a day for practising`}${today}`);
  if (line) line.hidden = false;
}
// Whether today's practice points are already earned (shown on the Practice tile).
async function showToday(uid) {
  practisedToday = (await getDoc(doc(db, "users", uid, "practiceDays", practiceDayId()))).exists();
  showPlay(playData);
}

// ---------- total and rank, worked out like leaderboard-plus.js ----------
const BOARDS = ["leaderboard", "testLeaderboard", "taskLeaderboard", "playLeaderboard"];
const boards = Object.fromEntries(BOARDS.map((b) => [b, new Map()]));
const loaded = new Set();
let me = null;
let shown = null;   // { points, rank } last worked out, re-applied if dashboard.js writes its own numbers
function workOut() {
  if (!me || loaded.size < BOARDS.length) return;
  const ids = new Set(BOARDS.flatMap((b) => [...boards[b].keys()]));
  const rows = [...ids].map((id) => ({
    id,
    points: BOARDS.reduce((n, b) => n + num(boards[b].get(id), "points"), 0),
    streak: num(boards.leaderboard.get(id), "currentStreak"),
  })).sort((a, b) => b.points - a.points || b.streak - a.streak);
  const i = rows.findIndex((r) => r.id === me);
  shown = { points: i < 0 ? 0 : rows[i].points, rank: i < 0 ? null : i + 1, of: rows.length };
  apply();
}
function apply() {
  if (!shown) return;
  setIfDifferent("progress-points", fmt(shown.points));
  setIfDifferent("progress-points-tile", fmt(shown.points));
  if (shown.rank) setIfDifferent("progress-rank", `Rank #${shown.rank} of ${shown.of}`);
}
function setIfDifferent(id, text) { const el = $(id); if (el && el.textContent !== text) el.textContent = text; }
for (const id of ["progress-points", "progress-points-tile", "progress-rank"]) {
  const el = $(id);
  if (el) new MutationObserver(apply).observe(el, { childList: true, characterData: true, subtree: true });
}

const app = firebaseApp();
const db = getFirestore(app, DB_NAME);
let stops = [];
onAuthStateChanged(getAuth(app), (user) => {
  stops.forEach((stop) => stop());
  stops = [];
  if (!user) return;
  const watch = (col, show, detailId) => onSnapshot(doc(db, col, user.uid), (snap) => show(snap.exists() ? snap.data() : null), (err) => {
    console.error(err);
    setText(detailId, "Could not load");
  });
  stops = [watch("taskLeaderboard", showStatic, "static-points-detail"), watch("testLeaderboard", showTests, "test-points-detail"),
    watch("playLeaderboard", showPlay, "score-play-points")];
  showToday(user.uid).catch(() => {});
  me = user.uid;
  for (const b of BOARDS) {
    stops.push(onSnapshot(query(collection(db, b), orderBy("points", "desc"), limit(200)), (snap) => {
      boards[b] = new Map(snap.docs.map((d) => [d.id, d.data()]));
      loaded.add(b);
      workOut();
    }, (err) => { console.error(err); loaded.add(b); workOut(); }));
  }
});
