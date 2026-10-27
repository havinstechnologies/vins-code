// Static tasks page: the 20 topics (#), a topic's 3 steps (#topic-N), one task with an editor (#day-N) and a topic quiz (#quiz-N).
// Code runs in the browser with the Python page's Pyodide worker; "Check" tests the program's output.
// A finished day gives 30 points, saved on the student's account (../task-sync.js); each day's code
// and a copy of the progress are also kept in this browser (localStorage) so the page opens instantly.
import { TOPICS, taskForDay } from "./tasks-data.js";
import { checkOutput } from "./check.js";
import { finishedDays, recordDay, submittedCode, quizResults, recordQuiz, POINTS_PER_TASK, POINTS_PER_ANSWER } from "../task-sync.js";

const app = document.getElementById("st-app");
const head = document.querySelector(".page-head");
const DONE_KEY = "ci-static-done";
const codeKey = (day) => `ci-static-code-${day}`;
const RUN_LIMIT_MS = 10000;

const store = {
  get(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* private mode */ } },
};
const doneDays = () => new Set(JSON.parse(store.get(DONE_KEY, "[]")));
const markDone = (...days) => { const d = doneDays(); days.forEach((x) => d.add(x)); store.set(DONE_KEY, JSON.stringify([...d])); };
const QUIZ_KEY = "ci-static-quiz";   // { topic: { answers, correct, points } }
const quizDone = () => { try { return new Map(Object.entries(JSON.parse(store.get(QUIZ_KEY, "{}"))).map(([k, v]) => [Number(k), v])); } catch { return new Map(); } };
const markQuiz = (t, r) => { const m = Object.fromEntries(quizDone()); m[t] = { answers: r.answers, correct: r.correct, points: r.points }; store.set(QUIZ_KEY, JSON.stringify(m)); };

const h = (tag, cls, text) => {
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
const KIND = { write: "Write the code", fix: "Fix the error", quiz: "Quiz" };

// ---------- Python runner (shared worker from the Python page) ----------
let worker = null, ready = null;
function python(onStatus) {
  if (ready) return ready;
  worker = new Worker(new URL("../../python/py-worker.js", import.meta.url), { type: "module" });
  ready = new Promise((resolve, reject) => {
    const listen = ({ data }) => {
      if (data.type === "status") onStatus?.(data.text);
      else if (data.type === "ready") { worker.removeEventListener("message", listen); resolve(worker); }
      else if (data.type === "fatal") { worker.removeEventListener("message", listen); reject(new Error(data.text)); }
    };
    worker.addEventListener("message", listen);
    worker.postMessage({ type: "init", packages: [] });
  });
  ready.catch(() => resetPython());
  return ready;
}
function resetPython() { worker?.terminate(); worker = null; ready = null; }

// Runs code; resolves { ok, out, err, ms }. Stops a program that runs too long (e.g. an endless loop).
async function runPython(code, { stdin = "", onOutput, onStatus } = {}) {
  const w = await python(onStatus);
  return new Promise((resolve) => {
    let out = "", err = "";
    const finish = (result) => { clearTimeout(timer); w.removeEventListener("message", listen); resolve({ out, err, ...result }); };
    const fail = (text) => { err += text; onOutput?.("err", text); finish({ ok: false }); };
    const timer = setTimeout(() => {
      resetPython();
      fail(`Stopped: the program ran for more than ${RUN_LIMIT_MS / 1000} seconds (an endless loop?).\n`);
    }, RUN_LIMIT_MS);
    const listen = ({ data }) => {
      if (data.type === "output") { if (data.stream === "out") out += data.text; else err += data.text; onOutput?.(data.stream, data.text); }
      else if (data.type === "echo") { out += data.text; onOutput?.("out", data.text); }
      else if (data.type === "status") onStatus?.(data.text);
      else if (data.type === "needInput") fail(stdin ? "The program asked for more input() than this task gives it.\n" : "This task doesn't need input() — remove it and try again.\n");
      else if (data.type === "done") finish({ ok: data.ok, ms: data.ms });
      else if (data.type === "fatal") fail(`${data.text}\n`);
    };
    w.addEventListener("message", listen);
    w.postMessage({ type: "run", code, filename: "main.py", files: {}, stdin });
  });
}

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
  return new Promise((resolve) => confirmDialog.addEventListener("close", () => resolve(confirmDialog.returnValue === "yes"), { once: true }));
}

