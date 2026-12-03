// Static tasks page: the 40 topics (#); a topic (#topic-N) with its subtopics and the Day review;
// a subtopic (#sub-N-S) with Write the code / Fix the code / Test (#sub-N-S-write|fix|test);
// Day review steps: a task with an editor (#day-N) and the topic quiz (#quiz-N).
// Code runs in the browser with the Python page's Pyodide worker; "Check" tests the program's output.
// A finished day gives 30 points, saved on the student's account (../task-sync.js). Code drafts are saved on the
// account too (users/{uid}/drafts); nothing is kept in the browser — progress is held in memory while the page is open.
import { TOPICS, taskForDay } from "./tasks-data.js";
import { checkOutput } from "./check.js";
import { runPython } from "../py-run.js";
import {
  finishedDays, recordDay, submittedCode, quizResults, recordQuiz, subResults, recordSub,
  POINTS_PER_TASK, POINTS_PER_ANSWER, POINTS_PER_SUB_TASK, POINTS_PER_TEST_ANSWER,
} from "../task-sync.js";
import { getDraft, saveDraft } from "../../../shared/account-store.js";
import { nextTopic, lastTopic, continueCard } from "../progress.js";

const app = document.getElementById("st-app");
const head = document.querySelector(".page-head");
const DONE_KEY = "ci-static-done";
const codeKey = (day) => `ci-static-code-${day}`;

const memory = new Map();
const store = {
  get(key, fallback) { return memory.has(key) ? memory.get(key) : fallback; },
  set(key, value) { memory.set(key, value); },
  remove(key) { memory.delete(key); },
};
const doneDays = () => new Set(JSON.parse(store.get(DONE_KEY, "[]")));
const markDone = (...days) => { const d = doneDays(); days.forEach((x) => d.add(x)); store.set(DONE_KEY, JSON.stringify([...d])); };
const QUIZ_KEY = "ci-static-quiz";   // { topic: { answers, correct, points } }
const quizDone = () => { try { return new Map(Object.entries(JSON.parse(store.get(QUIZ_KEY, "{}"))).map(([k, v]) => [Number(k), v])); } catch { return new Map(); } };
const SUB_STORE_KEY = "ci-static-sub";   // { "T-S-K": { points, correct?, answers? } }
const subStore = () => { try { return new Map(Object.entries(JSON.parse(store.get(SUB_STORE_KEY, "{}")))); } catch { return new Map(); } };
const markSub = (key, r) => { const m = Object.fromEntries(subStore()); m[key] = r.answers ? { answers: r.answers, correct: r.correct, points: r.points } : { points: r.points }; store.set(SUB_STORE_KEY, JSON.stringify(m)); };
const markQuiz = (t, r) => { const m = Object.fromEntries(quizDone()); m[t] = { answers: r.answers, correct: r.correct, points: r.points }; store.set(QUIZ_KEY, JSON.stringify(m)); };
// Older versions kept a copy of the progress in this browser; the account has it, so the copy is deleted.
try { for (const key of [DONE_KEY, QUIZ_KEY, SUB_STORE_KEY]) localStorage.removeItem(key); } catch { /* storage blocked */ }

const h = (tag, cls?, text?) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
};
const html = (tag, cls, markup) => { const el = h(tag, cls); el.innerHTML = markup; return el; };   // trusted task text only

const ICON = {
  write: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/></svg>',
  fix: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v4M16 2v4"/><path d="M9 9h6a3 3 0 0 1 3 3v3a6 6 0 0 1-12 0v-3a3 3 0 0 1 3-3z"/><path d="M3 13h3M18 13h3M4 20l2.5-2M20 20l-2.5-2"/></svg>',
  tick: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
  quiz: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
};
const KIND = { write: "Write the code", fix: "Fix the error", quiz: "Quiz" };   // Day review steps

// ---------- "Submit?" pop-up ----------
let confirmDialog = null;
function confirmSubmit(heading = "Submit this task?", body = "Your code will be checked now. If it passes, the task is completed and your code is locked: you can't change it afterwards.") {
  if (!confirmDialog) {
    confirmDialog = h("dialog", "st-confirm");
    confirmDialog.setAttribute("aria-labelledby", "st-confirm-title");
    const card = h("div", "st-confirm-card");
    const title = h("h2", "", "");
    title.id = "st-confirm-title";
    const text = h("p");
    const row = h("div", "st-confirm-actions");
    const no = h("button", "secondary-action", "No, keep editing");
    const yes = h("button", "primary-action", "Yes, submit");
    no.type = yes.type = "button";
    no.value = "no"; yes.value = "yes";
    row.append(no, yes);
    card.append(title, text, row);
    confirmDialog.append(card);
    document.body.append(confirmDialog);
    for (const b of [no, yes]) b.addEventListener("click", () => confirmDialog.close(b.value));
    confirmDialog.addEventListener("click", (e) => { if (e.target === confirmDialog) confirmDialog.close("no"); });
  }
  confirmDialog.querySelector("h2").textContent = heading;
  confirmDialog.querySelector("p").textContent = body;
  confirmDialog.returnValue = "no";
  confirmDialog.showModal();
  confirmDialog.querySelector(".secondary-action").focus();
  return new Promise<any>((resolve) => confirmDialog.addEventListener("close", () => resolve(confirmDialog.returnValue === "yes"), { once: true }));
}

