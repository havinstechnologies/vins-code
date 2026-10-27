// Static tasks page: the 40-day list (#) and one task with an editor (#day-N).
// Code runs in the browser with the Python page's Pyodide worker; "Check" tests the program's output.
// A finished day gives 30 points, saved on the student's account (../task-sync.js); each day's code
// and a copy of the progress are also kept in this browser (localStorage) so the page opens instantly.
import { TOPICS, TOTAL_DAYS, taskForDay } from "./tasks-data.js";
import { finishedDays, recordDay, submittedCode, POINTS_PER_TASK } from "../task-sync.js";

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
  check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
};
const KIND = { write: "Write the code", fix: "Fix the error" };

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
      else if (data.type === "needInput") fail("This task doesn't need input() — remove it and try again.\n");
      else if (data.type === "done") finish({ ok: data.ok, ms: data.ms });
      else if (data.type === "fatal") fail(`${data.text}\n`);
    };
    w.addEventListener("message", listen);
    w.postMessage({ type: "run", code, filename: "main.py", files: {}, stdin });
  });
}

// ---------- checking ----------
const lines = (text) => text.replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, ""));
export function checkOutput(check, result) {
  const got = lines(result.out);
  if (!result.ok) return { pass: false, items: [{ ok: false, label: "Program runs without errors" }] };
  if (check.output !== undefined) {
    const want = lines(check.output);
    while (got.length && got.at(-1) === "") got.pop();
    const items = want.map((w, i) => ({ ok: got[i] === w, label: `Line ${i + 1}: ${w}`, got: got[i] }));
    if (got.length > want.length) items.push({ ok: false, label: `No extra lines (got ${got.length - want.length} more)` });
    return { pass: items.every((x) => x.ok), items };
  }
  const items = check.rules.map((rule) => {
    let hits = 0;
    if (rule.line !== undefined) hits = got.filter((l) => l.trim() === rule.line).length;
    else if (rule.regex !== undefined) { const re = new RegExp(rule.regex); hits = got.filter((l) => re.test(l.trim())).length; }
    else if (rule.contains !== undefined) hits = result.out.includes(rule.contains) ? 1 : 0;
    return { ok: hits >= (rule.count || 1), label: rule.label };
  });
  return { pass: items.every((x) => x.ok), items };
}