// ---------- topic steps: 1 Fix the error, 2 Write the code, 3 Quiz ----------
const stepsOf = (t) => [
  { kind: "fix", hash: `#day-${t * 2}`, day: t * 2 },
  { kind: "write", hash: `#day-${t * 2 - 1}`, day: t * 2 - 1 },
  { kind: "quiz", hash: `#quiz-${t}`, quiz: t },
];
const stepDone = (step) => (step.kind === "quiz" ? quizDone().has(step.quiz) : doneDays().has(step.day));
const stepPoints = (step) => (step.kind === "quiz" ? quizDone().get(step.quiz)?.points ?? 0 : POINTS_PER_TASK);
// The step after this one: the next step of the topic, else the first step of the next topic.
function nextStep(t, kind) {
  const steps = stepsOf(t);
  const i = steps.findIndex((s) => s.kind === kind);
  if (steps[i + 1]) return { ...steps[i + 1], label: `Next: ${KIND[steps[i + 1].kind]} →` };
  if (t < TOPICS.length) return { ...stepsOf(t + 1)[0], label: `Next topic: ${TOPICS[t].title} →` };
  return { hash: "#", label: "Back to all topics →" };
}
const totalPoints = () => doneDays().size * POINTS_PER_TASK + [...quizDone().values()].reduce((n, q) => n + q.points, 0);

// ---------- list view: the 20 topics ----------
function renderList() {
  head.hidden = false;
  document.title = "Static tasks — Code Init";
  const wrap = h("div", "st-list");
  const all = TOPICS.length * 3;
  const finished = TOPICS.reduce((n, _, i) => n + stepsOf(i + 1).filter(stepDone).length, 0);

  const progress = h("div", "st-progress");
  const pct = Math.round((finished / all) * 100);
  const label = h("div", "st-progress-label");
  label.append(h("strong", "", `${finished} / ${all} steps done`), h("span", "st-points-total", `⭐ ${totalPoints()} points`));
  progress.append(label, h("span", "st-progress-bar"));
  progress.lastChild.style.setProperty("--pct", `${pct}%`);
  progress.lastChild.setAttribute("role", "progressbar");
  progress.lastChild.setAttribute("aria-valuenow", String(pct));
  progress.lastChild.setAttribute("aria-label", "Steps done");
  wrap.append(progress);

  const grid = h("div", "st-topics");
  TOPICS.forEach((topic, i) => {
    const steps = stepsOf(i + 1);
    const n = steps.filter(stepDone).length;
    const card = h("a", "workspace-card st-topic-card");
    card.href = `#topic-${i + 1}`;
    if (n === steps.length) card.dataset.done = "true";
    const top = h("div", "st-day-top");
    top.append(n === steps.length ? html("span", "st-day-icon st-topic-badge", ICON.tick) : h("span", "st-day-icon st-topic-badge", String(i + 1)));
    const dots = h("span", "st-dots");
    dots.setAttribute("aria-label", `${n} of ${steps.length} steps done`);
    for (const step of steps) { const d = h("span", "st-dot"); if (stepDone(step)) d.dataset.done = "true"; d.title = KIND[step.kind]; dots.append(d); }
    top.append(dots);
    card.append(top, h("span", "st-topic-num", `Topic ${i + 1}`), h("h3", "", topic.title), h("p", "", topic.about),
      h("span", "workspace-card-link", n === steps.length ? "Completed · open →" : n ? `Continue (${n}/3) →` : "Start →"));
    grid.append(card);
  });
  wrap.append(grid);
  app.replaceChildren(wrap);
}

