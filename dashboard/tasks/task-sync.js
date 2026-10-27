// Saves finished practice tasks to the student's CodeInit account and keeps their task points on the leaderboard:
//   users/{uid}/taskResults/static-day-N   one record per finished day (30 points, saved once, final)
//   taskLeaderboard/{uid}                  { name, points, daysDone } added to the leaderboard total
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, collection, doc, getDocs, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseApp, DB_NAME } from "../notes/notes-shared.js";

export const POINTS_PER_TASK = 30;
const app = firebaseApp();
const auth = getAuth(app);
const db = getFirestore(app, DB_NAME);

const signedIn = new Promise((resolve) => {
  const stop = onAuthStateChanged(auth, (user) => { if (user) { stop(); resolve(user); } });
});

let saved = null;   // Map day -> record, loaded once
async function load() {
  const user = await signedIn;
  if (!saved) {
    const snap = await getDocs(collection(db, "users", user.uid, "taskResults"));
    saved = new Map(snap.docs.filter((d) => d.data().track === "static").map((d) => [d.data().day, d.data()]));
  }
  return { user, saved };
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
  if (s.has(day)) return { points: 0, total: s.size * POINTS_PER_TASK, firstTime: false };
  const record = {
    track: "static", day, kind,
    topic: String(topic).slice(0, 140), title: String(title).slice(0, 140),
    points: POINTS_PER_TASK, code: String(code).slice(0, 20000), completedAt: serverTimestamp(),
  };
  await setDoc(doc(db, "users", user.uid, "taskResults", `static-day-${day}`), record);
  s.set(day, record);
  await setDoc(doc(db, "taskLeaderboard", user.uid), {
    name: String(user.displayName || user.email?.split("@")[0] || "Learner").slice(0, 120),
    points: s.size * POINTS_PER_TASK,
    daysDone: s.size,
    updatedAt: serverTimestamp(),
  });
  return { points: POINTS_PER_TASK, total: s.size * POINTS_PER_TASK, firstTime: true };
}