// ---------- "Submit?" pop-up ----------
let confirmDialog = null;
function confirmSubmit(day) {
  if (!confirmDialog) {
    confirmDialog = h("dialog", "st-confirm");
    confirmDialog.setAttribute("aria-labelledby", "st-confirm-title");
    const card = h("div", "st-confirm-card");
    const title = h("h2", "", "");
    title.id = "st-confirm-title";
    const text = h("p", "", "Your code will be checked now. If it passes, this day is completed and your code is locked: you can't change it afterwards.");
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
  confirmDialog.querySelector("h2").textContent = `Submit Day ${day}?`;
  confirmDialog.returnValue = "no";
  confirmDialog.showModal();
  confirmDialog.querySelector(".secondary-action").focus();
  return new Promise((resolve) => confirmDialog.addEventListener("close", () => resolve(confirmDialog.returnValue === "yes"), { once: true }));
}

// ---------- list view ----------
function renderList() {
  head.hidden = false;
  document.title = "Static tasks — Code Init";
  const done = doneDays();
  const wrap = h("div", "st-list");

  const progress = h("div", "st-progress");
  const pct = Math.round((done.size / TOTAL_DAYS) * 100);
  const label = h("div", "st-progress-label");
  label.append(h("strong", "", `${done.size} / ${TOTAL_DAYS} days done`), h("span", "st-points-total", `⭐ ${done.size * POINTS_PER_TASK} points`));
  progress.append(label, h("span", "st-progress-bar"));
  progress.lastChild.style.setProperty("--pct", `${pct}%`);
  progress.lastChild.setAttribute("role", "progressbar");
  progress.lastChild.setAttribute("aria-valuenow", String(pct));
  progress.lastChild.setAttribute("aria-label", "Days done");
  wrap.append(progress);

  TOPICS.forEach((topic, i) => {
    const block = h("section", "st-topic");
    const title = h("div", "st-topic-head");
    title.append(h("span", "st-topic-num", `Topic ${i + 1}`), h("h2", "", topic.title), h("p", "", topic.about));
    const pair = h("div", "st-pair");
    for (const kind of ["write", "fix"]) {
      const day = i * 2 + (kind === "write" ? 1 : 2);
      const card = h("a", `workspace-card st-day st-day-${kind}`);
      card.href = `#day-${day}`;
      if (done.has(day)) card.dataset.done = "true";
      const top = h("div", "st-day-top");
      top.append(html("span", "st-day-icon", done.has(day) ? ICON.tick : ICON[kind]), h("span", "st-day-num", `Day ${day}`));
      top.append(done.has(day) ? html("span", "st-done", `${ICON.check} Done · +${POINTS_PER_TASK}`) : h("span", "st-worth", `${POINTS_PER_TASK} pts`));
      card.append(top, h("h3", "", KIND[kind]), h("p", "", topic[kind].title), h("span", "workspace-card-link", done.has(day) ? "Open again →" : "Start →"));
      pair.append(card);
    }
    block.append(title, pair);
    wrap.append(block);
  });

  const next = TOPICS.length * 2 + 1;
  if (next <= TOTAL_DAYS) {
    const soon = h("div", "st-soon");
    soon.append(h("strong", "", `Days ${next}–${TOTAL_DAYS}`), h("span", "", "More topics are coming soon."));
    wrap.append(soon);
  }
  app.replaceChildren(wrap);
}

// ---------- task view ----------
function renderTask(day) {
  const info = taskForDay(day);
  if (!info) { location.hash = ""; return; }
  const { kind, topic, task, topicNumber } = info;
  head.hidden = true;
  document.title = `Day ${day} · ${KIND[kind]} — Code Init`;

  const view = h("div", "st-task");
  const back = h("a", "tk-back", "← All days");
  back.href = "#";

  const titleRow = h("div", "st-task-head");
  const badge = html("span", `st-day-icon st-day-${kind}`, ICON[kind]);
  const titles = h("div");
  titles.append(h("span", "eyebrow", `Day ${day} · Topic ${topicNumber} · ${topic.title}`), h("h1", "st-task-title", `${KIND[kind]}: ${task.title}`));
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

  const output = h("pre", "st-output");
  output.setAttribute("aria-label", "Program output");
  output.append(h("span", "st-muted", "Output appears here. Press ▶ Run."));
  const lockNote = h("p", "st-locked-note");
  lockNote.hidden = true;
  lockNote.append(html("span", "st-tick-big st-tick-sm", ICON.tick), "Completed: your submitted code is locked and can't be changed.");
  const result = h("div", "st-result");
  result.setAttribute("aria-live", "polite");
  work.append(lockNote, editor, bar, output, result);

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
  const execute = async () => {
    output.replaceChildren();
    result.replaceChildren();
    setBusy(true, "Starting Python…");
    try {
      const res = await runPython(code.value, { onOutput: show, onStatus: (t) => { status.textContent = t; } });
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

  run.addEventListener("click", () => { if (!busy) execute(); });
  check.addEventListener("click", async () => {
    if (busy || code.readOnly) return;
    if (!(await confirmSubmit(day))) { code.focus(); return; }
    const res = await execute();
    if (!res) return;
    const verdict = checkOutput(task.check, res);
    const box = h("div", `st-verdict ${verdict.pass ? "st-pass" : "st-fail"}`);
    const title = h("strong", "st-verdict-title");
    if (verdict.pass) title.append(html("span", "st-tick-big", ICON.tick), `Day ${day} complete!`);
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
      const next = taskForDay(day + 1);
      const go = h("a", "primary-action", next ? `Next: Day ${day + 1} →` : "Back to all days →");
      go.href = next ? `#day-${day + 1}` : "#";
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
  const m = location.hash.match(/^#day-(\d+)$/);
  if (m) renderTask(Number(m[1])); else renderList();
}
window.addEventListener("hashchange", route);
route();
// Progress saved on the account (e.g. from another device) shows up once it has loaded.
finishedDays().then((days) => {
  const before = doneDays();
  const added = [...days].filter((d) => !before.has(d));
  if (!added.length) return;
  markDone(...added);
  const open = Number(location.hash.match(/^#day-(\d+)$/)?.[1]);
  if (!open || added.includes(open)) route();   // the list, or the open day if it turned out to be finished
}).catch((error) => console.warn("[tasks] progress", error));