// ---------- topic view: its 3 steps ----------
function renderTopic(t) {
  const topic = TOPICS[t - 1];
  if (!topic) { location.hash = ""; return; }
  head.hidden = true;
  document.title = `${topic.title} — Code Init`;
  const view = h("div", "st-topic-view");
  const back = h("a", "tk-back", "← All topics");
  back.href = "#";
  const titles = h("div", "st-topic-head");
  titles.append(h("span", "eyebrow", `Topic ${t} of ${TOPICS.length}`), h("h1", "st-task-title", topic.title), h("p", "", topic.about));
  const list = h("div", "st-steps");
  stepsOf(t).forEach((step, i) => {
    const done = stepDone(step);
    const card = h("a", `workspace-card st-day st-day-${step.kind}`);
    card.href = step.hash;
    if (done) card.dataset.done = "true";
    const top = h("div", "st-day-top");
    top.append(html("span", "st-day-icon", done ? ICON.tick : ICON[step.kind]));
    if (step.kind === "quiz") {
      const r = quizDone().get(step.quiz);
      top.append(r ? html("span", "st-done", `${ICON.check} ${r.correct}/5 · +${r.points}`) : h("span", "st-worth", `up to ${5 * POINTS_PER_ANSWER} pts`));
    } else top.append(done ? html("span", "st-done", `${ICON.check} Done · +${POINTS_PER_TASK}`) : h("span", "st-worth", `${POINTS_PER_TASK} pts`));
    const sub = step.kind === "quiz" ? "5 quick questions" : topic[step.kind].title;
    card.append(top, h("span", "st-step-num", `Step ${i + 1}`), h("h3", "", KIND[step.kind]), h("p", "", sub),
      h("span", "workspace-card-link", done ? (step.kind === "quiz" ? "See answers →" : "Open again →") : "Start →"));
    list.append(card);
  });
  view.append(back, titles, list);
  app.replaceChildren(view);
  window.scrollTo({ top: 0 });
}

