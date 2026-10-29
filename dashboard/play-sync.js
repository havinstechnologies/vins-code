// Saves Games and Dynamic tasks progress on the learner's CodeInit account (nothing is kept only in the browser):
//   users/{uid}/gameScores/{gameId}     { best, plays }                       one per game
//   users/{uid}/dynamicResults/{taskId}  { title, topic, kind, level, points, code }   one per solved Dynamic task, final
//   users/{uid}/dynamic/current          the Dynamic task in progress (task, code, expected output, solved)
//   users/{uid}/dynamic/settings         the Dynamic generator choices (pyTopic, kind, level)
//   playLeaderboard/{uid}                { name, points, gamePoints, gamesPlayed, dynamicSolved, dynamicPoints }
// The leaderboard adds playLeaderboard points to each learner's total. Rules: firestore.rules.
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, collection, doc, getDoc, getDocs, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseApp, DB_NAME } from "./notes/notes-shared.js";

export const GAME_IDS = ["py-catcher", "code-sprint", "prompt-shield", "rag-runner"];
export const DYNAMIC_POINTS = { easy: 10, medium: 15, hard: 20 };
// Leaderboard points for a game: its best score / 10, up to 100.
export const gamePoints = (best) => Math.min(100, Math.floor((Number(best) || 0) / 10));

const app = firebaseApp();
const auth = getAuth(app);
const db = getFirestore(app, DB_NAME);
export const signedIn = new Promise((resolve) => {
  const stop = onAuthStateChanged(auth, (user) => { if (user) { stop(); resolve(user); } });
});
const mine = (user, ...path) => doc(db, "users", user.uid, ...path);

// ---------- games ----------
/** Map gameId -> { best, plays } for the signed-in learner. */
export async function gameStats() {
  const user = await signedIn;
  const snap = await getDocs(collection(db, "users", user.uid, "gameScores"));
  return new Map(snap.docs.map((d) => [d.id, { best: Number(d.data().best) || 0, plays: Number(d.data().plays) || 0 }]));
}

/** Saves one finished game. Resolves { best, plays, isBest }. */
export async function recordGame(gameId, score) {
  const user = await signedIn;
  const ref = mine(user, "gameScores", gameId);
  const prev = (await getDoc(ref)).data();
  const old = { best: Number(prev?.best) || 0, plays: Number(prev?.plays) || 0 };
  const next = { best: Math.max(old.best, Math.round(score)), plays: old.plays + 1 };
  await setDoc(ref, { ...next, updatedAt: serverTimestamp() });
  await saveTotal(user);
  return { ...next, isBest: next.best > old.best };
}

// ---------- dynamic tasks ----------
export async function loadDynamicCurrent() {
  const user = await signedIn;
  return (await getDoc(mine(user, "dynamic", "current"))).data() || null;
}
export async function saveDynamicCurrent({ task, code, expected, solved }) {
  const user = await signedIn;
  await setDoc(mine(user, "dynamic", "current"), { task: JSON.parse(JSON.stringify(task)), code: String(code ?? ""), expected: expected ?? null, solved: Boolean(solved), updatedAt: serverTimestamp() });
}

export async function loadDynamicSettings() {
  const user = await signedIn;
  return (await getDoc(mine(user, "dynamic", "settings"))).data() || null;
}
export async function saveDynamicSettings({ pyTopic, kind, level }) {
  const user = await signedIn;
  await setDoc(mine(user, "dynamic", "settings"), { pyTopic: pyTopic === "" ? "" : Number(pyTopic), kind, level, updatedAt: serverTimestamp() });
}

/** Solved Dynamic tasks, newest first: [{ id, title, topic, kind, level, points }]. */
export async function dynamicResults() {
  const user = await signedIn;
  const snap = await getDocs(collection(db, "users", user.uid, "dynamicResults"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Saves a solved Dynamic task once. Resolves { points, firstTime, solved } (solved = total count). */
export async function recordDynamic(task, code) {
  const user = await signedIn;
  const ref = mine(user, "dynamicResults", task.id);
  if ((await getDoc(ref)).exists()) return { points: 0, firstTime: false, solved: (await dynamicResults()).length };
  const points = DYNAMIC_POINTS[task.level] || DYNAMIC_POINTS.easy;
  await setDoc(ref, {
    title: String(task.title).slice(0, 120),
    topic: String(task.subtopic ? `${task.topic} · ${task.subtopic}` : task.topic).slice(0, 200),
    kind: task.kind, level: task.level, points, code: String(code).slice(0, 20000), solvedAt: serverTimestamp(),
  });
  const totals = await saveTotal(user);
  return { points, firstTime: true, solved: totals.dynamicSolved };
}

// ---------- leaderboard total ----------
async function saveTotal(user) {
  const [games, solved] = await Promise.all([gameStats(), dynamicResults()]);
  const gp = [...games.values()].reduce((n, g) => n + gamePoints(g.best), 0);
  const dp = solved.reduce((n, r) => n + (Number(r.points) || 0), 0);
  const totals = { gamePoints: gp, gamesPlayed: games.size, dynamicSolved: solved.length, dynamicPoints: dp };
  await setDoc(doc(db, "playLeaderboard", user.uid), {
    name: String(user.displayName || user.email?.split("@")[0] || "Learner").slice(0, 120),
    points: gp + dp, ...totals, updatedAt: serverTimestamp(),
  });
  return totals;
}
