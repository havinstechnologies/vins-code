// AI Interview: a mock interview with an AI interviewer (jobfinder-codeinti Worker, POST /interview).
//   setup -> one question at a time (read out loud if wanted) -> the learner types or speaks an answer
//   -> score, strengths, what to improve and a model answer -> next question ... -> final report.
// Reports are saved on the Worker for the learner's account and listed under "Past interviews".
// An interview in progress is kept in sessionStorage, so a refresh doesn't lose it.
// AI text is always shown as plain text (`backticks` become <code>), never parsed as HTML.
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { firebaseApp, h, timeAgo } from "../notes/notes-shared.js";

const API = "https://jobfinder-codeinti.cloudgcp08.workers.dev/interview";
const ROLES = ["Python Developer", "GenAI Engineer", "Data Analyst", "Cloud / DevOps Engineer", "Full-stack Developer", "Forward Deployed Engineer"];
const LEVEL_LABEL = { fresher: "Fresher", junior: "1–2 yrs", mid: "3–5 yrs" };
const TYPE_LABEL = { technical: "Technical", behavioural: "HR", mixed: "Mixed" };
const SAVE = "codeinit:interview";
const $ = (id) => document.getElementById(id);

const auth = getAuth(firebaseApp());
const signedIn = new Promise((resolve) => onAuthStateChanged(auth, (u) => { if (u) resolve(u); }));

async function api(body) {
  const user = await signedIn;
  const res = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "The AI interviewer couldn't answer right now. Try again.");
  return data;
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
  get() { try { return JSON.parse(sessionStorage.getItem(SAVE) || "null"); } catch { return null; } },
  set(v) { try { v ? sessionStorage.setItem(SAVE, JSON.stringify(v)) : sessionStorage.removeItem(SAVE); } catch { /* storage blocked */ } },
};

// ---------- state ----------
let state = null;   // { setup, turns: [{ q, topic, a, feedback }], current: { q, topic } | null, startedAt }
const show = (which) => {
  $("iv-setup").hidden = which !== "setup";
  $("iv-room").hidden = which !== "room";
  $("iv-report").hidden = which !== "report";
  window.scrollTo({ top: 0, behavior: "smooth" });
};

// ---------- setup ----------
let role = ROLES[0];
const roles = $("iv-roles");
const custom = $("iv-role-custom");
[...ROLES, "Other…"].forEach((name, i) => {
  const b = h("button", "iv-chip", name);
  b.type = "button";
  b.setAttribute("role", "radio");
  b.setAttribute("aria-checked", String(i === 0));
  b.addEventListener("click", () => {
    roles.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    const other = name === "Other…";
    custom.hidden = !other;
    role = other ? "" : name;
    if (other) custom.focus();
  });
  roles.append(b);
});
custom.addEventListener("input", () => { role = custom.value.trim(); });

function segment(id) {
  const box = $(id);
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
  });
  return () => box.querySelector('[aria-checked="true"]').dataset.value;
}
const level = segment("iv-level");
const type = segment("iv-type");
const count = segment("iv-count");

$("iv-start").addEventListener("click", async () => {
  const note = $("iv-start-note");
  if (!role) { note.textContent = "Type the role you're interviewing for."; custom.focus(); return; }
  const setup = { role, level: level(), type: type(), count: Number(count()), focus: $("iv-focus").value.trim() };
  const btn = $("iv-start");
  btn.disabled = true;
  note.textContent = "The interviewer is preparing your first question…";
  try {
    const { question } = await api({ action: "turn", setup, history: [] });
    state = { setup, turns: [], current: { q: question.text, topic: question.topic }, startedAt: Date.now(), voice: $("iv-voice").checked };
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
const answer = $("iv-answer");
const feedbackBox = $("iv-feedback");
const errorBox = $("iv-error");
let qStart = Date.now();
let timer = 0;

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
  q.replaceChildren(rich("span", "", state.current.q));
  q.classList.remove("iv-in");
  void q.offsetWidth;
  q.classList.add("iv-in");
  feedbackBox.hidden = true;
  errorBox.hidden = true;
  $("iv-answer-card").hidden = false;
  answer.value = state.draft || "";
  answer.readOnly = false;
  updateChars();
  setBusy(false);
  qStart = Date.now();
  clearInterval(timer);
  timer = setInterval(tick, 1000);
  tick();
  if (state.voice) speak(state.current.q);
  answer.focus({ preventScroll: true });
}

function tick() {
  const s = Math.floor((Date.now() - qStart) / 1000);
  $("iv-timer").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
function updateChars() { $("iv-count-chars").textContent = `${answer.value.length} / 3000`; }
answer.addEventListener("input", () => {
  updateChars();
  if (state) { state.draft = answer.value; store.set(state); }
});
answer.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); submit(false); }
});

function setBusy(busy) {
  for (const id of ["iv-submit", "iv-skip", "iv-mic"]) $(id).disabled = busy;
  $("iv-submit").textContent = busy ? "Checking your answer…" : "Submit answer";
  $("iv-answer-card").classList.toggle("iv-busy", busy);
}

