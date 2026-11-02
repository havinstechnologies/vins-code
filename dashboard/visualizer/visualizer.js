// Code Init Code Visualizer: the learner writes Python, viz-worker.js runs it and records every step, and this page
// plays the steps back: the line about to run, each function call's variables, return values and the output so far.
// The learner's own code is saved to their account (users/{uid}/drafts/visualizer).
import { getDraft, saveDraft } from "../../shared/account-store.js";

const $ = (id) => document.getElementById(id);
const text = $("vz-text"), hl = $("vz-hl"), gutter = $("vz-gutter"), band = $("vz-band");
const startBtn = $("vz-start"), startLabel = $("vz-start-label"), player = $("vz-player"), editBtn = $("vz-edit");
const scrub = $("vz-scrub"), count = $("vz-count"), playBtn = $("vz-play"), speedBtn = $("vz-speed");
const framesBox = $("vz-frames"), outBox = $("vz-out"), explain = $("vz-explain"), example = $("vz-example");
const env = $("vz-env"), envText = $("vz-env-text"), saveNote = $("vz-save");

const EXAMPLES = {
  Recursion: `# Watch each call wait for the one below it
def factorial(x):
    if x == 1:
        return 1
    else:
        return x * factorial(x - 1)

num = 4
print("The factorial of", num, "is", factorial(num))
`,
  Loops: `# Add up the even numbers
numbers = [3, 8, 5, 12, 7, 6]
total = 0
for n in numbers:
    if n % 2 == 0:
        total = total + n
print("Sum of even numbers:", total)
`,
  Lists: `fruits = ["apple", "banana"]
fruits.append("cherry")
fruits.insert(0, "mango")
fruits.remove("banana")
fruits.reverse()
print(fruits, len(fruits))
`,
  Dictionaries: `marks = {"Asha": 82, "Ravi": 67}
marks["Meera"] = 91
best = ""
for name, score in marks.items():
    if best == "" or score > marks[best]:
        best = name
print("Top scorer:", best)
`,
  "Bubble sort": `def bubble_sort(items):
    n = len(items)
    for i in range(n):
        for j in range(n - i - 1):
            if items[j] > items[j + 1]:
                items[j], items[j + 1] = items[j + 1], items[j]
    return items

print(bubble_sort([5, 1, 4, 2]))
`,
  Fibonacci: `def fib(n):
    a, b = 0, 1
    sequence = []
    while len(sequence) < n:
        sequence.append(a)
        a, b = b, a + b
    return sequence

print(fib(7))
`,
  Classes: `class BankAccount:
    def __init__(self, owner, balance):
        self.owner = owner
        self.balance = balance

    def deposit(self, amount):
        self.balance += amount
        return self.balance

account = BankAccount("Asha", 100)
account.deposit(50)
print(account.owner, "has", account.balance)
`,
};
for (const name of Object.keys(EXAMPLES)) example.append(new Option(`Example: ${name}`, name));

// ---------- worker ----------
let worker = null, ready = false, traceId = 0, pending = null;
function startWorker() {
  ready = false;
  worker = new Worker("./viz-worker.js", { type: "module" });
  worker.onmessage = ({ data }) => {
    if (data.type === "status") {
      env.dataset.state = data.state;
      envText.textContent = data.text;
      ready = data.state === "ready";
      startBtn.disabled = !ready || !!pending;
    } else if (data.type === "trace" && pending?.id === data.id) {
      clearTimeout(pending.timer);
      const done = pending.resolve;
      pending = null;
      done(data);
    }
  };
}
startWorker();

function trace(code, stdin) {
  return new Promise((resolve) => {
    const id = ++traceId;
    // A program stuck inside one long call (no new lines to trace) is stopped and Python restarted.
    const timer = setTimeout(() => {
      worker.terminate();
      pending = null;
      startWorker();
      resolve({ steps: [], error: { type: "TimeoutError", msg: "Your program took too long (over 20 seconds) without finishing a step.", line: null } });
    }, 20000);
    pending = { id, resolve, timer };
    worker.postMessage({ type: "trace", id, code, stdin });
  });
}

