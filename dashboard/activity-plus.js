// Recent activity: one timeline of everything the learner did, newest first.
// dashboard.js only lists its own activity log, so this shows a fuller list in place of #activity-feed:
//   users/{uid}/activity     to-dos, practice problems, notes, focus, lessons
//   users/{uid}/logins       sign-ins
//   users/{uid}/taskResults  static task steps, Day review tasks and quizzes (../tasks/task-sync.js)
//   users/{uid}/testResults  finished tests (./test/js/fde-sync.js)
// The original list stays in the page, hidden, because dashboard.js keeps writing to it.
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, collection, query, orderBy, limit, onSnapshot } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseApp, DB_NAME } from "./notes/notes-shared.js";

const original = document.getElementById("activity-feed");
if (original) start(original);

function start(original) {
  const max = Number(original.dataset.limit) || 5;
  const feed = document.createElement("ol");
  feed.className = "activity-feed";
  feed.setAttribute("aria-label", original.getAttribute("aria-label") || "Your recent activity");
  feed.innerHTML = '<li class="list-empty">Loading…</li>';
  original.hidden = true;
  original.after(feed);

  const SUB_KIND = { write: "Write the code", fix: "Fix the code", test: "Test" };
  const ACTIVITY = {
    task_added: ["+", "Added a task"], task_completed: ["✓", "Completed a task"], task_reopened: ["↺", "Reopened a task"],
    task_deleted: ["×", "Deleted a task"], practice_solved: ["◇", "Solved a practice problem"],
    practice_unsolved: ["◇", "Marked a practice problem unsolved"], note_saved: ["✎", "Saved a note"],
    focus_set: ["◎", "Set your focus"], lesson_completed: ["▶", "Completed a lesson"], lesson_reopened: ["▶", "Reopened a lesson"],
  };
  const toDate = (v) => (v && typeof v.toDate === "function" ? v.toDate() : v instanceof Date ? v : null);
  const pts = (n) => (n ? ` · +${n} pts` : "");

  // Each source maps its documents to { at, type, icon, text }.
  const SOURCES = {
    activity: {
      q: (col) => query(col("activity"), orderBy("at", "desc"), limit(max)),
      map: (x) => {
        const [icon, verb] = ACTIVITY[x.type] || ["•", "Activity"];
        return { at: toDate(x.at), type: x.type, icon, text: x.label ? `${verb}: ${x.label}` : verb };
      },
    },
    logins: {
      q: (col) => query(col("logins"), orderBy("at", "desc"), limit(max)),
      map: (x) => ({ at: toDate(x.at), type: "login", icon: "→", text: typeof x.device === "string" && x.device ? `Signed in on ${x.device}` : "Signed in" }),
    },
    tasks: {
      q: (col) => query(col("taskResults"), orderBy("completedAt", "desc"), limit(max)),
      map: (x) => {
        const at = toDate(x.completedAt);
        if (x.kind === "quiz") return { at, type: "static", icon: "?", text: `Quiz: ${x.topic} · ${x.correct}/5 correct${pts(x.points)}` };
        if (x.sub) {
          const what = x.kind === "test" ? `Test · ${x.correct}/10 correct` : SUB_KIND[x.kind] || x.kind;
          return { at, type: "static", icon: "★", text: `Static task ${x.day}.${x.sub} ${x.title} · ${what}${pts(x.points)}` };
        }
        return { at, type: "static", icon: "★", text: `Day review: ${x.title || x.topic}${pts(x.points)}` };
      },
    },
    tests: {
      q: (col) => query(col("testResults"), orderBy("submittedAt", "desc"), limit(max)),
      map: (x) => ({
        at: toDate(x.submittedAt), type: "test", icon: "%",
        text: `Test: ${x.title} · ${x.correct}/${x.total} correct (${Math.round(Number(x.percentage) || 0)}%)${pts(x.points)}`,
      }),
    },
  };

  const items = {};   // source name -> mapped entries (missing = not loaded yet)
  const ago = (d) => {
    const s = Math.round((Date.now() - d.getTime()) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
  };
  function render() {
    const list = Object.values(items).flat().filter((e) => e.at).sort((a, b) => b.at - a.at).slice(0, max);
    if (!list.length) {
      const loading = Object.keys(items).length < Object.keys(SOURCES).length;
      feed.innerHTML = `<li class="list-empty">${loading ? "Loading…" : "No activity yet. Finish a task or a test and it shows up here."}</li>`;
      return;
    }
    feed.replaceChildren(...list.map((e) => {
      const li = document.createElement("li");
      li.dataset.type = e.type;
      const icon = document.createElement("span");
      icon.className = "activity-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = e.icon;
      const text = document.createElement("span");
      text.className = "activity-text";
      text.textContent = text.title = e.text;
      const time = document.createElement("time");
      time.dateTime = e.at.toISOString();
      time.title = e.at.toLocaleString("en-IN");
      time.textContent = ago(e.at);
      li.append(icon, text, time);
      return li;
    }));
  }
  setInterval(() => { if (!document.hidden) render(); }, 60000);

  const app = firebaseApp();
  const db = getFirestore(app, DB_NAME);
  let stops = [];
  onAuthStateChanged(getAuth(app), (user) => {
    stops.forEach((stop) => stop());
    stops = [];
    for (const k of Object.keys(items)) delete items[k];
    if (!user) return;
    const col = (name) => collection(db, "users", user.uid, name);
    stops = Object.entries(SOURCES).map(([name, src]) => onSnapshot(src.q(col), (snap) => {
      items[name] = snap.docs.map((d) => src.map(d.data()));
      render();
    }, (err) => {
      console.error(`[activity] ${name}`, err);
      items[name] = [];
      render();
    }));
  });
}
