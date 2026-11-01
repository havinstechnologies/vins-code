// Practice points: the first thing a learner does in a Practice tool each day (typing, clicking a button,
// working inside an embedded notebook) earns PRACTICE_DAY_POINTS once that day, saved by play-sync.js
// (users/{uid}/practiceDays/{yyyymmdd} + playLeaderboard). Just opening a page doesn't count.
// Loaded on every Practice tool page: <script type="module" src="../../dashboard/practice-points.js"></script>
import { signedIn, recordPracticeDay, practiceDayId } from "./play-sync.js";

const KEY = "codeinit:practice-day";
let busy = false;

function claimedToday(uid) {
  try { return localStorage.getItem(`${KEY}:${uid}`) === practiceDayId(); } catch { return false; }
}
function rememberToday(uid) {
  try { localStorage.setItem(`${KEY}:${uid}`, practiceDayId()); } catch { /* storage blocked */ }
}

function toast(text) {
  const el = document.createElement("div");
  el.className = "pp-toast";
  el.setAttribute("role", "status");
  el.innerHTML = '<b>+50</b><span></span>';
  el.querySelector("span").textContent = text;
  document.body.append(el);
  setTimeout(() => el.classList.add("pp-toast-out"), 3800);
  setTimeout(() => el.remove(), 4400);
}

async function practised() {
  if (busy) return;
  busy = true;
  try {
    const user = await signedIn;
    if (claimedToday(user.uid)) return;
    const r = await recordPracticeDay();
    rememberToday(user.uid);
    if (r.firstToday) toast(`practice points for today · ${r.days} day${r.days === 1 ? "" : "s"} practised`);
  } catch (err) {
    console.error(err);   // try again on the next action
  } finally {
    busy = false;
  }
}

const inTool = (el) => el instanceof Element && el.closest("main") && !el.closest("nav, header, footer, .sidebar");
document.addEventListener("keydown", (e) => { if (!e.repeat && inTool(e.target)) practised(); }, true);
document.addEventListener("click", (e) => { if (inTool(e.target) && e.target.closest("button, a[target=_blank], input, select, textarea, [contenteditable], [role=button], .cm-content")) practised(); }, true);
// Clicks inside an embedded notebook or editor (iframe) don't reach the page: the window blurs instead.
addEventListener("blur", () => setTimeout(() => { if (document.activeElement?.tagName === "IFRAME") practised(); }, 0));
