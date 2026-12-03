// AI Interview: a mock interview with an AI interviewer (vins-code-jobfinder Worker, POST /interview).
//   setup -> a cartoon interviewer reads each question out loud -> the learner answers by voice only
//   (speech-to-text, live transcript, no typing) -> score, strengths, what to improve and a model answer
//   -> next question ... -> final report.
// Reports are saved on the Worker for the learner's account and listed under "Past interviews".
// An interview in progress is saved on the account (users/{uid}/prefs/interview), so a refresh or another device
// picks it up where it stopped. Nothing is kept in the browser.
// AI text is always shown as plain text (`backticks` become <code>), never parsed as HTML.
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { firebaseApp, h, timeAgo } from "../notes/notes-shared.js";
import { createToon, micLevel, confetti } from "./toon.js";
import { prefs, setPrefs } from "../../shared/account-store.js";

const API = "https://vins-code-jobfinder.havinstechnologies.workers.dev/interview";
const ROLES = ["Python Developer", "GenAI Engineer", "Data Analyst", "Cloud / DevOps Engineer", "Full-stack Developer", "Forward Deployed Engineer"];
const LEVEL_LABEL = { fresher: "Fresher", junior: "1–2 yrs", mid: "3–5 yrs" };
const TYPE_LABEL = { technical: "Technical", behavioural: "HR", mixed: "Mixed" };
const $ = (id) => document.getElementById(id);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const auth = getAuth(firebaseApp());
const signedIn = new Promise<any>((resolve) => onAuthStateChanged(auth, (u) => { if (u) resolve(u); }));
signedIn.then((u) => u.getIdToken()).catch(() => {});   // warm the login token so the first request doesn't wait for it

// The first question is asked for in the background as soon as the setup is complete, so "Start interview"
// opens at once. Keyed by the setup: changing any choice asks again; an unused answer is simply dropped.
let early = null;   // { key, promise }
let earlyTimer = 0;
const setupKey = (setup) => JSON.stringify([setup.role, setup.level, setup.type, setup.count, setup.focus]);
function askFirstEarly(setup, delay = 0) {
  clearTimeout(earlyTimer);
  if (!setup) return;
  const key = setupKey(setup);
  if (early?.key === key) return;
  earlyTimer = setTimeout(() => {
    const promise = api({ action: "turn", setup, history: [] });
    promise.catch(() => {});   // reported (and retried) when the learner presses Start
    early = { key, promise };
  }, delay);
}
async function firstQuestion(setup) {
  clearTimeout(earlyTimer);
  const key = setupKey(setup);
  if (early?.key === key) {
    try { return await early.promise; } catch { /* ask again below */ } finally { early = null; }
  }
  return api({ action: "turn", setup, history: [] });
}

