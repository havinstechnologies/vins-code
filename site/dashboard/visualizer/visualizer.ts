// Code Init Code Visualizer: the learner writes Python, viz-worker.js runs it and records every step, and this page
// plays the steps back: the line about to run, each function call's variables, return values and the output so far.
// The learner's own code is saved to their account (users/{uid}/drafts/visualizer).
import { getDraft, saveDraft } from "../../shared/account-store.js";

const $ = (id) => document.getElementById(id);
const text = $("vz-text"), hl = $("vz-hl"), gutter = $("vz-gutter"), band = $("vz-band");
const startBtn = $("vz-start"), startLabel = $("vz-start-label"), player = $("vz-player"), editBtn = $("vz-edit");
const scrub = $("vz-scrub"), count = $("vz-count"), playBtn = $("vz-play"), speedBtn = $("vz-speed");
const framesBox = $("vz-frames"), explain = $("vz-explain");
const canvas = $("vz-canvas"), mainCol = $("vz-main-col"), fnCol = $("vz-fn-col"), arrowsSvg = $("vz-arrows");
const env = $("vz-env"), envText = $("vz-env-text"), saveNote = $("vz-save");

// Shown until the learner writes their own code (which is then saved to their account).
const STARTER = `# Watch each call wait for the one below it
def factorial(x):
    if x == 1:
        return 1
    else:
        return x * factorial(x - 1)

num = 4
print("The factorial of", num, "is", factorial(num))
`;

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
  return new Promise<any>((resolve) => {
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

// The learner's code is saved to their account; the starter program shows until they have some.
text.addEventListener("input", () => {
  renderCode();
  if (text.readOnly) return;
  saveNote.textContent = "Saving…";
  saveDraft("visualizer", text.value === STARTER ? "" : text.value);
  clearTimeout(saveNote._t);
  saveNote._t = setTimeout(() => { saveNote.textContent = "Saved to your account"; }, 1200);
});
text.value = STARTER;
renderCode();
getDraft("visualizer").then((code) => {
  if (code && !visualizing && text.value === STARTER) { text.value = code; renderCode(); }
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
    clearFrames();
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
  buildCalls();
  clearFrames();
  go(0);
}
function clearFrames() {
  for (const f of live.values()) f.box.remove();
  live.clear();
  drawnKeys = new Set();
  shownStep = null;
  shownCalls = [];
  drawArrows();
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
  clearFrames();
  explain.innerHTML = "Edit your code, then press <strong>Start Visualizer</strong> again.";
}

function go(i, animate = true) {
  at = Math.max(0, Math.min(steps.length - 1, i));
  const step = steps[at], prev = steps[at - 1];
  count.textContent = `Step ${at + 1} of ${steps.length}`;
  scrub.value = String(at + 1);
  scrub.style.setProperty("--fill", `${steps.length > 1 ? (at / (steps.length - 1)) * 100 : 100}%`);
  $("vz-prev").disabled = at === 0;
  $("vz-next").disabled = at === steps.length - 1;
  if (at === steps.length - 1) pause();
  showLine(step.line, step.event === "error");
  renderFrames(step, prev, animate);
  explain.innerHTML = describe(step);
}

function describe(step) {
  const line = text.value.split("\n")[step.line - 1]?.trim() || "";
  const code = line ? ` <code>${esc(line.length > 60 ? `${line.slice(0, 59)}…` : line)}</code>` : "";
  switch (step.event) {
    case "call": return `<strong>Calling</strong> <code>${esc(step.frames.at(-1).name)}</code> — a new box opens for its variables.`;
    case "return": return `<code>${esc(step.fn)}</code> <strong>returns</strong> <code>${esc(valueText(step.ret))}</code> to where it was called.`;
    case "error": return `<span class="vz-err">${esc(step.error.type)} on line ${step.line}:</span> ${esc(step.error.msg)}${outputBlock(step.out)}`;
    case "end": return (result.limited
      ? `<strong>Stopped after ${result.max} steps</strong> — the visualizer shows the first ${result.max}. Is there a loop that never ends?`
      : "<strong>Program finished.</strong>") + outputBlock(step.out, true);
    default: return `<strong>Line ${step.line}</strong> runs next:${code}`;
  }
}

// The program's output, shown once it has finished (or stopped with an error).
function outputBlock(out, finished?) {
  if (!out) return finished ? ' <span class="vz-muted">It printed nothing.</span>' : "";
  return `<span class="vz-out-label">Output</span><pre class="vz-final-out">${esc(out.replace(/\n$/, ""))}</pre>`;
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
const el = (tag, className, textContent?) => Object.assign(document.createElement(tag), className ? { className } : {}, textContent != null ? { textContent } : {});
function valueNode(v) {
  const node = el("div", `vz-val vz-val-${v.t}`);
  if (v.items) {
    node.classList.add("vz-seq");
    node.append(el("span", "vz-type", v.t));
    const row = el("div", "vz-cells");
    if (!v.items.length) row.append(el("span", "vz-empty", "empty"));
    v.items.forEach((item, i) => {
      const cell = el("div", "vz-cell");
      if (v.t === "list" || v.t === "tuple") cell.append(el("span", "vz-idx", i));
      cell.append(valueNode(item));
      row.append(cell);
    });
    if (v.more) row.append(el("span", "vz-more", `+${v.more} more`));
    node.append(row);
  } else if (v.pairs) {
    node.classList.add("vz-map");
    node.append(el("span", "vz-type", v.obj ? `${v.t} object` : "dict"));
    const rows = el("div", "vz-pairs");
    if (!v.pairs.length) rows.append(el("span", "vz-empty", "empty"));
    for (const [k, x] of v.pairs) {
      const r = el("div", "vz-pair");
      r.append(el("span", "vz-key", k), valueNode(x));
      rows.append(r);
    }
    node.append(rows);
  } else {
    node.textContent = v.v;
  }
  return node;
}
const replay = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };

// One box per running frame, kept between steps (by frame id) so only what changed moves.
const live = new Map();   // id -> { box, title, vars, rows: Map(name -> { row, json }) }
function makeFrame(frame) {
  const box = el("div", `vz-frame${frame.fn ? " vz-fn" : ""}`);
  const head = el("div", "vz-frame-head");
  if (frame.fn) head.append(el("span", "vz-frame-kind", "function"));
  const title = el("strong", "", frame.name);
  head.append(title);
  const badge = el("span", "vz-badge");
  badge.hidden = true;
  box.append(head, badge);
  if (!frame.fn) box.append(el("span", "vz-tab", "Variables"));
  const vars = el("div", "vz-vars");
  box.append(vars);
  return { box, title, badge, vars, rows: new Map() };
}
function updateVars(f, frame, animate) {
  const seen = new Set();
  for (const [name, value] of frame.vars) {
    seen.add(name);
    const json = JSON.stringify(value);
    let r = f.rows.get(name);
    if (!r) {
      const row = el("div", "vz-var");
      row.append(el("span", "vz-name", name), valueNode(value));
      f.vars.append(row);
      r = { row, json };
      f.rows.set(name, r);
      if (animate) replay(row, "vz-new");
    } else if (r.json !== json) {
      const fresh = valueNode(value);
      r.row.lastChild.replaceWith(fresh);
      r.json = json;
      if (animate) { replay(r.row, "vz-changed"); replay(fresh, "vz-pop"); }
    }
  }
  for (const [name, r] of f.rows) if (!seen.has(name)) { r.row.remove(); f.rows.delete(name); }
  f.vars.classList.toggle("vz-vars-empty", !f.rows.size);
  f.vars.dataset.empty = frame.fn ? "No variables yet" : "Variables appear here as lines run";
}

// Every call the program made, so finished calls stay on screen (dimmed, with what they returned):
// id -> { id, parent, start, end, ret, last } where start/end are step indexes and last is the frame's final snapshot.
let calls = new Map();
function buildCalls() {
  calls = new Map();
  steps.forEach((step, k) => {
    step.frames.forEach((fr, i) => {
      let c = calls.get(fr.id);
      if (!c) { c = { id: fr.id, parent: i ? step.frames[i - 1].id : null, start: k, end: null, ret: null, last: fr }; calls.set(fr.id, c); }
      c.last = fr;
    });
    if (step.event === "return") { const c = calls.get(step.frames.at(-1).id); c.end = k; c.ret = step.ret; }
  });
}
const MAX_BOXES = 60;   // long programs keep only the newest finished calls on screen
function visibleCalls(k) {
  const list = [...calls.values()].filter((c) => c.start <= k);
  if (list.length <= MAX_BOXES) return list;
  const running = new Set(steps[k].frames.map((fr) => fr.id));
  const extra = list.length - MAX_BOXES;
  let dropped = 0;
  return list.filter((c) => running.has(c.id) || c.id === 0 || dropped++ >= extra);
}

let shownStep = null, shownCalls = [];
function renderFrames(step, prev, animate) {
  const visible = visibleCalls(at);
  const stack = new Map<any, number>(step.frames.map((fr, i) => [fr.id, i]));
  const ids = new Set(visible.map((c) => String(c.id)));
  for (const [id, f] of live) {
    if (ids.has(id)) continue;
    live.delete(id);
    if (animate) { f.box.classList.add("vz-leaving"); setTimeout(() => { f.box.remove(); drawArrows(); }, 280); }
    else f.box.remove();
  }
  for (const c of visible) {
    const i = stack.get(c.id);
    const running = i !== undefined;
    const frame = running ? step.frames[i] : c.last;
    let f = live.get(String(c.id));
    const fresh = !f;
    if (fresh) {
      f = makeFrame(frame);
      live.set(String(c.id), f);
      (frame.fn ? fnCol : mainCol).append(f.box);
      if (animate) replay(f.box, "vz-enter");
    }
    f.title.textContent = frame.name;
    updateVars(f, frame, animate && !fresh && running);
    const last = running && i === step.frames.length - 1;
    const done = !running && c.end !== null && c.end < at;
    f.box.classList.toggle("vz-active", last && step.event !== "return" && step.event !== "end");
    f.box.classList.toggle("vz-calling", last && step.event === "call");
    f.box.classList.toggle("vz-returning", last && step.event === "return");
    f.box.classList.toggle("vz-failed", last && step.event === "error");
    if (f.box.classList.contains("vz-done") !== done && done && animate) replay(f.box, "vz-finish");
    f.box.classList.toggle("vz-done", done);
    f.badge.hidden = !done;
    if (done) f.badge.textContent = `returned ${valueText(c.ret)}`;
  }
  // Keep boxes in call order (a call made after a jump back is appended at the end).
  for (const c of visible) { const box = live.get(String(c.id))?.box; if (box && box.parentNode === fnCol) fnCol.append(box); }
  shownStep = step;
  shownCalls = visible;
  drawArrows(animate);
  const active = live.get(String(step.frames.at(-1).id))?.box;
  active?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: animate ? "smooth" : "auto" });
}

// Arrows from each call to the calls it made; the newest one is labelled with the call or the return value.
let drawnKeys = new Set();
const SVGNS = "http://www.w3.org/2000/svg";
function drawArrows(animate = false) {
  const step = shownStep;
  arrowsSvg.querySelectorAll("path.vz-arrow").forEach((p) => p.remove());
  canvas.querySelectorAll(".vz-arrow-label").forEach((l) => l.remove());
  if (!step) return;
  arrowsSvg.setAttribute("width", String(canvas.scrollWidth));
  arrowsSvg.setAttribute("height", String(canvas.scrollHeight));
  const keys = new Set();
  const stackIds = step.frames.map((fr) => fr.id);
  const newest = stackIds.at(-1);
  const fnBoxes = [...fnCol.children].filter((b) => !b.classList.contains("vz-leaving"));
  const rightEdge = Math.max(0, ...fnBoxes.map((b) => b.offsetLeft + b.offsetWidth));
  for (const c of shownCalls) {
    if (c.parent === null) continue;
    const from = live.get(String(c.parent))?.box, to = live.get(String(c.id))?.box;
    if (!from || !to) continue;
    const key = `${c.parent}>${c.id}`;
    keys.add(key);
    const isNewest = c.id === newest && (step.event === "call" || step.event === "return" || step.event === "line" || step.event === "error");
    const kind = isNewest ? (step.event === "return" ? "ret" : "live") : stackIds.includes(c.id) ? "dim" : "done";
    const a = { x: from.offsetLeft, y: from.offsetTop, w: from.offsetWidth, h: from.offsetHeight };
    const b = { x: to.offsetLeft, y: to.offsetTop, w: to.offsetWidth, h: to.offsetHeight };
    const rev = kind === "ret";
    let d, mid;
    if (b.x > a.x + a.w) {
      // Main block -> a call on the right: a curve from the box's side into the call's header.
      const sx = a.x + a.w + (rev ? 4 : 0), sy = a.y + Math.min(a.h - 18, 62), ex = b.x - (rev ? 0 : 4), ey = b.y + 20;
      d = rev ? `M${ex} ${ey} C${ex - 46} ${ey}, ${sx + 46} ${sy}, ${sx} ${sy}` : `M${sx} ${sy} C${sx + 46} ${sy}, ${ex - 46} ${ey}, ${ex} ${ey}`;
      mid = { x: (sx + ex) / 2, y: Math.min(sy, ey) - 14, side: "above" };
    } else if (to.previousElementSibling === from || (!from.classList.contains("vz-fn") && fnBoxes[0] === to)) {
      // Caller right above callee: a straight line down (or back up for a return), labelled on its left.
      const x = b.x + 26;
      d = rev ? `M${x} ${b.y} L${x} ${a.y + a.h + 4}` : `M${x} ${a.y + a.h} L${x} ${b.y - 4}`;
      mid = { x: x - 12, y: (a.y + a.h + b.y) / 2, side: "left" };
    } else {
      // Caller further up (its earlier calls are in between): a bracket around the right side of the column.
      const sy = a.y + 22, ey = b.y + 22, bx = rightEdge + 34 + Math.min(40, (ey - sy) / 12);
      const sx = a.x + a.w, ex = b.x + b.w + 4;
      d = rev ? `M${ex - 4} ${ey} C${bx} ${ey}, ${bx} ${sy}, ${sx + 4} ${sy}` : `M${sx} ${sy} C${bx} ${sy}, ${bx} ${ey}, ${ex} ${ey}`;
      mid = { x: bx - 6, y: (sy + ey) / 2, side: "right" };
    }
    const path = document.createElementNS(SVGNS, "path");
    path.setAttribute("d", d);
    path.setAttribute("class", `vz-arrow vz-arrow-${kind}`);
    path.setAttribute("marker-end", `url(#${kind === "ret" ? "vz-head-ret" : kind === "live" ? "vz-head" : "vz-head-dim"})`);
    arrowsSvg.append(path);
    if (animate && !drawnKeys.has(key)) {
      const len = path.getTotalLength();
      path.animate([{ strokeDasharray: `${len}`, strokeDashoffset: `${len}` }, { strokeDasharray: `${len}`, strokeDashoffset: "0" }], { duration: 480, easing: "cubic-bezier(.4,0,.2,1)" });
    }
    if (isNewest && (step.event === "call" || step.event === "return")) {
      const label = el("div", `vz-arrow-label vz-label-${mid.side}${rev ? " vz-label-ret" : ""}`);
      if (rev) label.append("Returns ", el("b", "", valueText(step.ret)));
      else {
        const name = step.frames.at(-1).name, args = name.slice(name.indexOf("(") + 1, -1);
        label.append(args ? "Calls function with arguments " : "Calls function", ...(args ? [el("b", "", args)] : []));
      }
      label.style.left = `${mid.x}px`;
      label.style.top = `${mid.y}px`;
      canvas.append(label);
      // No room on the left (narrow screens): put it on the right of the line instead.
      if (mid.side === "left" && label.offsetLeft - label.offsetWidth < 0) {
        label.classList.replace("vz-label-left", "vz-label-right");
        label.style.left = `${mid.x + 24}px`;
      }
    }
  }
  drawnKeys = keys;
}
new ResizeObserver(() => drawArrows()).observe(canvas);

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
scrub.addEventListener("input", () => { pause(); const to = Number(scrub.value) - 1; go(to, Math.abs(to - at) === 1); });
document.addEventListener("keydown", (e) => {
  if (!visualizing || e.target.closest?.("input:not([type=range]), select, details textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "ArrowRight") { e.preventDefault(); pause(); go(at + 1); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); pause(); go(at - 1); }
  else if (e.key === " " && e.target === document.body || e.key === " " && e.target === text) { e.preventDefault(); playing ? pause() : play(); }
});
new ResizeObserver(placeBand).observe(text);