// ---------- Day review steps: 1 Fix the error, 2 Write the code, 3 Quiz ----------
const stepsOf = (t) => [
  { kind: "fix", hash: `#day-${t * 2}`, day: t * 2 },
  { kind: "write", hash: `#day-${t * 2 - 1}`, day: t * 2 - 1 },
  { kind: "quiz", hash: `#quiz-${t}`, quiz: t },
];
const stepDone = (step) => (step.kind === "quiz" ? quizDone().has(step.quiz) : doneDays().has(step.day));

// ---------- subtopic steps: 1 Write the code, 2 Fix the code, 3 Test ----------
const SUB_KINDS = ["write", "fix", "test"];
const SUB_KIND = { write: "Write the code", fix: "Fix the code", test: "Test" };
const subKey = (t, s, kind) => `${t}-${s}-${kind}`;
const subHash = (t, s, kind?) => `#sub-${t}-${s}${kind ? `-${kind}` : ""}`;
const subDone = (t, s, kind) => subStore().has(subKey(t, s, kind));
const subCount = (t) => TOPICS[t - 1].subtopics.length;
// Steps finished / total in a topic: its subtopics' steps, then the Day review.
function topicProgress(t) {
  let done = stepsOf(t).filter(stepDone).length, all = 3;
  for (let s = 1; s <= subCount(t); s++) { all += 3; done += SUB_KINDS.filter((k) => subDone(t, s, k)).length; }
  return { done, all };
}

const subtopicFiles = new Map();   // topic -> Promise of its subtopics (subtopics/day-N.js)
const loadSubtopics = (t) => {
  if (!subtopicFiles.has(t)) subtopicFiles.set(t, import(`./subtopics/day-${t}.js`).then((m) => m.default).catch((e) => { subtopicFiles.delete(t); throw e; }));
  return subtopicFiles.get(t);
};

// The step after this one: the next step of the subtopic, the next subtopic, the Day review, then the next topic.
function nextStep(t, kind) {
  const steps = stepsOf(t);
  const i = steps.findIndex((s) => s.kind === kind);
  if (steps[i + 1]) return { ...steps[i + 1], label: `Next: ${KIND[steps[i + 1].kind]} →` };
  if (t < TOPICS.length) return { hash: `#topic-${t + 1}`, label: `Next topic: ${TOPICS[t].title} →` };
  return { hash: "#", label: "Back to all topics →" };
}
function nextSubStep(t, s, kind) {
  const i = SUB_KINDS.indexOf(kind);
  if (SUB_KINDS[i + 1]) return { hash: subHash(t, s, SUB_KINDS[i + 1]), label: `Next: ${SUB_KIND[SUB_KINDS[i + 1]]} →` };
  if (s < subCount(t)) return { hash: subHash(t, s + 1, "write"), label: `Next: ${TOPICS[t - 1].subtopics[s]} →` };
  return { hash: `#topic-${t}`, label: "Next: Day review →" };
}
const totalPoints = () => doneDays().size * POINTS_PER_TASK + [...quizDone().values()].reduce((n, q) => n + q.points, 0)
  + [...subStore().values()].reduce((n, r) => n + r.points, 0);

function progressBar(done, all, label) {
  const progress = h("div", "st-progress");
  const pct = Math.round((done / all) * 100);
  const row = h("div", "st-progress-label");
  const n = (x) => x.toLocaleString("en-IN");
  row.append(h("strong", "", `${n(done)} / ${n(all)} ${label}`), h("span", "st-points-total", `⭐ ${n(totalPoints())} points`));
  progress.append(row, h("span", "st-progress-bar"));
  progress.lastChild.style.setProperty("--pct", `${pct}%`);
  progress.lastChild.setAttribute("role", "progressbar");
  progress.lastChild.setAttribute("aria-valuenow", String(pct));
  progress.lastChild.setAttribute("aria-label", "Steps done");
  return progress;
}

// A step card: icon, points badge, "Step N", title, subtitle, link.
function stepCard({ hash, kind, done, number, title, subtitle, badge }) {
  const card = h("a", `workspace-card st-day st-day-${kind}`);
  card.href = hash;
  if (done) card.dataset.done = "true";
  const top = h("div", "st-day-top");
  top.append(html("span", "st-day-icon", done ? ICON.tick : ICON[kind]), badge);
  card.append(top, h("span", "st-step-num", `Step ${number}`), h("h3", "", title), h("p", "", subtitle),
    h("span", "workspace-card-link", done ? (kind === "quiz" || kind === "test" ? "See answers →" : "Open again →") : "Start →"));
  return card;
}
const worth = (text) => h("span", "st-worth", text);
const earned = (text) => html("span", "st-done", `${ICON.check} ${text}`);

