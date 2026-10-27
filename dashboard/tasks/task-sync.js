// Saves finished practice tasks to the student's CodeInit account and keeps their task points on the leaderboard:
//   users/{uid}/taskResults/static-day-N   one record per finished task (30 points, saved once, final)
//   users/{uid}/taskResults/static-quiz-N  one record per answered topic quiz (6 points per correct answer, final)
//   taskLeaderboard/{uid}                  { name, points, daysDone, quizzesDone, quizPoints } added to the leaderboard total
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, collection, doc, getDocs, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseApp, DB_NAME } from "../notes/notes-shared.js";

export const POINTS_PER_TASK = 30;
export const POINTS_PER_ANSWER = 6;
const app = firebaseApp();
const auth = getAuth(app);
const db = getFirestore(app, DB_NAME);

const signedIn = new Promise((resolve) => {
  const stop = onAuthStateChanged(auth, (user) => { if (user) { stop(); resolve(user); } });
});

let saved = null, quizzes = null;   // Map day -> record and Map quiz -> record, loaded once
let loading = null;
async function load() {
  const user = await signedIn;
  loading ??= getDocs(collection(db, "users", user.uid, "taskResults")).then((snap) => {
    const docs = snap.docs.map((d) => d.data()).filter((d) => d.track === "static");
    saved = new Map(docs.filter((d) => d.kind !== "quiz").map((d) => [d.day, d]));
    quizzes = new Map(docs.filter((d) => d.kind === "quiz").map((d) => [d.quiz, d]));
  });
  await loading;
  return { user, saved, quizzes };
}

const total = () => saved.size * POINTS_PER_TASK + [...quizzes.values()].reduce((n, q) => n + q.points, 0);
function saveTotal(user) {
  const quizPoints = [...quizzes.values()].reduce((n, q) => n + q.points, 0);
  return setDoc(doc(db, "taskLeaderboard", user.uid), {
    name: String(user.displayName || user.email?.split("@")[0] || "Learner").slice(0, 120),
    points: saved.size * POINTS_PER_TASK + quizPoints,
    daysDone: saved.size,
    quizzesDone: quizzes.size,
    quizPoints,
    updatedAt: serverTimestamp(),
  });
}

/** Answered quizzes on this account: Map quiz number -> { correct, points, answers }. */
export async function quizResults() {
  const { quizzes: q } = await load();
  return new Map(q);
}

/**
 * Records an answered topic quiz (once). answers: the chosen option index per question.
 * Returns { points, total, firstTime, record }.
 */
export async function recordQuiz({ quiz, topic, answers, correct }) {
  const { user, quizzes: q } = await load();
  if (q.has(quiz)) return { points: 0, total: total(), firstTime: false, record: q.get(quiz) };
  const record = {
    track: "static", quiz, kind: "quiz", topic: String(topic).slice(0, 140),
    points: correct * POINTS_PER_ANSWER, correct, answers, completedAt: serverTimestamp(),
  };
  await setDoc(doc(db, "users", user.uid, "taskResults", `static-quiz-${quiz}`), record);
  q.set(quiz, record);
  await saveTotal(user);
  return { points: record.points, total: total(), firstTime: true, record };
}

/** Days already finished on this account (Set of day numbers). */
export async function finishedDays() {
  const { saved: s } = await load();
  return new Set(s.keys());
}

/** The code saved when the day was finished on this account, or null. */
export async function submittedCode(day) {
  const { saved: s } = await load();
  return s.get(day)?.code ?? null;
}

/**
 * Records a finished day. Returns { points, total, firstTime }.
 * Points are only given the first time a day is finished.
 */
export async function recordDay({ day, kind, topic, title, code }) {
  const { user, saved: s } = await load();
  if (s.has(day)) return { points: 0, total: total(), firstTime: false };
  const record = {
    track: "static", day, kind,
    topic: String(topic).slice(0, 140), title: String(title).slice(0, 140),
    points: POINTS_PER_TASK, code: String(code).slice(0, 20000), completedAt: serverTimestamp(),
  };
  await setDoc(doc(db, "users", user.uid, "taskResults", `static-day-${day}`), record);
  s.set(day, record);
  await saveTotal(user);
  return { points: POINTS_PER_TASK, total: total(), firstTime: true };
}
