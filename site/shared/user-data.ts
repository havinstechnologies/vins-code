// Per-account data for CodeInit.
// Everything is stored in Firestore and in the gs://codeinit-bf520.firebasestorage.app
// bucket under the signed-in user's own folder: users/{uid}/...
// The security rules (firestore.rules, storage.rules) only let an account reach its own folder.
// Nothing is kept in the browser: the Firestore SDK uses its default in-memory cache.
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import {
  getStorage,
  ref,
  uploadString,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-storage.js";

export const STORAGE_BUCKET = "gs://codeinit-bf520.firebasestorage.app";
// The project's Firestore database is named "default" (not the usual "(default)").
export const FIRESTORE_DATABASE = "default";
export const NOTE_MAX_LENGTH = 400;
export const LEARNING_PATH_KEYS = ["generative-ai", "agentic-ai", "fde"];
export const TASK_TITLE_MAX_LENGTH = 120;
export const TASK_LOAD_LIMIT = 100;

// Practice problems. The ids must match the list in firestore.rules.
export const PRACTICE_PROBLEMS = [
  { id: "gen-prompt-eval", path: "Generative AI", title: "Write a prompt and score five model outputs" },
  { id: "gen-rag-chunking", path: "Generative AI", title: "Chunk a document and test retrieval quality" },
  { id: "agt-tool-call", path: "Agentic AI", title: "Build an agent that calls one external tool" },
  { id: "agt-memory", path: "Agentic AI", title: "Add conversation memory to an agent" },
  { id: "fde-discovery", path: "Forward Deployed Engineering", title: "Turn a customer problem into requirements" },
  { id: "fde-deploy", path: "Forward Deployed Engineering", title: "Deploy a model API to the cloud" },
];
const PRACTICE_IDS = PRACTICE_PROBLEMS.map((problem) => problem.id);

// Batch leaderboard scoring. The same formula is checked in firestore.rules.
export const SCORE_RULES = {
  practicePoints: 20,
  taskPoints: 5,
  taskPointsCap: 50,
  streakPoints: 10,
};
export const ONLINE_WINDOW_MS = 2 * 60 * 1000;
export const LEADERBOARD_LIMIT = 50;

// Activity types. The list must match firestore.rules.
export const ACTIVITY_TYPES = [
  "task_added",
  "task_completed",
  "task_reopened",
  "task_deleted",
  "practice_solved",
  "practice_unsolved",
  "note_saved",
  "focus_set",
  "lesson_completed",
  "lesson_reopened",
];
export const ACTIVITY_LABEL_MAX_LENGTH = 160;

export const computeScore = ({ practiceSolved = 0, tasksDone = 0, currentStreak = 0 }) =>
  practiceSolved * SCORE_RULES.practicePoints
  + Math.min(tasksDone, SCORE_RULES.taskPointsCap) * SCORE_RULES.taskPoints
  + currentStreak * SCORE_RULES.streakPoints;

const pad = (value, size = 2) => String(value).padStart(size, "0");

// Local calendar date of the login, e.g. 2026-09-28.
export const dateKey = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const previousDateKey = (date = new Date()) =>
  dateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1));

// Works out the day streak after opening the dashboard today.
// Same day: unchanged. Day after the last visit: +1. Any gap: back to 1.
export const nextStreak = (profile, now = new Date()) => {
  const today = dateKey(now);
  const current = Number.isInteger(profile?.currentStreak) ? profile.currentStreak : 0;
  const longest = Number.isInteger(profile?.longestStreak) ? profile.longestStreak : 0;
  if (profile?.lastActiveDate === today && current > 0) {
    return { lastActiveDate: today, currentStreak: current, longestStreak: Math.max(longest, current), changed: false };
  }
  const streak = profile?.lastActiveDate === previousDateKey(now) ? current + 1 : 1;
  return { lastActiveDate: today, currentStreak: streak, longestStreak: Math.max(longest, streak), changed: true };
};

// Time-based file name for a login record, e.g. 15-11-31-324.json.
const timeKey = (date) =>
  `${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}`;

export const displayNameFor = (user) => {
  const email = user?.email || "";
  const rawName = user?.displayName?.trim() || email.split("@")[0] || "Engineer";
  return rawName
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .slice(0, 120);
};

const userAgent = () => (globalThis.navigator?.userAgent || "unknown").slice(0, 300);