// The AI service fails now and then, so a failed answer (or a dropped connection) is asked once more before the
// learner sees an error. onRetry lets the page say it is still working.
async function api(body, onRetry?) {
  const user = await signedIn;
  for (let attempt = 0; ; attempt++) {
    let res, data;
    try {
      res = await fetch(API, {
        method: "POST",
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      data = await res.json().catch(() => ({}));
    } catch (error) {
      if (attempt === 0) { onRetry?.(); continue; }
      throw new Error("Couldn't reach the AI interviewer. Check your connection and try again.");
    }
    if (res.ok) return data;
    if (attempt === 0 && res.status >= 500) { onRetry?.(); continue; }
    throw new Error(data.error || "The AI interviewer couldn't answer right now. Try again.");
  }
}

function rich(tag, cls, text) {
  const el = h(tag, cls);
  String(text ?? "").split(/(`[^`\n]+`)/).forEach((part) => {
    if (/^`[^`]+`$/.test(part)) el.append(h("code", "", part.slice(1, -1)));
    else if (part) el.append(part);
  });
  return el;
}
const list = (cls, items) => { const ul = h("ul", cls); items.forEach((t) => ul.append(rich("li", "", t))); return ul; };
const store = {
  async get() { return (await prefs("interview", { "vinscode:interview": "current" })).current || null; },
  set(v) { setPrefs("interview", { current: v ? JSON.parse(JSON.stringify(v)) : null }); },
};

// ---------- state ----------
let state = null;   // { setup, turns: [{ q, topic, a, feedback }], current: { q, topic } | null, startedAt }
// Switches phase (setup / room / report) with a crossfade where the browser supports view transitions.
const show = (which) => {
  const apply = () => {
    $("iv-setup").hidden = which !== "setup";
    $("iv-room").hidden = which !== "room";
    $("iv-report").hidden = which !== "report";
  };
  if (document.startViewTransition && !reducedMotion && $(`iv-${which}`).hidden) document.startViewTransition(apply);
  else apply();
  window.scrollTo({ top: 0, behavior: "smooth" });
};

// Counts a number up from 0 with an ease-out (instant for reduced motion).
function countUp(ms, to, onValue) {
  if (reducedMotion) { onValue(to); return; }
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    onValue(Math.round(to * (1 - (1 - k) ** 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  onValue(0);
  requestAnimationFrame(step);
}
// Staggered entrance: each element gets its index in --i (CSS turns it into a delay).
function stagger(els, cls = "iv-rise") { els.forEach((el, i) => { el.style.setProperty("--i", i); el.classList.add(cls); }); }

// ---------- setup: one step at a time (role -> experience -> interview type -> questions -> start) ----------
let role = "";
const roleSelect = $("iv-role");
const custom = $("iv-role-custom");
for (const name of ROLES) roleSelect.append(new Option(name, name));
roleSelect.append(new Option("Other (type your own)", "__other"));

// Shows step n (and keeps later steps hidden until their turn), scrolling it into view.
function reveal(n) {
  const step = document.querySelector(`.iv-step[data-step="${n}"]`);
  if (!step || !step.hidden) return;
  step.hidden = false;
  step.classList.add("iv-step-in");
  requestAnimationFrame(() => step.scrollIntoView({ behavior: "smooth", block: "nearest" }));
}
function done(n) { document.querySelector(`.iv-step[data-step="${n}"]`)?.classList.add("iv-step-done"); }

roleSelect.addEventListener("change", () => {
  const other = roleSelect.value === "__other";
  custom.hidden = !other;
  role = other ? custom.value.trim() : roleSelect.value;
  if (other) custom.focus();
  if (role) { done(1); reveal(2); }
});
custom.addEventListener("input", () => {
  role = custom.value.trim();
  if (role.length >= 2) { done(1); reveal(2); }
});

function segment(id, onPick) {
  const box = $(id);
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    onPick(b.dataset.value);
  });
  return () => box.querySelector('[aria-checked="true"]')?.dataset.value;
}
const level = segment("iv-level", () => { done(2); reveal(3); });
const type = segment("iv-type", () => { done(3); reveal(4); });
const count = segment("iv-count", (n) => {
  $("iv-estimate").textContent = `About ${Math.round(n * 1.5)}–${n * 2} minutes`;
  done(4);
  reveal(5);
  askFirstEarly(currentSetup());
});
// The setup as chosen so far, or null while something is still missing.
function currentSetup() {
  if (!role || !level() || !type() || !count()) return null;
  return { role, level: level(), type: type(), count: Number(count()), focus: $("iv-focus").value.trim() };
}
// Changing a choice after the questions step re-asks in the background (typing in focus: once the learner pauses).
for (const id of ["iv-level", "iv-type"]) $(id).addEventListener("click", () => askFirstEarly(currentSetup()));
roleSelect.addEventListener("change", () => askFirstEarly(currentSetup(), 300));
custom.addEventListener("input", () => askFirstEarly(currentSetup(), 900));
$("iv-focus").addEventListener("input", () => askFirstEarly(currentSetup(), 900));

$("iv-start").addEventListener("click", async () => {
  const note = $("iv-start-note");
  if (!Recognition) { note.textContent = "This browser can't turn speech into text. Open this page in Chrome or Edge to take the interview."; return; }
  if (!role) { note.textContent = "Choose the role you're interviewing for."; roleSelect.focus(); return; }
  if (!level() || !type() || !count()) { note.textContent = "Pick your experience, interview type and number of questions."; return; }
  const setup = currentSetup();
  const btn = $("iv-start");
  btn.disabled = true;
  note.textContent = "The interviewer is preparing your first question…";
  try {
    const { question } = await firstQuestion(setup);
    state = { setup, turns: [], current: { q: question.text, topic: question.topic }, startedAt: Date.now() };
    store.set(state);
    note.textContent = "";
    openRoom();
  } catch (error) {
    note.textContent = error.message;
  } finally {
    btn.disabled = false;
  }
});

// ---------- interview room ----------
const feedbackBox = $("iv-feedback");
const errorBox = $("iv-error");
const transcript = $("iv-transcript");
const toonEl = $("iv-toon");
const face = createToon(toonEl);
let qStart = Date.now();
let timer = 0;
let spoken = "";    // what the learner has said for this question (final speech results)
let interim = "";   // words still being recognised

// The cartoon: idle | talking | listening | thinking | happy
function toon(stateName, status) {
  face.setState(stateName);
  const el = $("iv-toon-status");
  if (el.textContent === status) return;
  el.textContent = status;
  el.classList.remove("iv-swap");
  void el.offsetWidth;
  el.classList.add("iv-swap");
}

// The stage card tilts a little towards the cursor, with a soft light that follows it.
const stage = $("iv-stage");
if (!reducedMotion && matchMedia("(pointer: fine)").matches) {
  stage.addEventListener("pointermove", (e) => {
    const r = stage.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    stage.style.setProperty("--ry", `${((x - 0.5) * 5).toFixed(2)}deg`);
    stage.style.setProperty("--rx", `${((0.5 - y) * 4).toFixed(2)}deg`);
    stage.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    stage.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
  });
  stage.addEventListener("pointerleave", () => { for (const v of ["--rx", "--ry"]) stage.style.setProperty(v, "0deg"); });
}

// Live voice waveform under the mic: bars scroll left, fed by the mic level (desktop) or by
// bursts of recognised speech (phones, where the level meter is off).
const wave = $("iv-wave");
const BARS = 36;
const bars = Array.from({ length: BARS }, () => { const b = h("i"); wave.append(b); return b; });
const heights = new Array(BARS).fill(0);
let waveLevel = 0;
let waveBurst = 0;
let waveRaf = 0;
let waveLast = 0;
function waveLoop(now) {
  waveRaf = requestAnimationFrame(waveLoop);
  if (now - waveLast < 45) return;
  waveLast = now;
  waveBurst *= 0.86;
  const energy = Math.max(waveLevel, waveBurst * (0.5 + Math.random() * 0.5));
  heights.shift();
  heights.push(Math.min(1, 0.06 + energy * (0.55 + Math.random() * 0.45)));
  bars.forEach((b, i) => { b.style.transform = `scaleY(${heights[i].toFixed(3)})`; });
}
function waveOn() { wave.classList.add("iv-wave-on"); if (!waveRaf && !reducedMotion) waveRaf = requestAnimationFrame(waveLoop); }
function waveOff() { wave.classList.remove("iv-wave-on"); cancelAnimationFrame(waveRaf); waveRaf = 0; waveLevel = waveBurst = 0; heights.fill(0); bars.forEach((b) => { b.style.transform = ""; }); }

function openRoom() {
  show("room");
  renderQuestion();
}

function renderQuestion() {
  const n = state.turns.length + 1;
  const total = state.setup.count;
  $("iv-progress-label").textContent = `Question ${n} of ${total}`;
  $("iv-progress-bar").style.width = `${((n - 1) / total) * 100}%`;
  $("iv-topic").textContent = `${state.current.topic} · ${state.setup.role}`;
  const q = $("iv-question");
  q.replaceChildren(...spokenWords(state.current.q));
  q.classList.remove("iv-in");
  void q.offsetWidth;
  q.classList.add("iv-in");
  feedbackBox.hidden = true;
  errorBox.hidden = true;
  $("iv-answer-card").hidden = false;
  spoken = state.draft || "";
  interim = "";
  renderTranscript();
  setBusy(false);
  qStart = Date.now();
  clearInterval(timer);
  timer = setInterval(tick, 1000);
  tick();
  askAloud();
}

// The question as word spans (code in backticks as <code>), each tagged with its offset in the text that is
// spoken, so the word being said can be highlighted from speechSynthesis boundary events.
function spokenWords(text) {
  const nodes = [];
  let at = 0;
  let i = 0;
  String(text).split(/(`[^`\n]+`)/).forEach((part) => {
    if (!part) return;
    const code = /^`[^`]+`$/.test(part);
    const body = code ? part.slice(1, -1) : part;
    if (code) {
      const c = h("code", "iv-w", body);
      c.dataset.at = at;
      c.style.setProperty("--i", i++);
      nodes.push(c);
      at += body.length;
      return;
    }
    body.split(/(\s+)/).forEach((w) => {
      if (!w) return;
      if (/^\s+$/.test(w)) nodes.push(w);
      else { const span = h("span", "iv-w", w); span.dataset.at = at; span.style.setProperty("--i", Math.min(i++, 40)); nodes.push(span); }
      at += w.length;
    });
  });
  return nodes;
}
function markSpoken(charIndex) {
  const q = $("iv-question");
  q.classList.toggle("iv-karaoke", charIndex >= 0 && charIndex !== Infinity);   // only when the browser reports words
  const words = [...q.querySelectorAll(".iv-w")];
  words.forEach((w) => {
    const start = Number(w.dataset.at);
    w.classList.toggle("iv-said", start < charIndex);
    w.classList.toggle("iv-now", charIndex != null && start <= charIndex && charIndex < start + w.textContent.length);
  });
}

// Reads the question, then starts listening for the answer.
function askAloud() {
  stopMic();
  markSpoken(-1);
  speak(state.current.q, () => {
    markSpoken(Infinity);
    if (state?.current && !$("iv-answer-card").hidden) startMic();
  }, "Asking…", markSpoken);
}

function tick() {
  const s = Math.floor((Date.now() - qStart) / 1000);
  $("iv-timer").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function renderTranscript() {
  const text = (spoken + (interim ? ` ${interim}` : "")).trim();
  if (!text) { transcript.replaceChildren(h("span", "iv-placeholder", "Your words will appear here as you speak…")); return; }
  transcript.replaceChildren(h("span", "", spoken.trim()), interim ? h("span", "iv-interim", ` ${interim}`) : "");
  transcript.scrollTop = transcript.scrollHeight;
}

let sending = false;
function setBusy(busy) {
  sending = busy;
  for (const id of ["iv-mic", "iv-redo"]) $(id).disabled = busy;
}

// Answers send themselves: SILENCE_MS after the learner stops talking, or as "no answer" after NO_ANSWER_MS
// without a word. A small bar shows the countdown; any new word restarts it.
const SILENCE_MS = 3000;
const NO_ANSWER_MS = 30000;
let autoTimer = 0;
const autoBox = $("iv-autosend");
function armAutoSend() {
  clearTimeout(autoTimer);
  const said = `${spoken} ${interim}`.trim();
  const has = said.length >= 3;
  const wait = has ? SILENCE_MS : NO_ANSWER_MS;
  autoBox.hidden = !has;
  if (has) {
    const bar = autoBox.querySelector("i");
    bar.style.animation = "none";
    void bar.offsetWidth;
    bar.style.animation = `iv-fill ${wait}ms linear forwards`;
    $("iv-autosend-text").textContent = interim ? "Listening…" : "Sending your answer when you stop talking…";
  }
  autoTimer = setTimeout(() => { if (listening && !sending) submit(!has); }, wait);
}
function cancelAutoSend() { clearTimeout(autoTimer); autoBox.hidden = true; }

async function submit(skip) {
  if (!state?.current || sending) return;
  const text = skip ? "" : `${spoken} ${interim}`.trim();
  stopMic();
  stopSpeaking();
  setBusy(true);
  errorBox.hidden = true;
  toon("thinking", "Thinking about your answer…");
  try {
    const history = state.turns.map((t) => ({ q: t.q, a: t.a }));
    const { feedback, question } = await api({ action: "turn", setup: state.setup, history, current: { q: state.current.q, a: text } },
      () => toon("thinking", "Still thinking — one moment…"));
    clearInterval(timer);
    state.turns.push({ q: state.current.q, topic: state.current.topic, a: text, feedback, secs: Math.round((Date.now() - qStart) / 1000) });
    state.current = question ? { q: question.text, topic: question.topic } : null;
    state.draft = "";
    store.set(state);
    renderFeedback(feedback, text);
    toon(feedback.score >= 7 ? "happy" : "idle", feedback.score >= 7 ? "Nice answer!" : "Here's my feedback");
    speak(`${feedback.score} out of 10. ${feedback.verdict}`, () => toon(feedback.score >= 7 ? "happy" : "idle", "Ready when you are"), "Feedback");
  } catch (error) {
    errorBox.textContent = `${error.message} Tap the mic to send your answer again.`;
    errorBox.hidden = false;
    toon("idle", "Something went wrong — try again");
    setBusy(false);
  }
}
$("iv-redo").addEventListener("click", () => {
  spoken = "";
  interim = "";
  state.draft = "";
  store.set(state);
  renderTranscript();
  errorBox.hidden = true;
  startMic();
});

function scoreClass(score) { return score >= 8 ? "good" : score >= 5 ? "ok" : "low"; }

function renderFeedback(f, text) {
  $("iv-answer-card").hidden = true;
  $("iv-progress-bar").style.width = `${(state.turns.length / state.setup.count) * 100}%`;
  const head = h("div", "iv-fb-head");
  const badge = h("span", `iv-score iv-${scoreClass(f.score)}`);
  const num = h("b", "", "0");
  badge.append(num, h("small", "", "/10"));
  countUp(700, f.score, (v) => { num.textContent = String(v); });
  const title = h("div");
  title.append(h("strong", "", "Feedback"), rich("p", "", f.verdict));
  head.append(badge, title);

  const grid = h("div", "iv-fb-grid");
  if (f.strengths.length) { const c = h("div", "iv-fb-col iv-fb-good"); c.append(h("h4", "", "What went well"), list("", f.strengths)); grid.append(c); }
  if (f.improve.length) { const c = h("div", "iv-fb-col iv-fb-improve"); c.append(h("h4", "", "To improve"), list("", f.improve)); grid.append(c); }

  const yours = h("details", "iv-fb-yours");
  yours.append(h("summary", "", "Your answer"), h("p", "", text || "(no answer)"));
  const ideal = h("div", "iv-fb-ideal");
  ideal.append(h("h4", "", "A strong answer"), rich("p", "", f.ideal));

  const next = h("button", "primary-action");
  next.type = "button";
  const last = !state.current;
  next.innerHTML = last ? 'See my report <span aria-hidden="true">→</span>' : 'Next question <span aria-hidden="true">→</span>';
  next.addEventListener("click", () => (last ? finish() : renderQuestion()));
  const actions = h("div", "iv-actions");
  actions.append(next);

  feedbackBox.replaceChildren(head, grid, ideal, yours, actions);
  stagger([head, ...grid.children, ideal, yours, actions]);
  stagger([...feedbackBox.querySelectorAll("li")], "iv-li-in");
  feedbackBox.hidden = false;
  feedbackBox.scrollIntoView({ behavior: "smooth", block: "start" });
  next.focus({ preventScroll: true });
}

// End early: needs a second click within 3 s.
let quitArmed = 0;
$("iv-quit").addEventListener("click", () => {
  const btn = $("iv-quit");
  if (!quitArmed) {
    btn.textContent = state.turns.length ? "Click again to finish now" : "Click again to leave";
    quitArmed = setTimeout(() => { quitArmed = 0; btn.textContent = "End interview"; }, 3000);
    return;
  }
  clearTimeout(quitArmed);
  quitArmed = 0;
  btn.textContent = "End interview";
  stopMic();
  stopSpeaking();
  clearInterval(timer);
  if (state.turns.length) finish();
  else { state = null; store.set(null); show("setup"); }
});

// ---------- report ----------
async function finish() {
  stopSpeaking();
  stopMic();
  const box = $("iv-report");
  box.replaceChildren(loadingCard("Writing your interview report…"));
  show("report");
  try {
    const history = state.turns.map((t) => ({ q: t.q, a: t.a, score: t.feedback.score }));
    const { report } = await api({ action: "report", setup: state.setup, history });
    const local = state.turns;
    state = null;
    store.set(null);
    renderReport(report, local);
    loadPast();
  } catch (error) {
    const card = h("div", "iv-card iv-error-card");
    const again = h("button", "primary-action", "Try again");
    again.type = "button";
    again.addEventListener("click", finish);
    card.append(h("p", "", error.message), again);
    box.replaceChildren(card);
  }
}

function loadingCard(text) {
  const card = h("div", "iv-card iv-loading");
  card.append(h("span", "dt-spin"), h("span", "", text));
  return card;
}

function ring(score) {
  const el = h("div", `iv-ring iv-${score >= 75 ? "good" : score >= 50 ? "ok" : "low"}`);
  const num = h("b", "", "0");
  el.append(num, h("small", "", "/ 100"));
  setTimeout(() => countUp(1400, score, (v) => { num.textContent = String(v); el.style.setProperty("--p", v); }), 250);
  return el;
}

function renderReport(r, local) {
  const box = $("iv-report");
  const top = h("div", "iv-card iv-report-top");
  const info = h("div", "iv-report-info");
  const verdict = h("span", `iv-verdict iv-v-${r.verdict.toLowerCase().replace(/\s+/g, "-")}`, r.verdict);
  const meta = h("small", "iv-muted", `${r.setup.role} · ${LEVEL_LABEL[r.setup.level]} · ${TYPE_LABEL[r.setup.type]} · ${r.turns.length} question${r.turns.length === 1 ? "" : "s"}`);
  info.append(verdict, h("h2", "iv-h", "Your interview report"), meta, rich("p", "iv-summary", r.summary));
  top.append(ring(r.overall), info);

  const skills = h("div", "iv-card");
  skills.append(h("h3", "iv-h3", "Skills"));
  for (const s of r.skills) {
    const row = h("div", "iv-skill");
    const bar = h("span", "iv-skill-bar");
    const fill = h("i", `iv-${scoreClass(s.score)}`);
    fill.style.width = `${s.score * 10}%`;
    fill.style.setProperty("--d", `${400 + skills.childElementCount * 110}ms`);
    bar.append(fill);
    row.append(h("span", "", s.name), bar, h("b", "", `${s.score}/10`));
    skills.append(row);
  }

  const cols = h("div", "iv-report-cols");
  for (const [title, items, cls] of [["Strengths", r.strengths, "iv-fb-good"], ["Work on", r.focus, "iv-fb-improve"], ["Next steps", r.nextSteps, ""]]) {
    if (!items?.length) continue;
    const c = h("div", `iv-card iv-fb-col ${cls}`);
    c.append(h("h3", "iv-h3", title), list("", items));
    cols.append(c);
  }

  const qs = h("div", "iv-card");
  qs.append(h("h3", "iv-h3", "Question by question"));
  r.turns.forEach((t, i) => {
    const d = h("details", "iv-qa");
    const sum = h("summary");
    const sc = h("span", `iv-score-sm iv-${scoreClass(t.score)}`, `${t.score}/10`);
    sum.append(h("span", "iv-qa-n", `Q${i + 1}`), rich("span", "iv-qa-q", t.q), sc);
    d.append(sum, h("h4", "", "Your answer"), h("p", "", t.a || "(skipped)"));
    const f = local?.[i]?.feedback;
    if (f) d.append(h("h4", "", "A strong answer"), rich("p", "", f.ideal));
    qs.append(d);
  });

  const actions = h("div", "iv-actions iv-report-actions");
  const again = h("button", "primary-action", "Same interview again");
  again.type = "button";
  again.addEventListener("click", () => startWith(r.setup));
  if (local) askFirstEarly(r.setup, 1500);   // "Same interview again" opens at once
  const fresh = h("button", "secondary-action", "New interview");
  fresh.type = "button";
  fresh.addEventListener("click", () => show("setup"));
  actions.append(again, fresh);

  box.replaceChildren(top, skills, cols, qs, actions);
  stagger([top, skills, ...cols.children, qs, actions]);
  if (/hire/i.test(r.verdict) && !/lean|not/i.test(r.verdict) && local) setTimeout(confetti, 700);
}

async function startWith(setup) {
  const box = $("iv-report");
  box.replaceChildren(loadingCard("The interviewer is preparing your first question…"));
  try {
    const { question } = await firstQuestion(setup);
    state = { setup, turns: [], current: { q: question.text, topic: question.topic }, startedAt: Date.now() };
    store.set(state);
    openRoom();
  } catch (error) {
    box.replaceChildren(h("p", "iv-error", error.message));
  }
}

// ---------- past interviews ----------
async function loadPast() {
  try {
    const { items } = await api({ action: "history" });
    const ul = $("iv-past-list");
    ul.replaceChildren();
    for (const r of items) {
      const li = h("li");
      const b = h("button", "iv-past-item");
      b.type = "button";
      const sc = h("span", `iv-score-sm iv-${r.overall >= 75 ? "good" : r.overall >= 50 ? "ok" : "low"}`, String(r.overall));
      const text = h("span", "iv-past-text");
      text.append(h("strong", "", r.setup.role), h("small", "", `${TYPE_LABEL[r.setup.type]} · ${r.verdict} · ${timeAgo(new Date(r.at))}`));
      b.append(sc, text, h("span", "iv-past-go", "→"));
      b.addEventListener("click", () => { renderReport(r, null); show("report"); });
      li.append(b);
      ul.append(li);
    }
    $("iv-past").hidden = !items.length;
  } catch { /* past interviews are optional */ }
}

// ---------- voice: the interviewer talks ----------
const synth = window.speechSynthesis;
let speakGuard = 0;
function speak(text, after = () => {}, status = "Asking…", onWord: (charIndex: number) => void = () => {}) {
  clearTimeout(speakGuard);
  if (!synth) { after(); return; }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(String(text).replace(/`/g, ""));
  u.lang = "en-US";
  u.rate = 1;
  const voices = synth.getVoices();
  const voice = voices.find((v) => /en[-_](US|GB|IN)/i.test(v.lang) && /natural|google|samantha|daniel/i.test(v.name)) || voices.find((v) => /^en/i.test(v.lang));
  if (voice) u.voice = voice;
  let done = false;
  const finish = () => { if (done) return; done = true; clearTimeout(speakGuard); if (toonEl.dataset.state === "talking") toon("idle", "Your turn"); after(); };
  u.onstart = () => toon("talking", status);
  u.onboundary = (e) => {
    if (e.name && e.name !== "word") return;
    face.word((u.text.slice(e.charIndex).match(/^\S+/) || [""])[0]);
    onWord(e.charIndex);
  };
  u.onend = u.onerror = finish;
  // Some browsers never fire onend: move on after a generous estimate of the speaking time.
  speakGuard = setTimeout(finish, 2500 + String(text).length * 90);
  toon("talking", status);
  synth.speak(u);
}
function stopSpeaking() { clearTimeout(speakGuard); synth?.cancel(); }
$("iv-speak").addEventListener("click", () => state?.current && !$("iv-answer-card").hidden && askAloud());

// ---------- voice: the learner answers (speech only) ----------
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
let listening = false;   // the learner wants the mic on (the browser stops it after silences; we restart it)
let stopLevel = () => {};
let levelRun = 0;
const micBtn = $("iv-mic");
function meterOn() {
  const run = ++levelRun;
  micLevel((v) => { face.level(v); waveLevel = v; micBtn.style.setProperty("--lvl", v.toFixed(3)); })
    .then((stop) => { if (run === levelRun && listening) stopLevel = stop; else stop(); });
}
function meterOff() { levelRun++; stopLevel(); stopLevel = () => {}; face.level(0); micBtn.style.setProperty("--lvl", "0"); }

function micUi(on) {
  $("iv-mic").setAttribute("aria-pressed", String(on));
  $("iv-mic").setAttribute("aria-label", on ? "Send my answer now" : "Start answering");
  $("iv-mic-label").textContent = on
    ? (spoken ? "Listening… stop talking to send, or tap the mic" : "Listening… answer out loud")
    : (spoken ? "Tap the mic to keep talking" : "Tap the mic and answer out loud");
}
function startMic() {
  if (!Recognition || listening) return;
  stopSpeaking();
  listening = true;
  micUi(true);
  toon("listening", "Listening…");
  meterOn();
  waveOn();
  armAutoSend();
  const begin = () => {
    const r = new Recognition();
    rec = r;
    r.lang = "en-IN";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      if (rec !== r) return;   // a stopped or replaced recogniser: ignore late words
      interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) spoken = `${spoken} ${t}`.replace(/\s+/g, " ").trim().slice(0, 3000);
        else interim += t;
      }
      waveBurst = 1;
      renderTranscript();
      micUi(true);
      armAutoSend();
      if (state) { state.draft = spoken; store.set(state); }
    };
    r.onerror = (e) => {
      if (rec !== r) return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        listening = false;
        errorBox.textContent = "Allow microphone access in your browser to answer — this interview is spoken only.";
        errorBox.hidden = false;
        toon("idle", "I can't hear you yet");
      }
    };
    r.onend = () => {
      if (rec !== r) return;
      rec = null;
      if (listening) { try { begin(); } catch { listening = false; micUi(false); } }   // keep listening through pauses
      else micUi(false);
    };
    r.start();
  };
  try { begin(); } catch { listening = false; micUi(false); }
}
function stopMic() {
  listening = false;
  cancelAutoSend();
  meterOff();
  waveOff();
  const r = rec;
  rec = null;
  if (r) { try { r.abort(); } catch { /* already stopped */ } }
  if (interim) { spoken = `${spoken} ${interim}`.trim(); interim = ""; renderTranscript(); }
  micUi(false);
  if (toonEl.dataset.state === "listening") toon("idle", spoken ? "Take your time" : "Your turn");
}
// Tapping the mic while listening sends the answer now (or pauses if nothing was said yet).
$("iv-mic").addEventListener("click", () => {
  if (!listening) { startMic(); return; }
  if (`${spoken} ${interim}`.trim().length >= 3) submit(false);
  else stopMic();
});
if (!Recognition) {
  $("iv-mic-note").textContent = "⚠️ This browser can't turn speech into text, and this interview is spoken only. Please open it in Chrome or Edge.";
  $("iv-mic-note").classList.add("iv-mic-warn");
}

// ---------- start ----------
store.get().then((saved) => {
  if (saved?.setup && saved.current) { state = saved; openRoom(); }
  else if (saved?.setup && saved.turns?.length) { state = saved; finish(); }
});
signedIn.then(loadPast);