async function submit(skip) {
  if (!state?.current) return;
  const text = skip ? "" : answer.value.trim();
  if (!skip && text.length < 3) { errorBox.textContent = "Write or say an answer first, or press Skip."; errorBox.hidden = false; return; }
  stopMic();
  stopSpeaking();
  setBusy(true);
  errorBox.hidden = true;
  answer.readOnly = true;
  try {
    const history = state.turns.map((t) => ({ q: t.q, a: t.a }));
    const { feedback, question } = await api({ action: "turn", setup: state.setup, history, current: { q: state.current.q, a: text } });
    clearInterval(timer);
    state.turns.push({ q: state.current.q, topic: state.current.topic, a: text, feedback, secs: Math.round((Date.now() - qStart) / 1000) });
    state.current = question ? { q: question.text, topic: question.topic } : null;
    state.draft = "";
    store.set(state);
    renderFeedback(feedback, text);
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.hidden = false;
    answer.readOnly = false;
    setBusy(false);
  }
}
$("iv-submit").addEventListener("click", () => submit(false));
$("iv-skip").addEventListener("click", () => submit(true));

function scoreClass(score) { return score >= 8 ? "good" : score >= 5 ? "ok" : "low"; }

function renderFeedback(f, text) {
  $("iv-answer-card").hidden = true;
  $("iv-progress-bar").style.width = `${(state.turns.length / state.setup.count) * 100}%`;
  const head = h("div", "iv-fb-head");
  const badge = h("span", `iv-score iv-${scoreClass(f.score)}`);
  badge.append(h("b", "", String(f.score)), h("small", "", "/10"));
  const title = h("div");
  title.append(h("strong", "", "Feedback"), rich("p", "", f.verdict));
  head.append(badge, title);

  const grid = h("div", "iv-fb-grid");
  if (f.strengths.length) { const c = h("div", "iv-fb-col iv-fb-good"); c.append(h("h4", "", "What went well"), list("", f.strengths)); grid.append(c); }
  if (f.improve.length) { const c = h("div", "iv-fb-col iv-fb-improve"); c.append(h("h4", "", "To improve"), list("", f.improve)); grid.append(c); }

  const yours = h("details", "iv-fb-yours");
  yours.append(h("summary", "", "Your answer"), h("p", "", text || "(skipped)"));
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
  el.style.setProperty("--p", score);
  el.append(h("b", "", String(score)), h("small", "", "/ 100"));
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
  const fresh = h("button", "secondary-action", "New interview");
  fresh.type = "button";
  fresh.addEventListener("click", () => show("setup"));
  actions.append(again, fresh);

  box.replaceChildren(top, skills, cols, qs, actions);
}

async function startWith(setup) {
  const box = $("iv-report");
  box.replaceChildren(loadingCard("The interviewer is preparing your first question…"));
  try {
    const { question } = await api({ action: "turn", setup, history: [] });
    state = { setup, turns: [], current: { q: question.text, topic: question.topic }, startedAt: Date.now(), voice: $("iv-voice").checked };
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

// ---------- voice: read questions out loud ----------
const synth = window.speechSynthesis;
function speak(text) {
  if (!synth) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/`/g, ""));
  u.lang = "en-US";
  u.rate = 1;
  const voice = synth.getVoices().find((v) => /en[-_](US|GB|IN)/i.test(v.lang) && /natural|google|samantha|daniel/i.test(v.name)) || synth.getVoices().find((v) => /^en/i.test(v.lang));
  if (voice) u.voice = voice;
  const avatar = $("iv-avatar");
  u.onstart = () => avatar.classList.add("iv-talking");
  u.onend = u.onerror = () => avatar.classList.remove("iv-talking");
  synth.speak(u);
}
function stopSpeaking() { synth?.cancel(); $("iv-avatar").classList.remove("iv-talking"); }
$("iv-speak").addEventListener("click", () => state?.current && speak(state.current.q));
if (!synth) $("iv-speak").hidden = true;

// ---------- voice: answer by speaking ----------
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
function stopMic() { if (rec) { rec.onend = null; rec.stop(); rec = null; } micUi(false); }
function micUi(on) {
  $("iv-mic").setAttribute("aria-pressed", String(on));
  $("iv-mic-label").textContent = on ? "Listening… tap to stop" : "Speak";
}
if (!Recognition) $("iv-mic").hidden = true;
$("iv-mic").addEventListener("click", () => {
  if (rec) { stopMic(); return; }
  stopSpeaking();
  rec = new Recognition();
  rec.lang = "en-IN";
  rec.continuous = true;
  rec.interimResults = true;
  const base = answer.value ? `${answer.value.replace(/\s+$/, "")} ` : "";
  let finalText = "";
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
      else interim += e.results[i][0].transcript;
    }
    answer.value = (base + finalText + interim).slice(0, 3000);
    updateChars();
    if (state) { state.draft = answer.value; store.set(state); }
  };
  rec.onerror = (e) => {
    if (e.error === "not-allowed") { errorBox.textContent = "Allow microphone access to answer by voice, or type your answer."; errorBox.hidden = false; }
  };
  rec.onend = () => { rec = null; micUi(false); };
  rec.start();
  micUi(true);
});

// ---------- start ----------
const saved = store.get();
if (saved?.setup && saved.current) { state = saved; openRoom(); }
else if (saved?.setup && saved.turns?.length) { state = saved; finish(); }
signedIn.then(loadPast);