// Device details saved with each login record.
const deviceInfo = () => {
  const nav: any = globalThis.navigator ?? {};
  const scr = globalThis.screen;
  const connection = nav.connection;
  return {
    platform: String(nav.userAgentData?.platform || nav.platform || "unknown").slice(0, 60),
    mobile: Boolean(nav.userAgentData?.mobile ?? /Mobi|Android/i.test(nav.userAgent || "")),
    language: String(nav.language || "unknown").slice(0, 20),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown",
    screen: scr ? { width: scr.width, height: scr.height, pixelRatio: globalThis.devicePixelRatio || 1 } : null,
    cpuCores: nav.hardwareConcurrency ?? null,
    memoryGb: nav.deviceMemory ?? null,
    touchPoints: nav.maxTouchPoints ?? 0,
    connection: connection ? { type: connection.effectiveType ?? null, downlinkMbps: connection.downlink ?? null, rttMs: connection.rtt ?? null } : null,
  };
};

const within = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([promise, new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);

// Where the login came from. Precise GPS only when the learner has already allowed location for
// this site (never prompts); otherwise the coarse city/country Cloudflare sees for the request.
const loginLocation = async () => {
  try {
    const permission = await globalThis.navigator?.permissions?.query({ name: "geolocation" });
    if (permission?.state === "granted") {
      const position = await within(
        new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { maximumAge: 600000, timeout: 2500 }),
        ),
        3000,
      );
      const { latitude, longitude, accuracy } = position.coords;
      return { source: "gps", latitude, longitude, accuracyM: Math.round(accuracy) };
    }
  } catch { /* fall back to the coarse location */ }
  try {
    const res = await within(fetch("/api/whereami", { cache: "no-store" }), 2500);
    if (res.ok) return { source: "ip", ...(await res.json()) };
  } catch { /* offline or blocked */ }
  return { source: "unknown" };
};