// ---------- list view: the 40 topics ----------
let topicQuery = "";   // kept across re-renders so a progress update doesn't clear the search
let topicStatus = "all";   // status filter, kept the same way
let lastWorked = 0;   // the topic worked on last: from the account's results, then the topic opened on this page
const STATUS = { all: "All", progress: "In progress", todo: "Not started", done: "Completed" };
const statusOf = (p) => (p.done === p.all ? "done" : p.done ? "progress" : "todo");

function topicMatches(topic, t, q) {
  if (!q) return { show: true, subs: [] };
  const subs = topic.subtopics.filter((title) => title.toLowerCase().includes(q));
  const show = String(t) === q || [topic.title, topic.about].some((text) => text.toLowerCase().includes(q)) || subs.length > 0;
  return { show, subs };
}

function renderList() {
  head.hidden = false;
  document.title = "Static tasks — Vins Code";
  const wrap = h("div", "st-list");
  let done = 0, all = 0;
  TOPICS.forEach((_, i) => { const p = topicProgress(i + 1); done += p.done; all += p.all; });

  const t = nextTopic(TOPICS.length, (n) => statusOf(topicProgress(n)) !== "done", lastWorked);
  if (t) {
    const p = topicProgress(t);
    wrap.append(continueCard({
      href: `#topic-${t}`, kicker: p.done ? "Continue where you left off" : done ? "Up next" : "Start here",
      title: `Topic ${t} · ${TOPICS[t - 1].title}`, meta: `${p.done} of ${p.all} steps done · ${TOPICS[t - 1].about}`,
      progress: p.done / p.all, action: p.done ? "Continue" : "Start",
    }));
  }

  const search = html("label", "st-search", '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span class="visually-hidden">Search topics</span>');
  const input = h("input");
  input.type = "search";
  input.placeholder = "Search topics and subtopics";
  input.autocomplete = "off";
  input.value = topicQuery;
  search.append(input);
  const empty = h("p", "st-search-empty");
  empty.hidden = true;
  const statuses = h("div", "st-filter");
  statuses.setAttribute("role", "group");
  statuses.setAttribute("aria-label", "Show topics");
  const statusButtons = Object.entries(STATUS).map(([value, label]) => {
    const b = h("button", "", label);
    b.type = "button";
    b.dataset.status = value;
    b.setAttribute("aria-pressed", String(value === topicStatus));
    b.addEventListener("click", () => {
      topicStatus = value;
      statusButtons.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      filter();
    });
    statuses.append(b);
    return b;
  });
  const toolbar = h("div", "st-toolbar");
  toolbar.append(search, statuses, progressBar(done, all, "steps done"));
  wrap.append(toolbar);

  const grid = h("div", "st-topics");
  const cards = [];
  TOPICS.forEach((topic, i) => {
    const t = i + 1;
    const p = topicProgress(t);
    const finished = p.done === p.all;
    const card = h("a", "workspace-card st-topic-card");
    card.href = `#topic-${t}`;
    if (finished) card.dataset.done = "true";
    const top = h("div", "st-day-top");
    top.append(finished ? html("span", "st-day-icon st-topic-badge", ICON.tick) : h("span", "st-day-icon st-topic-badge", String(t)));
    const meter = h("span", "st-meter");
    meter.setAttribute("aria-label", `${p.done} of ${p.all} steps done`);
    meter.style.setProperty("--pct", `${Math.round((p.done / p.all) * 100)}%`);
    top.append(h("span", "st-count", `${p.done}/${p.all}`), meter);
    const parts = topic.subtopics.length ? `${topic.subtopics.length} subtopics · Day review` : "Day review";
    card.append(top, h("span", "st-topic-num", `Topic ${t}`), h("h3", "", topic.title), h("p", "", topic.about),
      h("span", "st-topic-parts", parts),
      h("span", "workspace-card-link", finished ? "Completed · open →" : p.done ? "Continue →" : "Start →"));
    const hits = h("span", "st-search-hits");
    card.querySelector(".st-topic-parts").after(hits);
    cards.push({ card, hits, topic, t, status: statusOf(p) });
    grid.append(card);
  });
  wrap.append(grid, empty);
  app.replaceChildren(wrap);

  const filter = () => {
    const q = topicQuery.trim().toLowerCase();
    let shown = 0;
    for (const { card, hits, topic, t, status } of cards) {
      const { show: match, subs } = topicMatches(topic, t, q);
      const show = match && (topicStatus === "all" || status === topicStatus);
      card.hidden = !show;
      hits.hidden = !subs.length;
      hits.textContent = subs.length ? `Matches: ${subs.join(", ")}` : "";
      if (show) shown++;
    }
    empty.hidden = shown > 0;
    empty.textContent = q ? `No ${topicStatus === "all" ? "" : `${STATUS[topicStatus].toLowerCase()} `}topics match "${topicQuery.trim()}".`
      : `No ${STATUS[topicStatus].toLowerCase()} topics yet.`;
  };
  input.addEventListener("input", () => { topicQuery = input.value; filter(); });
  input.addEventListener("keydown", (e) => { if (e.key === "Escape" && input.value) { input.value = topicQuery = ""; filter(); } });
  filter();
  if (topicQuery) input.focus();
}

