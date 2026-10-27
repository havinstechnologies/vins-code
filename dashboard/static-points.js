// Dashboard: the signed-in learner's static task points (dashboard/tasks/static).
// Reads taskLeaderboard/{uid}, written by ../tasks/task-sync.js: points from finished days, quizzes,
// subtopic steps and subtopic tests. The leaderboard adds these points to each learner's total.
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseApp, DB_NAME } from "./notes/notes-shared.js";
import { TOPICS } from "./tasks/static/tasks-data.js";

const line = document.getElementById("score-static");
const tile = document.getElementById("static-points-tile");
const tileDetail = document.getElementById("static-points-detail");

// Every step a learner can finish: per subtopic write, fix and test; per day a fix, a write and a quiz.
const ALL_STEPS = TOPICS.reduce((n, t) => n + (t.subtopics?.length || 0) * 3 + 3, 0);
const fmt = (n) => Number(n).toLocaleString("en-IN");

function show(data) {
  const num = (k) => Number(data?.[k]) || 0;
  const points = num("points");
  const steps = num("daysDone") + num("quizzesDone") + num("subDone") + num("testsDone");
  if (tile) tile.textContent = fmt(points);
  if (tileDetail) tileDetail.textContent = `${fmt(steps)} / ${fmt(ALL_STEPS)} steps done`;
  if (line) {
    line.querySelector("b").textContent = fmt(points);
    line.hidden = false;
  }
}

const app = firebaseApp();
const db = getFirestore(app, DB_NAME);
let stop = null;
onAuthStateChanged(getAuth(app), (user) => {
  stop?.();
  stop = null;
  if (!user) return;
  stop = onSnapshot(doc(db, "taskLeaderboard", user.uid), (snap) => show(snap.exists() ? snap.data() : null), (err) => {
    console.error(err);
    if (tileDetail) tileDetail.textContent = "Could not load";
  });
});