// ---------- editor ----------
const KEYWORDS = new Set("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(" "));
const BUILTINS = new Set("print len range input int str float list dict set tuple bool sum min max abs sorted enumerate zip map filter type isinstance round open reversed any all super".split(" "));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const TOKEN = /(#[^\n]*)|("""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|[rbfu]{0,2}"(?:\\.|[^"\\\n])*"?|[rbfu]{0,2}'(?:\\.|[^'\\\n])*'?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/g;
function highlight(code) {
  let html = "", last = 0, prev = "";
  for (const m of code.matchAll(TOKEN)) {
    html += esc(code.slice(last, m.index));
    const [tok, comment, str, num, word] = m;
    if (comment) html += `<span class="vz-t-com">${esc(tok)}</span>`;
    else if (str) html += `<span class="vz-t-str">${esc(tok)}</span>`;
    else if (num) html += `<span class="vz-t-num">${tok}</span>`;
    else if (KEYWORDS.has(word)) html += `<span class="vz-t-kw">${tok}</span>`;
    else if (prev === "def" || prev === "class") html += `<span class="vz-t-fn">${tok}</span>`;
    else if (BUILTINS.has(word)) html += `<span class="vz-t-bi">${tok}</span>`;
    else html += tok;
    if (word) prev = word;
    last = m.index + tok.length;
  }
  return html + esc(code.slice(last)) + "\n";
}
function renderCode() {
  hl.innerHTML = highlight(text.value);
  const lines = text.value.split("\n").length;
  gutter.textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
  syncScroll();
}
function syncScroll() {
  hl.style.transform = `translate(${-text.scrollLeft}px, ${-text.scrollTop}px)`;
  gutter.scrollTop = text.scrollTop;
  placeBand();
}
text.addEventListener("scroll", syncScroll);
text.addEventListener("keydown", (e) => {
  if (e.key === "Tab" && !text.readOnly) {
    e.preventDefault();
    const { selectionStart: a, selectionEnd: b } = text;
    text.setRangeText("    ", a, b, "end");
    text.dispatchEvent(new Event("input"));
  }
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); start(); }
});

// The learner's own code ("My code") is saved to their account; examples are not.
let mine = "";
text.addEventListener("input", () => {
  renderCode();
  if (text.readOnly) return;
  if (example.value !== "mine") example.value = "mine";
  mine = text.value;
  saveNote.textContent = "Saving…";
  saveDraft("visualizer", mine);
  clearTimeout(saveNote._t);
  saveNote._t = setTimeout(() => { saveNote.textContent = "Saved to your account"; }, 1200);
});
example.addEventListener("change", () => {
  if (visualizing) stopVisualizing();
  text.value = example.value === "mine" ? mine : EXAMPLES[example.value];
  renderCode();
});
// Opens on the Recursion example, or on the learner's saved code once it arrives (unless they already moved on).
text.value = EXAMPLES.Recursion;
example.value = "Recursion";
renderCode();
getDraft("visualizer").then((code) => {
  if (!code) return;
  mine = code;
  if (!visualizing && example.value === "Recursion" && text.value === EXAMPLES.Recursion) {
    example.value = "mine";
    text.value = code;
    renderCode();
  }
}).catch(() => {});

// ---------- playback ----------
let steps = [], at = 0, visualizing = false, playing = 0, result = null;
const SPEEDS = [[0.5, 1300], [1, 750], [2, 380], [4, 160]];
let speed = 1;

async function start() {
  if (!ready || pending) return;
  const code = text.value;
  if (!code.trim()) { explain.textContent = "Write some Python first."; return; }
  startBtn.disabled = true;
  startLabel.textContent = "Running your code…";
  explain.textContent = "Running your code and recording every step…";
  result = await trace(code, $("vz-stdin").value);
  startLabel.textContent = "Start Visualizer";
  startBtn.disabled = !ready;
  steps = result.steps || [];
  if (!steps.length) {
    // Nothing ran (syntax error, timeout): show the error without entering step mode.
    const e = result.error;
    framesBox.replaceChildren();
    outBox.textContent = "";
    explain.innerHTML = e ? `<span class="vz-err">${esc(e.type)}${e.line ? ` on line ${e.line}` : ""}:</span> ${esc(e.msg)}` : "There was nothing to run.";
    if (e?.line) showLine(e.line, true);
    return;
  }
  visualizing = true;
  text.readOnly = true;
  document.body.classList.add("vz-running");
  startBtn.hidden = true;
  player.hidden = false;
  editBtn.hidden = false;
  scrub.max = String(steps.length);
  go(0);
}
function stopVisualizing() {
  pause();
  visualizing = false;
  text.readOnly = false;
  document.body.classList.remove("vz-running");
  startBtn.hidden = false;
  player.hidden = true;
  editBtn.hidden = true;
  band.hidden = true;
  framesBox.replaceChildren();
  outBox.textContent = "";
  explain.innerHTML = "Edit your code, then press <strong>Start Visualizer</strong> again.";
}