// ---------- topic view: its subtopics, then the Day review (3 steps) ----------
function renderTopic(t) {
  const topic = TOPICS[t - 1];
  if (!topic) { location.hash = ""; return; }
  lastWorked = t;
  head.hidden = true;
  document.title = `${topic.title} — Vins Code`;
  const view = h("div", "st-topic-view");
  const back = h("a", "tk-back", "← All topics");
  back.href = "#";
  const titles = h("div", "st-topic-head");
  titles.append(h("span", "eyebrow", `Topic ${t} of ${TOPICS.length}`), h("h1", "st-task-title", topic.title), h("p", "", topic.about));
  const p = topicProgress(t);
  view.append(back, titles, progressBar(p.done, p.all, "steps done"));

  if (topic.subtopics.length) {
    view.append(h("h2", "st-section-title", "Subtopics"));
    const grid = h("div", "st-subtopics");
    topic.subtopics.forEach((title, i) => {
      const s = i + 1;
      const n = SUB_KINDS.filter((k) => subDone(t, s, k)).length;
      const card = h("a", "workspace-card st-sub-card");
      card.href = subHash(t, s);
      if (n === 3) card.dataset.done = "true";
      const top = h("div", "st-day-top");
      top.append(n === 3 ? html("span", "st-day-icon st-topic-badge", ICON.tick) : h("span", "st-day-icon st-topic-badge", `${t}.${s}`));
      const dots = h("span", "st-dots");
      dots.setAttribute("aria-label", `${n} of 3 steps done`);
      for (const k of SUB_KINDS) { const d = h("span", "st-dot"); if (subDone(t, s, k)) d.dataset.done = "true"; d.title = SUB_KIND[k]; dots.append(d); }
      top.append(dots);
      card.append(top, h("h3", "", title), h("p", "", "Write the code · Fix the code · Test"),
        h("span", "workspace-card-link", n === 3 ? "Completed · open →" : n ? `Continue (${n}/3) →` : "Start →"));
      grid.append(card);
    });
    view.append(grid, h("h2", "st-section-title", "Day review"));
  }

  const list = h("div", "st-steps");
  stepsOf(t).forEach((step, i) => {
    const done = stepDone(step);
    let badge;
    if (step.kind === "quiz") {
      const r = quizDone().get(step.quiz);
      badge = r ? earned(`${r.correct}/5 · +${r.points}`) : worth(`up to ${5 * POINTS_PER_ANSWER} pts`);
    } else badge = done ? earned(`Done · +${POINTS_PER_TASK}`) : worth(`${POINTS_PER_TASK} pts`);
    list.append(stepCard({ hash: step.hash, kind: step.kind, done, number: i + 1, title: KIND[step.kind],
      subtitle: step.kind === "quiz" ? "5 quick questions" : topic[step.kind].title, badge }));
  });
  view.append(list);
  app.replaceChildren(view);
  window.scrollTo({ top: 0 });
}

// ---------- subtopic view: Write the code, Fix the code, Test ----------
async function renderSubtopic(t, s) {
  const topic = TOPICS[t - 1];
  if (!topic || !topic.subtopics[s - 1]) { location.hash = topic ? `#topic-${t}` : ""; return; }
  lastWorked = t;
  head.hidden = true;
  const title = topic.subtopics[s - 1];
  document.title = `${title} · ${topic.title} — Vins Code`;
  const view = h("div", "st-topic-view");
  const back = h("a", "tk-back", `← Topic ${t}`);
  back.href = `#topic-${t}`;
  const titles = h("div", "st-topic-head");
  titles.append(h("span", "eyebrow", `Topic ${t} · ${topic.title} · Subtopic ${s} of ${topic.subtopics.length}`), h("h1", "st-task-title", title));
  const list = h("div", "st-steps");
  const subs = await loadSubtopics(t).catch(() => null);
  if (!subs) { list.append(h("p", "st-intro", "Couldn't load this subtopic. Check your connection and reload.")); }
  else SUB_KINDS.forEach((kind, i) => {
    const done = subDone(t, s, kind);
    const r = subStore().get(subKey(t, s, kind));
    const n = subs[s - 1].test.length;
    const badge = kind === "test"
      ? (r ? earned(`${r.correct}/${n} · +${r.points}`) : worth(`up to ${n * POINTS_PER_TEST_ANSWER} pts`))
      : (done ? earned(`Done · +${POINTS_PER_SUB_TASK}`) : worth(`${POINTS_PER_SUB_TASK} pts`));
    list.append(stepCard({ hash: subHash(t, s, kind), kind: kind === "test" ? "quiz" : kind, done, number: i + 1, title: SUB_KIND[kind],
      subtitle: kind === "test" ? `${n} questions` : subs[s - 1][kind].title, badge }));
  });
  if (!location.hash.startsWith(subHash(t, s))) return;   // moved on while loading
  view.append(back, titles, list);
  app.replaceChildren(view);
  window.scrollTo({ top: 0 });
}

