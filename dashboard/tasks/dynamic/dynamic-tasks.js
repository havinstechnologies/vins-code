// Dynamic tasks page: AI-made Python tasks on demand.
// The jobfinder-codeinti Worker (/tasks/generate) asks Gemini, through the gemini-web2api proxy, for a task:
// a brief, starter code, a reference solution and hints. The solution runs here in Pyodide first and its
// real output becomes the expected output, so the check never depends on the model doing arithmetic right.
// The current task, its code and recent titles are kept in this browser (localStorage).
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { firebaseApp } from "../../notes/notes-shared.js";
import { TOPICS } from "../static/tasks-data.js";
import { checkOutput } from "../static/check.js";
import { runPython } from "../py-run.js";

const API = "https://jobfinder-codeinti.cloudgcp08.workers.dev/tasks/generate";
const KEYS = { settings: "ci-dyn-settings", current: "ci-dyn-current", history: "ci-dyn-history", solved: "ci-dyn-solved" };
const KIND = { write: "Write the code", fix: "Fix the code" };
const LEVEL = { easy: "Easy", medium: "Medium", hard: "Hard" };

const app = document.getElementById("dt-app");
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } },
};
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

const auth = getAuth(firebaseApp());
const signedIn = new Promise((resolve) => onAuthStateChanged(auth, (u) => { if (u) resolve(u); }));

// ---------- generator form ----------
const settings = { topic: 0, sub: "", kind: "write", level: "easy", ...store.get(KEYS.settings, {}) };
if (!TOPICS[settings.topic]) settings.topic = 0;

const form = h("form", "dt-gen");
form.noValidate = true;
const topicField = h("label", "dt-field");
topicField.append(h("span", "", "Topic"));
const topicSel = h("select");
TOPICS.forEach((t, i) => { const o = h("option", "", `${i + 1}. ${t.title}`); o.value = i; topicSel.append(o); });
topicField.append(topicSel);
const subField = h("label", "dt-field");
subField.append(h("span", "", "Subtopic"));
const subSel = h("select");
subField.append(subSel);
function fillSubs() {
  subSel.replaceChildren(Object.assign(h("option", "", "Any subtopic"), { value: "" }));
  (TOPICS[topicSel.value].subtopics || []).forEach((s) => { const o = h("option", "", s); o.value = s; subSel.append(o); });
}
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
topicSel.value = settings.topic;
fillSubs();
subSel.value = settings.sub;
topicSel.addEventListener("change", () => { fillSubs(); saveSettings(); });
form.addEventListener("change", saveSettings);
function saveSettings() {
  settings.topic = Number(topicSel.value);
  settings.sub = subSel.value;
  settings.kind = form.elements["dt-kind"].value;
  settings.level = form.elements["dt-level"].value;
  store.set(KEYS.settings, settings);
}
form.addEventListener("submit", (e) => { e.preventDefault(); generate(); });

const area = h("div", "dt-area");
app.append(form, area);

// ---------- generate ----------
let generating = false;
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
        topic: TOPICS[settings.topic].title, subtopic: settings.sub, kind: settings.kind, level: settings.level,
        avoid: store.get(KEYS.history, []).slice(0, 10),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.task) throw new Error(data.error || "The AI could not make a task right now. Try again.");
    if (typeof data.left === "number") formNote.textContent = `Each task is new. ${data.left} left today.`;
    store.set(KEYS.history, [data.task.title, ...store.get(KEYS.history, []).filter((t) => t !== data.task.title)].slice(0, 20));
    const current = { task: data.task, code: data.task.starter, expected: null, solved: false };
    store.set(KEYS.current, current);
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
  const save = () => store.set(KEYS.current, current);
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
      save();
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
    if (verdict.pass && !current.solved) {
      current.solved = true;
      save();
      store.set(KEYS.solved, store.get(KEYS.solved, 0) + 1);
    }
    if (verdict.pass) markSolved(true, box);
    result.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  function markSolved(fresh, box) {
    if (!box) {
      box = h("div", "st-verdict st-pass");
      box.append(h("strong", "st-verdict-title", "✓ You solved this one."));
      result.replaceChildren(box);
    }
    const solved = store.get(KEYS.solved, 0);
    box.append(h("p", "st-award st-award-ok", `${solved} dynamic task${solved === 1 ? "" : "s"} solved in this browser.`));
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
    code.value = task.starter; current.code = task.starter; save(); numbers();
    reset.dataset.confirm = ""; reset.textContent = "Reset code";
  });
}

// Reopen the last task, if any.
const saved = store.get(KEYS.current, null);
if (saved?.task?.solution) renderTask(saved, { scroll: false });
else {
  const intro = h("div", "dt-empty");
  intro.append(h("p", "", "Choose a topic above and press Generate. You'll get a brand-new task with starter code, hints and a solution you can check against."));
  area.append(intro);
}