function go(i) {
  at = Math.max(0, Math.min(steps.length - 1, i));
  const step = steps[at], prev = steps[at - 1];
  count.textContent = `Step ${at + 1} of ${steps.length}`;
  scrub.value = String(at + 1);
  scrub.style.setProperty("--fill", `${steps.length > 1 ? (at / (steps.length - 1)) * 100 : 100}%`);
  $("vz-prev").disabled = at === 0;
  $("vz-next").disabled = at === steps.length - 1;
  if (at === steps.length - 1) pause();
  showLine(step.line, step.event === "error");
  renderFrames(step, prev);
  outBox.textContent = step.out;
  if (step.event === "error") outBox.insertAdjacentHTML("beforeend", `<span class="vz-err">${esc(step.error.type)}: ${esc(step.error.msg)}</span>`);
  outBox.scrollTop = outBox.scrollHeight;
  explain.innerHTML = describe(step);
}

function describe(step) {
  const line = text.value.split("\n")[step.line - 1]?.trim() || "";
  const code = line ? ` <code>${esc(line.length > 60 ? `${line.slice(0, 59)}…` : line)}</code>` : "";
  switch (step.event) {
    case "call": return `<strong>Calling</strong> <code>${esc(step.frames.at(-1).name)}</code> — a new box opens for its variables.`;
    case "return": return `<code>${esc(step.fn)}</code> <strong>returns</strong> <code>${esc(valueText(step.ret))}</code> to where it was called.`;
    case "error": return `<span class="vz-err">${esc(step.error.type)} on line ${step.line}:</span> ${esc(step.error.msg)}`;
    case "end": return result.limited
      ? `<strong>Stopped after ${result.max} steps</strong> — the visualizer shows the first ${result.max}. Is there a loop that never ends?`
      : "<strong>Program finished.</strong> These are the final values.";
    default: return `<strong>Line ${step.line}</strong> runs next:${code}`;
  }
}

function showLine(line, isError) {
  band.hidden = false;
  band.dataset.line = String(line);
  band.classList.toggle("vz-band-err", !!isError);
  placeBand();
  // Keep the line in view.
  const lh = lineHeight(), top = 12 + (line - 1) * lh;
  if (top < text.scrollTop + lh || top > text.scrollTop + text.clientHeight - lh * 2) text.scrollTop = Math.max(0, top - text.clientHeight / 3);
}
function lineHeight() { return parseFloat(getComputedStyle(text).lineHeight) || 20.8; }
function placeBand() {
  if (band.hidden) return;
  band.style.transform = `translateY(${12 + (Number(band.dataset.line) - 1) * lineHeight() - text.scrollTop}px)`;
}