// One subtopic step: the editor for write/fix, the question form for the test.
async function renderSubStep(t, s, kind) {
  const topic = TOPICS[t - 1];
  if (!topic || !topic.subtopics[s - 1]) { location.hash = topic ? `#topic-${t}` : ""; return; }
  const want = location.hash;
  const subs = await loadSubtopics(t).catch(() => null);
  if (location.hash !== want) return;
  if (!subs) { app.replaceChildren(h("p", "st-intro", "Couldn't load this task. Check your connection and reload.")); return; }
  const sub = subs[s - 1];
  const key = subKey(t, s, kind);
  const common = {
    eyebrow: `Topic ${t} · ${topic.title} · ${sub.title}`,
    backHref: subHash(t, s), backLabel: `← ${sub.title}`,
    next: nextSubStep(t, s, kind),
  };
  if (kind === "test") {
    renderQuiz({
      ...common,
      questions: sub.test, perAnswer: POINTS_PER_TEST_ANSWER,
      title: `Test · ${sub.title} — Vins Code`, heading: `Test: ${sub.title}`,
      saved: subStore().get(key),
      remote: () => subResults().then((m) => m.get(key)),
      markLocal: (r) => markSub(key, r),
      record: (answers, correct) => recordSub({ day: t, sub: s, kind, topic: topic.title, title: sub.title, answers, correct }),
    });
    return;
  }
  renderTask({
    ...common,
    kind, task: sub[kind], label: SUB_KIND[kind], points: POINTS_PER_SUB_TASK,
    codeKey: `ci-static-code-sub-${key}`,
    done: subDone(t, s, kind),
    submitted: () => subResults().then((m) => m.get(key)?.code ?? null),
    markDone: () => markSub(key, { points: POINTS_PER_SUB_TASK }),
    record: (code) => recordSub({ day: t, sub: s, kind, topic: topic.title, title: sub[kind].title, code }),
  });
}

// ---------- quiz view (Day quiz and subtopic tests) ----------
function renderDayQuiz(t) {
  const topic = TOPICS[t - 1];
  if (!topic) { location.hash = ""; return; }
  renderQuiz({
    questions: topic.quiz, perAnswer: POINTS_PER_ANSWER,
    title: `Quiz · ${topic.title} — Vins Code`, heading: `Quiz: ${topic.quiz.length} questions`,
    eyebrow: `Topic ${t} · ${topic.title}`, backHref: `#topic-${t}`, backLabel: `← Topic ${t}`,
    next: nextStep(t, "quiz"),
    saved: quizDone().get(t),
    remote: () => quizResults().then((m) => m.get(t)),
    markLocal: (r) => markQuiz(t, r),
    record: (answers, correct) => recordQuiz({ quiz: t, topic: topic.title, answers, correct }),
  });
}

