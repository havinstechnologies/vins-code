// CodeInit (FDE) account link: signs in with the CodeInit Firebase project and saves every finished test to the
// student's own account: users/{uid}/testResults/{attemptId} (score, points and every question with its explanation)
// and testLeaderboard/{uid} (total test points, shown on the CodeInit leaderboard).
// Points for a test = the number of questions answered correctly.
import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import { getAuth, signInWithEmailAndPassword } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
import { getFirestore, collection, doc, getDocs, setDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';
import { PORTAL } from './portal-config.js';
import { get } from './api.js';

const app = getApps().length ? getApp() : initializeApp(PORTAL.firebase);
const auth = getAuth(app);
const db = getFirestore(app, 'default');

const MESSAGES = {
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/user-disabled': 'Your account is disabled. Please contact your trainer.',
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  'auth/network-request-failed': 'Could not reach Firebase. Please check your connection.',
};

/** ID token of the CodeInit account already signed in on this site, or null (gives up after 6 s). */
export async function sessionToken() {
  const token = (async () => {
    await auth.authStateReady();
    return auth.currentUser ? auth.currentUser.getIdToken() : null;
  })().catch(() => null);
  return Promise.race([token, new Promise((r) => setTimeout(() => r(null), 6000))]);
}

/** Signs in to the CodeInit account and returns its ID token. */
export async function signIn(email, password) {
  try {
    return await (await signInWithEmailAndPassword(auth, email, password)).user.getIdToken();
  } catch (e) {
    throw new Error(MESSAGES[e.code] || 'Sign-in failed. Please try again.');
  }
}

let running = null;
/** Copies finished tests that are not saved yet, then updates the leaderboard total. Never throws. */
export function syncResults(name) {
  running ||= doSync(name).catch((e) => console.warn('[test sync]', e)).finally(() => { running = null; });
  return running;
}

async function doSync(name) {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return;
  const col = collection(db, 'users', user.uid, 'testResults');
  const saved = new Map((await getDocs(col)).docs.map((d) => [d.id, d.data()]));
  const { results } = await get('/student/results');
  for (const r of results) {
    if (saved.has(r.attemptId)) continue;
    const { result: d } = await get(`/student/results/${encodeURIComponent(r.attemptId)}`);
    const data = {
      testId: d.test.id,
      title: d.test.title,
      topic: d.test.topic,
      difficulty: d.test.difficulty,
      points: d.score.correct,
      correct: d.score.correct,
      wrong: d.score.wrong,
      skipped: d.score.skipped,
      total: d.score.total,
      percentage: d.score.percentage,
      timeTakenSeconds: d.score.timeTakenSeconds,
      submittedAt: new Date(d.submittedAt),
      questions: d.questions.map((q) => ({
        number: q.number,
        question: q.question,
        options: q.options,
        selected: q.selected || null,
        correctAnswer: q.correctAnswer,
        isCorrect: Boolean(q.isCorrect),
        explanation: q.explanation || '',
      })),
      savedAt: serverTimestamp(),
    };
    await setDoc(doc(col, r.attemptId), data);
    saved.set(r.attemptId, data);
  }
  const all = [...saved.values()];
  const points = all.reduce((n, t) => n + (t.points || 0), 0);
  const total = all.reduce((n, t) => n + (t.total || 0), 0);
  await setDoc(doc(db, 'testLeaderboard', user.uid), {
    name: String(name || user.displayName || user.email.split('@')[0]).slice(0, 120),
    points,
    testsTaken: all.length,
    accuracy: total ? Math.round((points / total) * 1000) / 10 : 0,
    updatedAt: serverTimestamp(),
  });
}