// ---------- frames ----------
const valueText = (v) => {
  if (!v) return "";
  if (v.items) return `${v.t === "tuple" ? "(" : v.t === "list" ? "[" : "{"}${v.items.map(valueText).join(", ")}${v.more ? ", …" : ""}${v.t === "tuple" ? ")" : v.t === "list" ? "]" : "}"}`;
  if (v.pairs) return v.obj ? `${v.t} object` : `{${v.pairs.map(([k, x]) => `${k}: ${valueText(x)}`).join(", ")}}`;
  return v.v;
};
function valueNode(v) {
  const el = document.createElement("div");
  el.className = `vz-val vz-val-${v.t}`;
  if (v.items) {
    el.classList.add("vz-seq");
    const tag = document.createElement("span");
    tag.className = "vz-type";
    tag.textContent = v.t;
    el.append(tag);
    const row = document.createElement("div");
    row.className = "vz-cells";
    if (!v.items.length) row.append(Object.assign(document.createElement("span"), { className: "vz-empty", textContent: "empty" }));
    v.items.forEach((item, i) => {
      const cell = document.createElement("div");
      cell.className = "vz-cell";
      if (v.t === "list" || v.t === "tuple") cell.append(Object.assign(document.createElement("span"), { className: "vz-idx", textContent: i }));
      cell.append(valueNode(item));
      row.append(cell);
    });
    if (v.more) row.append(Object.assign(document.createElement("span"), { className: "vz-more", textContent: `+${v.more} more` }));
    el.append(row);
  } else if (v.pairs) {
    el.classList.add("vz-map");
    el.append(Object.assign(document.createElement("span"), { className: "vz-type", textContent: v.obj ? `${v.t} object` : "dict" }));
    const rows = document.createElement("div");
    rows.className = "vz-pairs";
    if (!v.pairs.length) rows.append(Object.assign(document.createElement("span"), { className: "vz-empty", textContent: "empty" }));
    for (const [k, x] of v.pairs) {
      const r = document.createElement("div");
      r.className = "vz-pair";
      r.append(Object.assign(document.createElement("span"), { className: "vz-key", textContent: k }), valueNode(x));
      rows.append(r);
    }
    el.append(rows);
  } else {
    el.textContent = v.v;
  }
  return el;
}
function renderFrames(step, prev) {
  const nodes = step.frames.map((frame, i) => {
    const before = prev?.frames[i]?.name === frame.name ? new Map(prev.frames[i].vars.map(([k, v]) => [k, JSON.stringify(v)])) : null;
    const box = document.createElement("div");
    box.className = `vz-frame${frame.fn ? " vz-fn" : ""}${i === step.frames.length - 1 ? " vz-active" : ""}`;
    const head = document.createElement("div");
    head.className = "vz-frame-head";
    if (frame.fn) head.append(Object.assign(document.createElement("span"), { className: "vz-frame-kind", textContent: "function" }));
    head.append(Object.assign(document.createElement("strong"), { textContent: frame.name }));
    box.append(head);
    if (step.event === "return" && i === step.frames.length - 1) {
      box.append(Object.assign(document.createElement("div"), { className: "vz-return", textContent: `returns ${valueText(step.ret)}` }));
    }
    const table = document.createElement("div");
    table.className = "vz-vars";
    if (!frame.vars.length) table.append(Object.assign(document.createElement("p"), { className: "vz-novars", textContent: frame.fn ? "No variables yet" : "No variables yet — they appear here as lines run" }));
    for (const [name, value] of frame.vars) {
      const row = document.createElement("div");
      row.className = "vz-var";
      if (before && before.get(name) !== JSON.stringify(value)) row.classList.add("vz-changed");
      if (!before && i > 0 && step.event === "call") row.classList.add("vz-changed");
      row.append(Object.assign(document.createElement("span"), { className: "vz-name", textContent: name }), valueNode(value));
      table.append(row);
    }
    box.append(table);
    return box;
  });
  framesBox.replaceChildren(...nodes);
  framesBox.querySelector(".vz-active")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

// ---------- controls ----------
function play() {
  if (at >= steps.length - 1) go(0);
  document.body.classList.add("vz-playing");
  playBtn.setAttribute("aria-label", "Pause");
  clearInterval(playing);
  playing = setInterval(() => go(at + 1), SPEEDS[speed][1]);
}
function pause() {
  clearInterval(playing);
  playing = 0;
  document.body.classList.remove("vz-playing");
  playBtn.setAttribute("aria-label", "Play");
}
startBtn.addEventListener("click", start);
editBtn.addEventListener("click", () => { stopVisualizing(); text.focus(); });
$("vz-prev").addEventListener("click", () => { pause(); go(at - 1); });
$("vz-next").addEventListener("click", () => { pause(); go(at + 1); });
playBtn.addEventListener("click", () => (playing ? pause() : play()));
speedBtn.addEventListener("click", () => {
  speed = (speed + 1) % SPEEDS.length;
  speedBtn.textContent = `${SPEEDS[speed][0]}x`;
  if (playing) play();
});
scrub.addEventListener("input", () => { pause(); go(Number(scrub.value) - 1); });
document.addEventListener("keydown", (e) => {
  if (!visualizing || e.target.closest?.("input:not([type=range]), select, details textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "ArrowRight") { e.preventDefault(); pause(); go(at + 1); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); pause(); go(at - 1); }
  else if (e.key === " " && e.target === document.body || e.key === " " && e.target === text) { e.preventDefault(); playing ? pause() : play(); }
});
new ResizeObserver(placeBand).observe(text);