function renderQuiz(spec) {
  const questions = spec.questions;
  const passMark = Math.ceil(questions.length * 0.6);
  head.hidden = true;
  document.title = spec.title;
  const view = h("div", "st-task st-quiz");
  const back = h("a", "tk-back", spec.backLabel);
  back.href = spec.backHref;
  const titleRow = h("div", "st-task-head");
  const titles = h("div");
  titles.append(h("span", "eyebrow", spec.eyebrow), h("h1", "st-task-title", spec.heading));
  titleRow.append(html("span", "st-day-icon st-day-quiz", ICON.quiz), titles);
  const intro = h("p", "st-intro", `Choose one answer per question. ${spec.perAnswer} point${spec.perAnswer === 1 ? "" : "s"} for each correct answer. You can submit once.`);

  const form = h("form", "st-quiz-form");
  const picks = new Array(questions.length).fill(null);
  const items = questions.map((q, qi) => {
    const box = h("fieldset", "st-q");
    const legend = h("legend");
    legend.append(h("span", "st-q-num", `${qi + 1}.`), html("span", "", q.q));
    box.append(legend);
    const inputs = q.options.map((opt, oi) => {
      const lab = h("label", "st-opt");
      const input = h("input");
      input.type = "radio"; input.name = `q${qi}`; input.value = String(oi);
      input.addEventListener("change", () => { picks[qi] = oi; update(); });
      lab.append(input, h("span", "st-opt-letter", "ABCD"[oi]), h("span", "st-opt-text", opt));
      box.append(lab);
      return { lab, input };
    });
    form.append(box);
    return { box, inputs };
  });

  const bar = h("div", "st-bar");
  const submit = h("button", "primary-action st-check", "Submit answers");
  submit.type = "submit";
  const status = h("span", "st-status");
  bar.append(submit, status);
  form.append(bar);
  const result = h("div", "st-result");
  result.setAttribute("aria-live", "polite");
  view.append(back, titleRow, intro, form, result);
  app.replaceChildren(view);
  window.scrollTo({ top: 0 });

  function update() {
    const left = picks.filter((p) => p === null).length;
    submit.disabled = left > 0;
    status.textContent = left ? `${left} question${left === 1 ? "" : "s"} left` : "All answered";
  }
  update();

  // Shows the marked answers and locks the quiz.
  function reveal(answers) {
    let correct = 0;
    questions.forEach((q, qi) => {
      const { box, inputs } = items[qi];
      inputs.forEach(({ lab, input }, oi) => {
        input.disabled = true;
        input.checked = answers[qi] === oi;
        if (oi === q.answer) lab.dataset.state = "right";
        else if (answers[qi] === oi) lab.dataset.state = "wrong";
      });
      if (answers[qi] === q.answer) correct++;
      box.dataset.state = answers[qi] === q.answer ? "right" : "wrong";
      if (!box.querySelector(".st-why")) box.append(h("p", "st-why", `${answers[qi] === q.answer ? "✓ Correct." : "✗ Not quite."} ${q.why}`));
    });
    bar.hidden = true;
    return correct;
  }

  if (spec.saved?.answers) result.replaceChildren(scoreBox(reveal(spec.saved.answers), spec.saved.points, null));
  spec.remote().then((r) => {
    if (!r || !view.isConnected || bar.hidden) return;
    spec.markLocal(r);
    result.replaceChildren(scoreBox(reveal(r.answers), r.points, null));
  }).catch(() => {});

  function scoreBox(correct, points, award) {
    const box = h("div", `st-verdict ${correct >= passMark ? "st-pass" : "st-fail"}`);
    const title = h("strong", "st-verdict-title");
    if (correct >= passMark) title.append(html("span", "st-tick-big", ICON.tick));
    title.append(`You scored ${correct} / ${questions.length}`);
    box.append(title, award || h("p", "st-award st-award-ok", `+${points} point${points === 1 ? "" : "s"} for this ${spec.heading.startsWith("Test") ? "test" : "quiz"}`));
    const next = spec.next;
    const go = h("a", "primary-action", next.label);
    go.href = next.hash;
    box.append(go);
    return box;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (picks.includes(null) || bar.hidden) return;
    if (!(await confirmSubmit("Submit your answers?", "Your answers will be marked now. You can only submit once."))) return;
    const answers = picks.slice();
    const correct = reveal(answers);
    const points = correct * spec.perAnswer;
    spec.markLocal({ answers, correct, points });
    const award = h("p", "st-award", "Saving your points…");
    result.replaceChildren(scoreBox(correct, points, award));
    const save = () => spec.record(answers, correct)
      .then((r) => {
        award.className = "st-award st-award-ok";
        award.textContent = r.firstTime ? `+${r.points} points! Total task points: ${r.total}` : `Already answered before: ${r.record.correct}/${questions.length} (+${r.record.points}) was saved then. Total: ${r.total}`;
        if (!r.firstTime) spec.markLocal(r.record);
      })
      .catch((error) => {
        console.error("[tasks] quiz save", error);
        award.className = "st-award st-award-err";
        award.textContent = "Couldn't save your points (check your connection). ";
        const retry = h("button", "st-reset", "Try again");
        retry.type = "button";
        retry.addEventListener("click", () => { award.className = "st-award"; award.textContent = "Saving your points…"; save(); });
        award.append(retry);
      });
    save();
    result.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
}

// ---------- task view ----------
function renderDayTask(day) {
  const info = taskForDay(day);
  if (!info) { location.hash = ""; return; }
  const { kind, topic, task, topicNumber } = info;
  renderTask({
    kind, task, label: KIND[kind], points: POINTS_PER_TASK,
    eyebrow: `Topic ${topicNumber} · ${topic.title} · Day review`,
    backHref: `#topic-${topicNumber}`, backLabel: `← Topic ${topicNumber}`,
    next: nextStep(topicNumber, kind),
    codeKey: codeKey(day),
    done: doneDays().has(day),
    submitted: () => submittedCode(day),
    markDone: () => markDone(day),
    record: (code) => recordDay({ day, kind, topic: topic.title, title: task.title, code }),
  });
}

// The code editor for a write/fix task. spec: { kind, task, label, points, eyebrow, backHref, backLabel, next,
// codeKey, done, submitted(), markDone(), record(code) }.
function renderTask(spec) {
  const { kind, task } = spec;
  head.hidden = true;
  document.title = `${spec.label} · ${task.title} — Vins Code`;

  const view = h("div", "st-task");
  const back = h("a", "tk-back", spec.backLabel);
  back.href = spec.backHref;

  const titleRow = h("div", "st-task-head");
  const badge = html("span", `st-day-icon st-day-${kind}`, ICON[kind]);
  const titles = h("div");
  titles.append(h("span", "eyebrow", spec.eyebrow), h("h1", "st-task-title", `${spec.label}: ${task.title}`));
  titleRow.append(badge, titles);

  // Left: instructions
  const brief = h("aside", "st-brief");
  brief.append(h("p", "st-intro", task.intro));
  brief.append(h("h3", "", kind === "write" ? "Write code that…" : "Things to look for"));
  const ol = h(kind === "write" ? "ol" : "ul", "st-points");
  task.points.forEach((p) => ol.append(html("li", "", p)));
  brief.append(ol);
  if (task.check.output !== undefined) {
    brief.append(h("h3", "", "Expected output"));
    brief.append(h("pre", "st-expected", task.check.output));
  }
  if (task.tip) brief.append(h("p", "st-tip", `💡 ${task.tip}`));

  // Right: editor + output
  const work = h("div", "st-work");
  const editor = h("div", "st-editor");
  const gutter = h("pre", "st-gutter");
  gutter.setAttribute("aria-hidden", "true");
  const code = h("textarea", "st-code");
  code.spellcheck = false;
  code.setAttribute("autocapitalize", "off");
  code.setAttribute("autocomplete", "off");
  code.setAttribute("aria-label", "Your Python code");
  code.placeholder = kind === "write" ? "Write your Python code here…" : "";
  code.value = store.get(spec.codeKey, task.starter);
  // The saved draft comes from the account (moved there from this browser if an older version kept it here).
  getDraft(spec.codeKey, spec.codeKey).then((saved) => {
    if (saved == null || code.dataset.touched) return;
    store.set(spec.codeKey, saved);
    code.value = saved;
    numbers();
  }).catch((error) => console.warn("[tasks] draft", error));
  editor.append(gutter, code);

  const bar = h("div", "st-bar");
  const run = h("button", "secondary-action st-run", "▶ Run");
  const check = h("button", "primary-action st-check", "Submit");
  const reset = h("button", "st-reset", "Reset code");
  [run, check, reset].forEach((b) => { b.type = "button"; });
  run.title = "Run (Ctrl/⌘ + Enter)";
  const status = h("span", "st-status");
  bar.append(run, check, status, reset);

  // Tasks that read input() get a box with what input() receives (one line per call). Submit always uses the task's own input.
  let stdinBox = null;
  if (task.check.stdin !== undefined) {
    stdinBox = h("textarea", "st-stdin");
    stdinBox.rows = 3;
    stdinBox.spellcheck = false;
    stdinBox.value = task.check.stdin.replace(/\n$/, "");
    stdinBox.setAttribute("aria-label", "Program input");
  }
  const output = h("pre", "st-output");
  output.setAttribute("aria-label", "Program output");
  output.append(h("span", "st-muted", "Output appears here. Press ▶ Run."));
  const lockNote = h("p", "st-locked-note");
  lockNote.hidden = true;
  lockNote.append(html("span", "st-tick-big st-tick-sm", ICON.tick), "Completed: your submitted code is locked and can't be changed.");
  const result = h("div", "st-result");
  result.setAttribute("aria-live", "polite");
  work.append(lockNote, editor, bar);
  if (stdinBox) {
    const label = h("label", "st-stdin-label", "Input for ▶ Run (one line per input() call)");
    label.append(stdinBox);
    work.append(label);
  }
  work.append(output, result);

  const layout = h("div", "st-layout");
  layout.append(brief, work);
  view.append(back, titleRow, layout);
  app.replaceChildren(view);
  window.scrollTo({ top: 0 });

  // editor behaviour
  const numbers = () => { gutter.textContent = Array.from({ length: code.value.split("\n").length }, (_, i) => i + 1).join("\n"); };
  numbers();
  code.addEventListener("scroll", () => { gutter.scrollTop = code.scrollTop; });
  code.addEventListener("input", () => { code.dataset.touched = "1"; numbers(); store.set(spec.codeKey, code.value); saveDraft(spec.codeKey, code.value); });
  code.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); run.click(); return; }
    if (e.key === "Tab" && !e.altKey && !code.readOnly) {
      e.preventDefault();
      const { selectionStart: a, selectionEnd: b, value } = code;
      if (e.shiftKey) {
        const lineStart = value.lastIndexOf("\n", a - 1) + 1;
        const n = value.slice(lineStart, lineStart + 4).match(/^ */)[0].length;
        if (n) { code.setRangeText("", lineStart, lineStart + n, "end"); code.selectionStart = code.selectionEnd = Math.max(lineStart, a - n); }
      } else code.setRangeText("    ", a, b, "end");
      code.dispatchEvent(new Event("input"));
    }
  });

  let busy = false;
  const setBusy = (on, text = "") => { busy = on; run.disabled = check.disabled = on; status.textContent = text; };
  const show = (stream, text) => {
    if (output.querySelector(".st-muted")) output.replaceChildren();
    output.append(h("span", stream === "err" ? "st-err" : "", text));
    output.scrollTop = output.scrollHeight;
  };
  const execute = async (stdin = "") => {
    output.replaceChildren();
    result.replaceChildren();
    setBusy(true, "Starting Python…");
    try {
      const res = await runPython(code.value, { stdin, onOutput: show, onStatus: (t) => { status.textContent = t; } });
      if (!res.out && !res.err) show("out", "(no output)");
      status.textContent = res.ok ? `Finished${res.ms !== undefined ? ` in ${res.ms} ms` : ""}` : "Error";
      return res;
    } catch (error) {
      show("err", `Could not start Python: ${error.message}\nCheck your connection and try again.`);
      status.textContent = "";
      return null;
    } finally { busy = false; run.disabled = check.disabled = false; }
  };

  // A finished day is read-only: the submitted code stays as it was (Run still works).
  const lock = (submitted?) => {
    code.readOnly = true;
    editor.classList.add("st-locked");
    check.hidden = reset.hidden = true;
    lockNote.hidden = false;
    if (typeof submitted === "string") { code.value = submitted; numbers(); }
  };
  if (spec.done) {
    lock();
    spec.submitted().then((c) => { if (c !== null && code.isConnected) lock(c); }).catch(() => {});
  }

  run.addEventListener("click", () => { if (!busy) execute(stdinBox ? stdinBox.value.replace(/\n?$/, "\n") : ""); });
  check.addEventListener("click", async () => {
    if (busy || code.readOnly) return;
    if (!(await confirmSubmit())) { code.focus(); return; }
    const res = await execute(task.check.stdin || "");
    if (!res) return;
    const verdict = checkOutput(task.check, res);
    const box = h("div", `st-verdict ${verdict.pass ? "st-pass" : "st-fail"}`);
    const title = h("strong", "st-verdict-title");
    if (verdict.pass) title.append(html("span", "st-tick-big", ICON.tick), "Task complete!");
    else title.textContent = "Not yet — keep going";
    box.append(title);
    const list = h("ul", "st-checks");
    for (const item of verdict.items) {
      const li = h("li", item.ok ? "ok" : "no", `${item.ok ? "✓" : "✗"} ${item.label}`);
      if (!item.ok && item.got !== undefined) li.append(h("small", "", `  you printed: ${item.got === undefined || item.got === "" ? "(nothing)" : item.got}`));
      list.append(li);
    }
    box.append(list);
    if (verdict.pass) {
      spec.markDone();
      const submitted = code.value;
      lock();
      const award = h("p", "st-award", "Saving your points…");
      box.append(award);
      const save = () => spec.record(submitted)
        .then((r) => {
          award.className = "st-award st-award-ok";
          award.textContent = r.firstTime ? `+${r.points} points! Total task points: ${r.total}` : `Already finished before — your ${spec.points} points were given then. Total: ${r.total}`;
        })
        .catch((error) => {
          console.error("[tasks] save", error);
          award.className = "st-award st-award-err";
          award.textContent = "Couldn't save your points (check your connection). ";
          const retry = h("button", "st-reset", "Try again");
          retry.type = "button";
          retry.addEventListener("click", () => { award.className = "st-award"; award.textContent = "Saving your points…"; save(); });
          award.append(retry);
        });
      save();
      const next = spec.next;
      const go = h("a", "primary-action", next.label);
      go.href = next.hash;
      box.append(go);
    }
    result.replaceChildren(box);
    result.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  reset.addEventListener("click", () => {
    if (reset.dataset.confirm !== "1") {
      reset.dataset.confirm = "1"; reset.textContent = "Click again to reset";
      setTimeout(() => { reset.dataset.confirm = ""; reset.textContent = "Reset code"; }, 3000);
      return;
    }
    code.value = task.starter; store.remove(spec.codeKey); saveDraft(spec.codeKey, null); numbers();
    reset.dataset.confirm = ""; reset.textContent = "Reset code";
    code.focus();
  });
}

// ---------- routing ----------
function route() {
  const sub = location.hash.match(/^#sub-(\d+)-(\d+)(?:-(write|fix|test))?$/);
  if (sub) { const [t, s] = [Number(sub[1]), Number(sub[2])]; sub[3] ? renderSubStep(t, s, sub[3]) : renderSubtopic(t, s); return; }
  const m = location.hash.match(/^#(day|topic|quiz)-(\d+)$/);
  if (!m) renderList();
  else if (m[1] === "day") renderDayTask(Number(m[2]));
  else if (m[1] === "topic") renderTopic(Number(m[2]));
  else renderDayQuiz(Number(m[2]));
}
window.addEventListener("hashchange", route);
route();
// Progress saved on the account (e.g. from another device) shows up once it has loaded.
Promise.all([finishedDays(), quizResults(), subResults()]).then(([days, quizzes, subs]) => {
  lastWorked ||= lastTopic(subs, quizzes);
  const before = doneDays(), beforeQuiz = quizDone(), beforeSub = subStore();
  const added = [...days].filter((d) => !before.has(d));
  const addedQuiz = [...quizzes.keys()].filter((t) => !beforeQuiz.has(t));
  const addedSub = [...subs.keys()].filter((k) => !beforeSub.has(k));
  if (!added.length && !addedQuiz.length && !addedSub.length) return;
  markDone(...added);
  addedQuiz.forEach((t) => markQuiz(t, quizzes.get(t)));
  addedSub.forEach((k) => markSub(k, subs.get(k)));
  const open = location.hash.match(/^#(day|topic|quiz|sub)-([\d-]+?)(?:-(write|fix|test))?$/);
  // Re-draw the list, topic and subtopic pages; an open task only if it turned out to be finished (quiz views update themselves).
  if (!open || open[1] === "topic" || (open[1] === "sub" && !open[3])
    || (open[1] === "day" && added.includes(Number(open[2])))
    || (open[1] === "sub" && open[3] !== "test" && addedSub.includes(`${open[2]}-${open[3]}`))) route();
}).catch((error) => console.warn("[tasks] progress", error));
