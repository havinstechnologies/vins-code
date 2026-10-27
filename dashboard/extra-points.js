// Dashboard: the signed-in learner's static task points and test points.
//   taskLeaderboard/{uid}  written by ./tasks/task-sync.js: finished days, quizzes, subtopic steps and tests
//   testLeaderboard/{uid}  written by ./test/js/fde-sync.js: one point per correct answer
// The leaderboard adds both to each learner's total.
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseApp, DB_NAME } from "./notes/notes-shared.js";
import { TOPICS } from "./tasks/static/tasks-data.js";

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
  stops = [watch("taskLeaderboard", showStatic, "static-points-detail"), watch("testLeaderboard", showTests, "test-points-detail")];
});
