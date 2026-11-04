// Dynamic tasks page: AI-made Python tasks on demand.
// The jobfinder-codeinti Worker (/tasks/generate) asks Gemini, through the gemini-web2api proxy, for a task:
// a brief, starter code, a reference solution and hints. The solution runs here in Pyodide first and its
// real output becomes the expected output, so the check never depends on the model doing arithmetic right.
// The current task, its code, the generator choices and solved tasks are saved on the learner's account
// (../../play-sync.js); each solved task adds points to the leaderboard.
import { signedIn, loadDynamicCurrent, saveDynamicCurrent, loadDynamicSettings, saveDynamicSettings, dynamicResults, recordDynamic } from "../../play-sync.js";
import { TOPICS } from "../static/tasks-data.js";
import { checkOutput } from "../static/check.js";
import { runPython } from "../py-run.js";

const API = "https://jobfinder-codeinti.cloudgcp08.workers.dev/tasks/generate";
const KIND = { write: "Write the code", fix: "Fix the code" };
const LEVEL = { easy: "Easy", medium: "Medium", hard: "Hard" };

const app = document.getElementById("dt-app");
const h = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
};
// AI text is never parsed as HTML: `backticks` become <code>, everything else is plain text.
function richText(tag, cls, text) {
  const el = h(tag, cls);
  String(text).split(/(`[^`\n]+`)/).forEach((part) => {
    if (/^`[^`]+`$/.test(part)) el.append(h("code", "", part.slice(1, -1)));
    else el.append(part);
  });
  return el;
}