// ---------- quiz view ----------
function renderQuiz(t) {
  const topic = TOPICS[t - 1];
  if (!topic) { location.hash = ""; return; }
  head.hidden = true;
  document.title = `Quiz · ${topic.title} — Code Init`;
  const view = h("div", "st-task st-quiz");
  const back = h("a", "tk-back", `← Topic ${t}`);
  back.href = `#topic-${t}`;
  const titleRow = h("div", "st-task-head");
  const titles = h("div");
  titles.append(h("span", "eyebrow", `Topic ${t} · ${topic.title}`), h("h1", "st-task-title", "Quiz: 5 questions"));
  titleRow.append(html("span", "st-day-icon st-day-quiz", ICON.quiz), titles);
  const intro = h("p", "st-intro", `Choose one answer per question. ${POINTS_PER_ANSWER} points for each correct answer. You can submit once.`);

  const form = h("form", "st-quiz-form");
  const picks = new Array(topic.quiz.length).fill(null);
  const items = topic.quiz.map((q, qi) => {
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
    topic.quiz.forEach((q, qi) => {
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

  const saved = quizDone().get(t);
  if (saved) {
    const correct = reveal(saved.answers);
    result.replaceChildren(scoreBox(correct, saved.points, null));
  }
  quizResults().then((m) => {
    const r = m.get(t);
    if (!r || !view.isConnected || bar.hidden) return;
    markQuiz(t, r);
    result.replaceChildren(scoreBox(reveal(r.answers), r.points, null));
  }).catch(() => {});

  function scoreBox(correct, points, award) {
    const box = h("div", `st-verdict ${correct >= 3 ? "st-pass" : "st-fail"}`);
    const title = h("strong", "st-verdict-title");
    if (correct >= 3) title.append(html("span", "st-tick-big", ICON.tick));
    title.append(`You scored ${correct} / ${topic.quiz.length}`);
    box.append(title, award || h("p", "st-award st-award-ok", `+${points} points for this quiz`));
    const next = nextStep(t, "quiz");
    const go = h("a", "primary-action", next.label);
    go.href = next.hash;
    box.append(go);
    return box;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (picks.includes(null) || bar.hidden) return;
    if (!(await confirmSubmit("Submit your answers?", "Your answers will be marked now. You can only submit this quiz once."))) return;
    const answers = picks.slice();
    const correct = reveal(answers);
    const points = correct * POINTS_PER_ANSWER;
    markQuiz(t, { answers, correct, points });
    const award = h("p", "st-award", "Saving your points…");
    result.replaceChildren(scoreBox(correct, points, award));
    const save = () => recordQuiz({ quiz: t, topic: topic.title, answers, correct })
      .then((r) => {
        award.className = "st-award st-award-ok";
        award.textContent = r.firstTime ? `+${r.points} points! Total task points: ${r.total}` : `Already answered before: ${r.record.correct}/5 (+${r.record.points}) was saved then. Total: ${r.total}`;
        if (!r.firstTime) markQuiz(t, r.record);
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
function renderTask(day) {
  const info = taskForDay(day);
  if (!info) { location.hash = ""; return; }
  const { kind, topic, task, topicNumber } = info;
  head.hidden = true;
  document.title = `${KIND[kind]} · ${topic.title} — Code Init`;

  const view = h("div", "st-task");
  const back = h("a", "tk-back", `← Topic ${topicNumber}`);
  back.href = `#topic-${topicNumber}`;

  const titleRow = h("div", "st-task-head");
  const badge = html("span", `st-day-icon st-day-${kind}`, ICON[kind]);
  const titles = h("div");
  titles.append(h("span", "eyebrow", `Topic ${topicNumber} · ${topic.title}`), h("h1", "st-task-title", `${KIND[kind]}: ${task.title}`));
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
  code.value = store.get(codeKey(day), task.starter);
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
  code.addEventListener("input", () => { numbers(); store.set(codeKey(day), code.value); });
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
  const lock = (submitted) => {
    code.readOnly = true;
    editor.classList.add("st-locked");
    check.hidden = reset.hidden = true;
    lockNote.hidden = false;
    if (typeof submitted === "string") { code.value = submitted; numbers(); }
  };
  if (doneDays().has(day)) {
    lock();
    submittedCode(day).then((c) => { if (c !== null && code.isConnected) lock(c); }).catch(() => {});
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
      markDone(day);
      const submitted = code.value;
      lock();
      const award = h("p", "st-award", "Saving your points…");
      box.append(award);
      const save = () => recordDay({ day, kind, topic: topic.title, title: task.title, code: submitted })
        .then((r) => {
          award.className = "st-award st-award-ok";
          award.textContent = r.firstTime ? `+${r.points} points! Total task points: ${r.total}` : `Already finished before — your ${POINTS_PER_TASK} points were given then. Total: ${r.total}`;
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
      const next = nextStep(topicNumber, kind);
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
    code.value = task.starter; store.remove(codeKey(day)); numbers();
    reset.dataset.confirm = ""; reset.textContent = "Reset code";
    code.focus();
  });
}

// ---------- routing ----------
function route() {
  const m = location.hash.match(/^#(day|topic|quiz)-(\d+)$/);
  if (!m) renderList();
  else if (m[1] === "day") renderTask(Number(m[2]));
  else if (m[1] === "topic") renderTopic(Number(m[2]));
  else renderQuiz(Number(m[2]));
}
window.addEventListener("hashchange", route);
route();
// Progress saved on the account (e.g. from another device) shows up once it has loaded.
Promise.all([finishedDays(), quizResults()]).then(([days, quizzes]) => {
  const before = doneDays(), beforeQuiz = quizDone();
  const added = [...days].filter((d) => !before.has(d));
  const addedQuiz = [...quizzes.keys()].filter((t) => !beforeQuiz.has(t));
  if (!added.length && !addedQuiz.length) return;
  markDone(...added);
  addedQuiz.forEach((t) => markQuiz(t, quizzes.get(t)));
  const open = location.hash.match(/^#(day|topic|quiz)-(\d+)$/);
  // Re-draw the list and topic pages; an open task only if it turned out to be finished (the quiz view updates itself).
  if (!open || open[1] === "topic" || (open[1] === "day" && added.includes(Number(open[2])))) route();
}).catch((error) => console.warn("[tasks] progress", error));
