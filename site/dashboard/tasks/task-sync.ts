// Saves finished practice tasks to the student's Vins Code account and keeps their task points on the leaderboard:
//   users/{uid}/taskResults/static-day-N   one record per finished task (30 points, saved once, final)
//   users/{uid}/taskResults/static-quiz-N  one record per answered topic quiz (6 points per correct answer, final)
//   users/{uid}/taskResults/static-D-S-K   one record per subtopic step (Day D, subtopic S, K = write | fix | test):
//                                           write/fix 10 points, test 1 point per correct answer (final)
//   taskLeaderboard/{uid}                  { name, points, daysDone, quizzesDone, quizPoints, subDone, testsDone, testPoints }
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, collection, doc, getDocs, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseApp, DB_NAME } from "../notes/notes-shared.js";

export const POINTS_PER_TASK = 30;
export const POINTS_PER_ANSWER = 6;
export const POINTS_PER_SUB_TASK = 10;
export const POINTS_PER_TEST_ANSWER = 1;
const app = firebaseApp();
const auth = getAuth(app);
const db = getFirestore(app, DB_NAME);

const signedIn = new Promise<any>((resolve) => {
  const stop = onAuthStateChanged(auth, (user) => { if (user) { stop(); resolve(user); } });
});

let saved = null, quizzes = null, subs = null;   // Map day -> record, quiz -> record, "D-S-K" -> record, loaded once
let loading = null;
async function load() {
  const user = await signedIn;
  loading ??= getDocs(collection(db, "users", user.uid, "taskResults")).then((snap) => {
    const docs = snap.docs.map((d) => d.data()).filter((d) => d.track === "static");
    saved = new Map(docs.filter((d) => d.kind !== "quiz" && d.sub === undefined).map((d) => [d.day, d]));
    quizzes = new Map(docs.filter((d) => d.kind === "quiz").map((d) => [d.quiz, d]));
    subs = new Map<string, any>(docs.filter((d) => d.sub !== undefined).map((d) => [`${d.day}-${d.sub}-${d.kind}`, d]));
  });
  await loading;
  return { user, saved, quizzes, subs };
}

const sum = (records) => records.reduce((n, r) => n + r.points, 0);
function totals() {
  const quizPoints = sum([...quizzes.values()]);
  const subTasks = [...subs.values()].filter((r) => r.kind !== "test");
  const tests = [...subs.values()].filter((r) => r.kind === "test");
  const testPoints = sum(tests);
  return {
    points: saved.size * POINTS_PER_TASK + quizPoints + subTasks.length * POINTS_PER_SUB_TASK + testPoints,
    daysDone: saved.size, quizzesDone: quizzes.size, quizPoints,
    subDone: subTasks.length, testsDone: tests.length, testPoints,
  };
}
const total = () => totals().points;
function saveTotal(user) {
  return setDoc(doc(db, "taskLeaderboard", user.uid), {
    name: String(user.displayName || user.email?.split("@")[0] || "Learner").slice(0, 120),
    ...totals(),
    updatedAt: serverTimestamp(),
  });
}

/** Finished subtopic steps on this account: Map "D-S-K" -> record ({ code } for write/fix, { correct, points, answers } for test). */
export async function subResults() {
  const { subs: m } = await load();
  return new Map<string, any>(m);
}

/**
 * Records a finished subtopic step (once). kind: "write" | "fix" (with code) or "test" (with answers, correct).
 * Returns { points, total, firstTime, record }.
 */
export async function recordSub({ day, sub, kind, topic, title, code, answers, correct }: { day: any; sub: any; kind: string; topic: string; title: string; code?: string; answers?: any; correct?: number }) {
  const { user, subs: m } = await load();
  const key = `${day}-${sub}-${kind}`;
  if (m.has(key)) return { points: 0, total: total(), firstTime: false, record: m.get(key) };
  const record: Record<string, any> = { track: "static", day, sub, kind, topic: String(topic).slice(0, 140), title: String(title).slice(0, 140), completedAt: serverTimestamp() };
  if (kind === "test") Object.assign(record, { correct, answers, points: correct * POINTS_PER_TEST_ANSWER });
  else Object.assign(record, { code: String(code).slice(0, 20000), points: POINTS_PER_SUB_TASK });
  await setDoc(doc(db, "users", user.uid, "taskResults", `static-${key}`), record);
  m.set(key, record);
  await saveTotal(user);
  return { points: record.points, total: total(), firstTime: true, record };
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