export const createUserData = (app, user) => {
  if (!user?.uid || !user.email) throw new Error("A signed-in account with an email is required.");

  const db = getFirestore(app, FIRESTORE_DATABASE);
  const storage = getStorage(app, STORAGE_BUCKET);
  const { uid, email } = user;
  const name = displayNameFor(user);
  const userDoc = doc(db, "users", uid);
  const noteDoc = doc(userDoc, "notes", "quick");
  const practiceDoc = doc(userDoc, "progress", "practice");
  const tasksCollection = collection(userDoc, "tasks");
  const leaderboardDoc = doc(db, "leaderboard", uid);
  const activityCollection = collection(userDoc, "activity");
  const messagesCollection = collection(userDoc, "messages");
  const devicesCollection = collection(userDoc, "devices");
  const coursesCollection = collection(userDoc, "courses");
  const certificatesCollection = collection(userDoc, "certificates");
  const identity = () => ({ email, name, updatedAt: serverTimestamp() });

  return {
    uid,
    email,
    name,
    user,

    // Called once per sign-in: updates the profile, adds a dated login record in Firestore,
    // and writes a matching JSON file to users/{uid}/logins/{YYYY-MM-DD}/ in Storage.
    async recordLogin({ rememberSession }: Record<string, any> = {}) {
      const now = new Date();
      const date = dateKey(now);
      const agent = userAgent();
      const device = deviceInfo();
      const location = await loginLocation();
      const profile: Record<string, unknown> = { ...identity(), lastLoginAt: serverTimestamp(), lastLoginDate: date };
      if (typeof rememberSession === "boolean") profile.rememberSession = rememberSession;

      await setDoc(userDoc, profile, { merge: true });
      await addDoc(collection(userDoc, "logins"), { at: serverTimestamp(), date, email, userAgent: agent, device, location });

      const record = JSON.stringify({
        uid,
        email,
        name,
        date,
        loggedInAt: now.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown",
        userAgent: agent,
        device,
        location,
      });
      await uploadString(
        ref(storage, `users/${uid}/logins/${date}/${timeKey(now)}.json`),
        record,
        "raw",
        { contentType: "application/json" },
      );
      return { date };
    },

    // Reads everything for this account. Each part loads on its own, so one failure
    // (for example, rules not yet published) does not hide the rest.
    async load({ loginCount = 10, activityCount = 20 } = {}) {
      const [profileResult, noteResult, loginResult, practiceResult, taskResult, activityResult] = await Promise.allSettled([
        getDoc(userDoc),
        getDoc(noteDoc),
        getDocs(query(collection(userDoc, "logins"), orderBy("at", "desc"), limit(loginCount))),
        getDoc(practiceDoc),
        getDocs(query(tasksCollection, orderBy("createdAt", "asc"), limit(TASK_LOAD_LIMIT))),
        getDocs(query(activityCollection, orderBy("at", "desc"), limit(activityCount))),
      ]);
      if (profileResult.status === "rejected") throw profileResult.reason;

      const profileSnap = profileResult.value;
      const profile = profileSnap.exists() ? profileSnap.data() : {};
      const activeLearningPath = LEARNING_PATH_KEYS.includes(profile.activeLearningPath)
        ? profile.activeLearningPath
        : null;
      const noteSnap = noteResult.status === "fulfilled" ? noteResult.value : null;
      const practiceSnap = practiceResult.status === "fulfilled" ? practiceResult.value : null;
      const solved = practiceSnap?.exists() && Array.isArray(practiceSnap.data().solved)
        ? practiceSnap.data().solved.filter((id) => PRACTICE_IDS.includes(id))
        : [];

      return {
        profile,
        activeLearningPath,
        lastLoginDate: profile.lastLoginDate || null,
        note: noteSnap?.exists() ? String(noteSnap.data().text || "") : "",
        noteExists: Boolean(noteSnap?.exists()),
        logins: loginResult.status === "fulfilled"
          ? loginResult.value.docs.map((entry) => {
            const data = entry.data();
            return { id: entry.id, date: data.date, at: data.at?.toDate?.() || null };
          })
          : [],
        practiceSolved: solved,
        tasks: taskResult.status === "fulfilled"
          ? taskResult.value.docs.map((entry) => ({ id: entry.id, title: String(entry.data().title || ""), done: entry.data().done === true }))
          : [],
        activity: activityResult.status === "fulfilled"
          ? activityResult.value.docs.map((entry) => {
            const data = entry.data();
            return { id: entry.id, type: String(data.type || ""), label: String(data.label || ""), at: data.at?.toDate?.() || null };
          })
          : [],
        failed: {
          activity: activityResult.status === "rejected",
          note: noteResult.status === "rejected",
          logins: loginResult.status === "rejected",
          practice: practiceResult.status === "rejected",
          tasks: taskResult.status === "rejected",
        },
      };
    },

    // Adds one entry to this account's private activity log. Entries cannot be edited or deleted.
    async logActivity(type, label) {
      if (!ACTIVITY_TYPES.includes(type)) throw new Error("Unknown activity type.");
      const text = String(label || "").trim().slice(0, ACTIVITY_LABEL_MAX_LENGTH) || type;
      await addDoc(activityCollection, { type, label: text, at: serverTimestamp() });
      return { type, label: text, at: new Date() };
    },

    // Updates the day streak for today's visit and returns it.
    async recordVisit(profile) {
      const streak = nextStreak(profile);
      const { changed, ...fields } = streak;
      if (changed) await setDoc(userDoc, { ...identity(), ...fields }, { merge: true });
      return fields;
    },

    async addTask(title) {
      const value = String(title || "").trim().slice(0, TASK_TITLE_MAX_LENGTH);
      if (!value) throw new Error("A task needs a title.");
      const created = await addDoc(tasksCollection, {
        title: value,
        done: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { id: created.id, title: value, done: false };
    },

    async setTaskDone(task, done) {
      await setDoc(
        doc(tasksCollection, task.id),
        { title: task.title, done: Boolean(done), updatedAt: serverTimestamp() },
        { merge: true },
      );
    },

    async deleteTask(taskId) {
      await deleteDoc(doc(tasksCollection, taskId));
    },

    // Writes this account's public leaderboard entry. Only the name and progress numbers
    // are shared with other signed-in users; email, notes, tasks and logins stay private.
    async publishLeaderboard({ practiceSolved, tasksDone, tasksTotal, currentStreak, longestStreak }) {
      const entry = {
        name,
        practiceSolved,
        tasksDone,
        tasksTotal,
        currentStreak,
        longestStreak,
        points: computeScore({ practiceSolved, tasksDone, currentStreak }),
        lastSeen: serverTimestamp(),
      };
      await setDoc(leaderboardDoc, entry);
      return entry;
    },

    // Live list of the top learners. Calls onChange with rows sorted by points.
    watchLeaderboard(onChange, onError) {
      return onSnapshot(
        query(collection(db, "leaderboard"), orderBy("points", "desc"), limit(LEADERBOARD_LIMIT)),
        (snapshot) => {
          // The first result can come from memory with only this user's own write; wait for the server.
          if (snapshot.metadata.fromCache) return;
          onChange(snapshot.docs.map((entry) => {
            const data = entry.data();
            return {
              uid: entry.id,
              name: String(data.name || "Learner"),
              points: Number(data.points) || 0,
              practiceSolved: Number(data.practiceSolved) || 0,
              tasksDone: Number(data.tasksDone) || 0,
              tasksTotal: Number(data.tasksTotal) || 0,
              currentStreak: Number(data.currentStreak) || 0,
              longestStreak: Number(data.longestStreak) || 0,
              lastSeen: data.lastSeen?.toDate?.() || null,
            };
          }));
        },
        onError,
      );
    },

    async savePracticeSolved(ids) {
      const solved = [...new Set<string>(ids)].filter((id) => PRACTICE_IDS.includes(id));
      await setDoc(practiceDoc, { solved, updatedAt: serverTimestamp() });
      return solved;
    },

    // Saves a received message so it shows in the message history.
    async saveMessage({ title, body, link }) {
      const entry = {
        title: String(title || "CodeInit").slice(0, 120),
        body: String(body || "").slice(0, 500),
        link: String(link || "").slice(0, 500),
        at: serverTimestamp(),
      };
      await addDoc(messagesCollection, entry);
      return { ...entry, at: new Date() };
    },

    async listMessages({ count = 30 } = {}) {
      const snap = await getDocs(query(messagesCollection, orderBy("at", "desc"), limit(count)));
      return snap.docs.map((entry) => {
        const data = entry.data();
        return { id: entry.id, title: data.title, body: data.body, link: data.link, at: data.at?.toDate?.() || null };
      });
    },

    // Browsers where this account turned notifications on.
    async listDevices() {
      const snap = await getDocs(query(devicesCollection, orderBy("updatedAt", "desc"), limit(20)));
      return snap.docs.map((entry) => {
        const data = entry.data();
        return { id: entry.id, userAgent: String(data.userAgent || ""), updatedAt: data.updatedAt?.toDate?.() || null };
      });
    },

    async removeDevice(deviceId) {
      await deleteDoc(doc(devicesCollection, deviceId));
    },

    // Which lessons this account has finished, for every course.
    async loadCourseProgress() {
      const [progressSnap, certificateSnap] = await Promise.all([
        getDocs(query(coursesCollection, limit(30))),
        getDocs(query(certificatesCollection, limit(30))),
      ]);
      const progress = {};
      progressSnap.docs.forEach((entry) => {
        const done = entry.data().completedLessons;
        progress[entry.id] = Array.isArray(done) ? done.filter((id) => typeof id === "string") : [];
      });
      const certificates = {};
      certificateSnap.docs.forEach((entry) => {
        certificates[entry.id] = {
          courseTitle: String(entry.data().courseTitle || ""),
          issuedAt: entry.data().issuedAt?.toDate?.() || null,
        };
      });
      return { progress, certificates };
    },

    async saveCourseProgress(courseId, completedLessons) {
      const lessons = [...new Set(completedLessons.filter((id) => typeof id === "string"))].slice(0, 40);
      await setDoc(doc(coursesCollection, courseId), { completedLessons: lessons, updatedAt: serverTimestamp() });
      return lessons;
    },

    // Only works once every lesson is finished; the rules check that too.
    async issueCertificate(courseId, courseTitle) {
      const entry = { courseTitle: String(courseTitle || "").slice(0, 160), issuedAt: serverTimestamp() };
      await setDoc(doc(certificatesCollection, courseId), entry);
      return { ...entry, issuedAt: new Date() };
    },

    async saveNotificationsEnabled(enabled) {
      await setDoc(userDoc, { ...identity(), notificationsEnabled: Boolean(enabled) }, { merge: true });
    },

    async saveFocus(pathKey) {
      if (!LEARNING_PATH_KEYS.includes(pathKey)) throw new Error("Unknown learning path.");
      await setDoc(userDoc, { ...identity(), activeLearningPath: pathKey }, { merge: true });
    },

    // Saves the note in Firestore and keeps a text copy at users/{uid}/notes/quick-note.txt.
    async saveNote(text) {
      const value = String(text || "").slice(0, NOTE_MAX_LENGTH);
      await setDoc(noteDoc, { text: value, updatedAt: serverTimestamp() });
      await uploadString(
        ref(storage, `users/${uid}/notes/quick-note.txt`),
        value,
        "raw",
        { contentType: "text/plain;charset=utf-8" },
      );
    },
  };
};

// Old versions of the site kept a few values in this browser's localStorage.
// Read them once so they can be moved into the account, then delete them.
const LEGACY_KEYS = {
  focus: "codeInitActiveLearningPath",
  note: "codeInitQuickNote",
  remember: "codeInitRememberSession",
};

export const takeLegacyLocalData = () => {
  const result = { focus: null, note: null };
  try {
    const storage = globalThis.localStorage;
    if (!storage) return result;
    const focus = storage.getItem(LEGACY_KEYS.focus);
    const note = storage.getItem(LEGACY_KEYS.note);
    if (LEARNING_PATH_KEYS.includes(focus)) result.focus = focus;
    if (note) result.note = note.slice(0, NOTE_MAX_LENGTH);
    Object.values(LEGACY_KEYS).forEach((key) => storage.removeItem(key));
  } catch {
    // Browser storage may be blocked; there is nothing to move in that case.
  }
  return result;
};

export const withTimeout = (promise, ms) =>
  Promise.race([
    promise,
    new Promise<any>((_, reject) => {
      setTimeout(() => reject(new Error("timeout")), ms);
    }),
  ]);