// Saves the task in progress, at most every 1.5 s while typing.
let saveTimer = 0;
function saveCurrent(current, now = false) {
  clearTimeout(saveTimer);
  const write = () => saveDynamicCurrent(current).catch((error) => console.error("[dynamic] save", error));
  if (now) write(); else saveTimer = setTimeout(write, 1500);
}
const newId = () => `dyn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// ---------- generator form ----------
// Topic is Python; the second list is any of the course's 40 Python topics, or "Any topic" (a random one each time).
// The search box above it narrows that list by topic title, description or subtopic name.
const settings = { pyTopic: "", kind: "write", level: "easy" };

const form = h("form", "dt-gen");
form.noValidate = true;
const topicField = h("label", "dt-field");
topicField.append(h("span", "", "Topic"));
const topicSel = h("select");
topicSel.append(Object.assign(h("option", "", "Python"), { value: "Python" }));
topicField.append(topicSel);
const subField = h("label", "dt-field");
subField.append(h("span", "", "Python topic"));
const subSel = h("select");
const subSearch = Object.assign(h("input", "dt-topic-search"), { type: "search", placeholder: "Search topics", autocomplete: "off" });
subSearch.setAttribute("aria-label", "Search Python topics");
function fillTopics() {
  const q = subSearch.value.trim().toLowerCase();
  const keep = subSel.value;
  const hits = TOPICS.map((t, i) => [t, i]).filter(([t, i]) => !q || String(i + 1) === q
    || [t.title, t.about, ...t.subtopics].some((text) => text.toLowerCase().includes(q)));
  subSel.replaceChildren(Object.assign(h("option", "", q ? `Any topic (${hits.length} found)` : "Any topic"), { value: "" }));
  hits.forEach(([t, i]) => { const o = h("option", "", `${i + 1}. ${t.title}`); o.value = i; subSel.append(o); });
  // Keep the chosen topic if it still matches; otherwise pick the first match so Generate uses what was searched.
  subSel.value = hits.some(([, i]) => String(i) === keep) ? keep : q && hits.length ? String(hits[0][1]) : "";
}
fillTopics();
subSearch.addEventListener("input", () => { fillTopics(); storeSettings(); });
subSearch.addEventListener("keydown", (e) => {
  if (e.key === "Enter") e.preventDefault();
  if (e.key === "Escape" && subSearch.value) { subSearch.value = ""; fillTopics(); }
});
subField.append(subSearch, subSel);
function segment(name, label, options, value) {
  const box = h("fieldset", "dt-seg");
  box.append(h("legend", "", label));
  const row = h("div", "dt-seg-row");
  for (const [v, text] of Object.entries(options)) {
    const l = h("label");
    const input = Object.assign(h("input"), { type: "radio", name, value: v, checked: v === value });
    l.append(input, h("span", "", text));
    row.append(l);
  }
  box.append(row);
  return box;
}
const go = h("button", "primary-action dt-go", "✨ Generate task");
go.type = "submit";
const formNote = h("p", "dt-note", "Each task is new. Up to 40 a day.");
form.append(topicField, subField, segment("dt-kind", "Type", KIND, settings.kind), segment("dt-level", "Level", LEVEL, settings.level), go, formNote);
subSel.value = settings.pyTopic;
form.addEventListener("change", storeSettings);
function saveSettings() {
  settings.pyTopic = subSel.value;
  settings.kind = form.elements["dt-kind"].value;
  settings.level = form.elements["dt-level"].value;
}
function storeSettings() {
  saveSettings();
  saveDynamicSettings(settings).catch((error) => console.error("[dynamic] settings", error));
}
form.addEventListener("submit", (e) => { e.preventDefault(); generate(); });

const area = h("div", "dt-area");
app.append(form, area);

// ---------- generate ----------
let generating = false;
let lastTitle = "";
// Titles of recent tasks, so the AI doesn't repeat them.
async function recentTitles() {
  const done = await dynamicResults().catch(() => []);
  const titles = done.sort((a, b) => (b.solvedAt?.seconds || 0) - (a.solvedAt?.seconds || 0)).map((r) => r.title);
  return [...new Set([lastTitle, ...titles].filter(Boolean))].slice(0, 10);
}
async function generate() {
  if (generating) return;
  saveSettings();
  generating = true;
  go.disabled = true;
  const wait = h("div", "dt-wait");
  wait.append(h("span", "dt-spin"), h("p", "", "Writing a fresh task for you… this takes about 10–20 seconds."));
  area.replaceChildren(wait);
  wait.scrollIntoView({ block: "nearest", behavior: "smooth" });
  try {
    const user = await signedIn;
    const res = await fetch(API, {
      method: "POST",
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        topic: "Python",
        subtopic: TOPICS[settings.pyTopic === "" ? Math.floor(Math.random() * TOPICS.length) : settings.pyTopic].title,
        kind: settings.kind, level: settings.level,
        avoid: await recentTitles(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.task) throw new Error(data.error || "The AI could not make a task right now. Try again.");
    if (typeof data.left === "number") formNote.textContent = `Each task is new. ${data.left} left today.`;
    const current = { task: { ...data.task, id: newId() }, code: data.task.starter, expected: null, solved: false };
    lastTitle = current.task.title;
    saveCurrent(current, true);
    await renderTask(current);
  } catch (error) {
    const box = h("div", "dt-error");
    box.append(h("p", "", error.message || "Something went wrong."));
    const again = h("button", "secondary-action", "Try again");
    again.type = "button";
    again.addEventListener("click", generate);
    box.append(again);
    area.replaceChildren(box);
  } finally {
    generating = false;
    go.disabled = false;
  }
}

// ---------- task view ----------
async function renderTask(current, { scroll = true } = {}) {
  const { task } = current;
  const view = h("article", "dt-task");
  const head = h("div", "dt-task-head");
  const chips = h("div", "dt-chips");
  chips.append(h("span", `dt-chip dt-chip-${task.kind}`, KIND[task.kind]), h("span", "dt-chip", LEVEL[task.level] || task.level), h("span", "dt-chip dt-chip-topic", task.subtopic ? `${task.topic} · ${task.subtopic}` : task.topic));
  head.append(chips, h("h2", "dt-title", task.title));

  const brief = h("aside", "st-brief");
  brief.append(richText("p", "st-intro", task.brief));
  brief.append(h("h3", "", "Expected output"));
  const expectedBox = h("pre", "st-expected", "Working out the expected output…");
  brief.append(expectedBox);
  const hintList = h("ol", "dt-hints");
  const hintBtn = h("button", "st-reset dt-hint-btn", "💡 Show a hint");
  hintBtn.type = "button";
  let shown = 0;
  hintBtn.addEventListener("click", () => {
    hintList.append(richText("li", "", task.hints[shown]));
    shown += 1;
    hintBtn.textContent = `💡 Show another hint (${shown}/${task.hints.length})`;
    hintBtn.hidden = shown >= task.hints.length;
  });
  if (task.hints.length) brief.append(hintList, hintBtn);

  const work = h("div", "st-work");
  const editor = h("div", "st-editor");
  const gutter = h("pre", "st-gutter");
  gutter.setAttribute("aria-hidden", "true");
  const code = h("textarea", "st-code");
  Object.assign(code, { spellcheck: false, value: current.code });
  code.setAttribute("autocapitalize", "off");
  code.setAttribute("autocomplete", "off");
  code.setAttribute("aria-label", "Your Python code");
  editor.append(gutter, code);
  const bar = h("div", "st-bar");
  const run = h("button", "secondary-action st-run", "▶ Run");
  const check = h("button", "primary-action st-check", "Check");
  const status = h("span", "st-status");
  const reveal = h("button", "st-reset", "Show solution");
  const reset = h("button", "st-reset", "Reset code");
  [run, check, reveal, reset].forEach((b) => { b.type = "button"; });
  run.title = "Run (Ctrl/⌘ + Enter)";
  bar.append(run, check, status, reveal, reset);
  const output = h("pre", "st-output");
  output.setAttribute("aria-label", "Program output");
  output.append(h("span", "st-muted", "Output appears here. Press ▶ Run."));
  const result = h("div", "st-result");
  result.setAttribute("aria-live", "polite");
  const solutionBox = h("div", "dt-solution");
  solutionBox.hidden = true;
  work.append(editor, bar, output, result, solutionBox);

  const layout = h("div", "st-layout");
  layout.append(brief, work);
  view.append(head, layout);
  area.replaceChildren(view);
  if (scroll) view.scrollIntoView({ block: "start", behavior: "smooth" });

  const numbers = () => { gutter.textContent = Array.from({ length: code.value.split("\n").length }, (_, i) => i + 1).join("\n"); };
  numbers();
  const save = (now) => saveCurrent(current, now);
  code.addEventListener("scroll", () => { gutter.scrollTop = code.scrollTop; });
  code.addEventListener("input", () => { numbers(); current.code = code.value; save(); });
  code.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); run.click(); return; }
    if (e.key === "Tab" && !e.altKey) {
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
  const setBusy = (on) => { busy = on; run.disabled = check.disabled = on || current.expected === null; };
  const show = (stream, text) => {
    if (output.querySelector(".st-muted")) output.replaceChildren();
    output.append(h("span", stream === "err" ? "st-err" : "", text));
    output.scrollTop = output.scrollHeight;
  };
  async function execute(src) {
    output.replaceChildren();
    result.replaceChildren();
    setBusy(true);
    status.textContent = "Running…";
    try {
      const res = await runPython(src, { onOutput: show, onStatus: (t) => { status.textContent = t; } });
      if (!res.out && !res.err) show("out", "(no output)");
      status.textContent = res.ok ? `Finished${res.ms !== undefined ? ` in ${res.ms} ms` : ""}` : "Error";
      return res;
    } catch (error) {
      show("err", `Could not start Python: ${error.message}\nCheck your connection and try again.`);
      status.textContent = "";
      return null;
    } finally { setBusy(false); }
  }

  // The reference solution's real output is the expected output.
  if (current.expected === null) {
    setBusy(true);
    status.textContent = "Starting Python…";
    try {
      const ref = await runPython(task.solution, { onStatus: (t) => { status.textContent = t; } });
      const starter = task.kind === "fix" ? await runPython(task.starter) : null;
      const out = ref.out.replace(/\s+$/, "");
      if (!ref.ok || !out || (starter && starter.ok && starter.out.replace(/\s+$/, "") === out)) throw new Error("broken");
      current.expected = out;
      save(true);
    } catch {
      expectedBox.textContent = "This task came out broken (its own solution didn't work). Generate another one.";
      expectedBox.classList.add("dt-broken");
      status.textContent = "";
      run.disabled = check.disabled = true;
      return;
    }
    status.textContent = "";
  }
  expectedBox.textContent = current.expected;
  setBusy(false);

  const showSolution = () => {
    solutionBox.hidden = false;
    solutionBox.replaceChildren(h("h3", "", "Solution"), h("pre", "st-expected dt-solution-code", task.solution));
    reveal.hidden = true;
  };
  if (current.solved) markSolved(false);

  run.addEventListener("click", () => { if (!busy) execute(code.value); });
  check.addEventListener("click", async () => {
    if (busy) return;
    const res = await execute(code.value);
    if (!res) return;
    const verdict = checkOutput({ output: current.expected }, res);
    const box = h("div", `st-verdict ${verdict.pass ? "st-pass" : "st-fail"}`);
    box.append(h("strong", "st-verdict-title", verdict.pass ? "✓ Task complete!" : "Not yet — keep going"));
    const list = h("ul", "st-checks");
    for (const item of verdict.items) {
      const li = h("li", item.ok ? "ok" : "no", `${item.ok ? "✓" : "✗"} ${item.label}`);
      if (!item.ok && item.got !== undefined) li.append(h("small", "", `  you printed: ${item.got === "" ? "(nothing)" : item.got}`));
      list.append(li);
    }
    box.append(list);
    result.replaceChildren(box);
    if (verdict.pass) {
      current.solved = true;
      save(true);
      markSolved(true, box);
    }
    result.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  function markSolved(fresh, box) {
    if (!box) {
      box = h("div", "st-verdict st-pass");
      box.append(h("strong", "st-verdict-title", "✓ You solved this one."));
      result.replaceChildren(box);
    }
    const award = h("p", "st-award", "Saving…");
    box.append(award);
    const record = () => (task.id ? recordDynamic(task, current.code) : dynamicResults().then((r) => ({ points: 0, firstTime: false, solved: r.length })))
      .then((r) => {
        award.className = "st-award st-award-ok";
        award.textContent = `${r.firstTime ? `+${r.points} leaderboard points. ` : ""}${r.solved} dynamic task${r.solved === 1 ? "" : "s"} solved.`;
      })
      .catch((error) => {
        console.error("[dynamic] record", error);
        award.className = "st-award";
        award.textContent = "Couldn't save this result. ";
        const retry = h("button", "dt-retry", "Try again");
        retry.type = "button";
        retry.addEventListener("click", () => { award.textContent = "Saving…"; record(); });
        award.append(retry);
      });
    record();
    const next = h("button", "primary-action", "Next task →");
    next.type = "button";
    next.addEventListener("click", generate);
    box.append(next);
    if (fresh) showSolution();
  }
  reveal.addEventListener("click", () => {
    if (reveal.dataset.confirm !== "1") {
      reveal.dataset.confirm = "1"; reveal.textContent = "Sure? Click again";
      setTimeout(() => { reveal.dataset.confirm = ""; if (!reveal.hidden) reveal.textContent = "Show solution"; }, 3000);
      return;
    }
    showSolution();
  });
  reset.addEventListener("click", () => {
    if (reset.dataset.confirm !== "1") {
      reset.dataset.confirm = "1"; reset.textContent = "Click again to reset";
      setTimeout(() => { reset.dataset.confirm = ""; reset.textContent = "Reset code"; }, 3000);
      return;
    }
    code.value = task.starter; current.code = task.starter; save(true); numbers();
    reset.dataset.confirm = ""; reset.textContent = "Reset code";
  });
}

// Load the saved choices and reopen the last task, if any.
const loading = h("div", "dt-wait");
loading.append(h("span", "dt-spin"), h("p", "", "Loading your progress…"));
area.append(loading);
go.disabled = true;
Promise.all([loadDynamicSettings().catch(() => null), loadDynamicCurrent().catch(() => null)]).then(([prefs, saved]) => {
  if (prefs) {
    if (prefs.pyTopic === "" || TOPICS[prefs.pyTopic]) subSel.value = settings.pyTopic = prefs.pyTopic === "" ? "" : String(prefs.pyTopic);
    if (KIND[prefs.kind]) form.elements["dt-kind"].value = settings.kind = prefs.kind;
    if (LEVEL[prefs.level]) form.elements["dt-level"].value = settings.level = prefs.level;
  }
  go.disabled = false;
  if (saved?.task?.solution) { lastTitle = saved.task.title; renderTask(saved, { scroll: false }); return; }
  const intro = h("div", "dt-empty");
  intro.append(h("p", "", "Choose a topic above and press Generate. You'll get a brand-new task with starter code, hints and a solution you can check against."));
  area.replaceChildren(intro);
});
