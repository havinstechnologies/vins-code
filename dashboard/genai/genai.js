// Gen AI Playground front end. Talks to the codeinit-genai Cloudflare Worker with the user's Firebase ID token.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  getFirestore, collection, doc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, query, orderBy, limit, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const API = "https://codeinit-genai.cloudgcp08.workers.dev";
const firebaseConfig = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
  authDomain: "codeinit-bf520.firebaseapp.com",
  projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app",
  messagingSenderId: "85108962011",
  appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
  measurementId: "G-MQR44G1QYQ",
};
const KEY_STORE = "ci-grok-key";   // old browser-only storage; moved to the account on first visit
const SYS_STORE = "ci-genai-system";
const LABEL = {
  "gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite", "gemini-3.8-flash": "Gemini 3.8 Flash", "gemini-3.7-flash": "Gemini 3.7 Flash",
  "gemini-3.6-flash": "Gemini 3.6 Flash", "gemini-3.5-flash": "Gemini 3.5 Flash", "gemini-3.1-flash-lite": "Gemini 3.1 Flash-Lite",
  "gemini-3-flash-preview": "Gemini 3 Flash (preview)", "gemma-4-31b-it": "Gemma 4 31B", "gemma-4-26b-a4b-it": "Gemma 4 26B MoE",
  "grok-4.7": "Grok 4.7",
};
// Each option is [provider, model, group, short note]. Shown grouped in every model picker.
const OPTIONS = [
  ["gemini", "gemini-3.5-flash-lite", "Gemini", "fast · default"],
  ["gemini", "gemini-3.8-flash", "Gemini", "newest · smartest"],
  ["gemini", "gemini-3.7-flash", "Gemini", "strong at code"],
  ["gemini", "gemini-3.6-flash", "Gemini", "balanced"],
  ["gemini", "gemini-3.5-flash", "Gemini", "reliable"],
  ["gemini", "gemini-3.1-flash-lite", "Gemini", "fastest"],
  ["gemini", "gemini-3-flash-preview", "Gemini", "preview"],
  ["gemini", "gemma-4-31b-it", "Gemma (open models)", "open 31B"],
  ["gemini", "gemma-4-26b-a4b-it", "Gemma (open models)", "open MoE · quick"],
  ["grok", "grok-4.7", "Grok (your xAI key)", "needs key"],
];

const PREF_STORE = "ci-genai-prefs";
const PERSONAS = [
  ["", "Default", ""],
  ["tutor", "🐍 Python tutor", "You are a patient Python tutor for beginners. Explain step by step with short, runnable code examples and check understanding at the end."],
  ["interviewer", "🧑‍💼 Interviewer", "You are a technical interviewer for AI and software engineering roles. Ask one question at a time. After the learner answers, give brief feedback, a score out of 10, and the next question."],
  ["reviewer", "🔍 Code reviewer", "You are a senior code reviewer. Point out bugs, security issues and readability problems as a short list, then show an improved version of the code."],
  ["eli10", "🧒 Explain like I'm 10", "Explain everything simply, as if to a curious 10-year-old, using everyday analogies and no jargon."],
  ["socratic", "🧠 Socratic coach", "Do not give the answer directly. Guide the learner with short questions and hints until they reach it themselves."],
  ["concise", "⚡ Concise", "Answer in at most three short sentences unless code is needed."],
];
const TASKS = [
  { id: "summarise", icon: "📝", name: "Summarise", hint: "Paste an article, notes or a long message", prompt: () => "Summarise the user's text as 5 clear bullet points, then add a one-line TL;DR. Keep the original meaning." },
  { id: "translate", icon: "🌐", name: "Translate", hint: "Paste text to translate", prompt: (o) => `Translate the user's text into ${o.lang}. Keep the meaning and tone. Reply with only the translation.` },
  { id: "explain", icon: "💻", name: "Explain code", hint: "Paste code to explain", prompt: () => "Explain what the user's code does: first one sentence overall, then step by step. Finish with a short list of possible bugs or improvements." },
  { id: "grammar", icon: "✍️", name: "Fix grammar", hint: "Paste text to correct", prompt: () => "Correct the grammar, spelling and punctuation of the user's text. Reply with the corrected text, then a short list of the main changes." },
  { id: "quiz", icon: "❓", name: "Make a quiz", hint: "Paste a topic or study notes", prompt: (o) => `Create ${o.count} multiple-choice questions (options A–D) about the user's text or topic. After each question give the correct answer and a one-line explanation.` },
  { id: "email", icon: "📧", name: "Write an email", hint: "Describe what the email should say", prompt: () => "Write a clear, polite, professional email based on the user's notes. Include a subject line. Keep it under 180 words." },
];

const $ = (id) => document.getElementById(id);
const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

let user = null;
let mode = "chat";
let grok = { hasKey: false, last4: "" };   // the key itself stays on the server
let system = localStorage.getItem(SYS_STORE) || "";
const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREF_STORE) || "{}"); } catch { return {}; } })();
let task = TASKS.some((t) => t.id === prefs.task) ? prefs.task : "summarise";
const savePrefs = () => localStorage.setItem(PREF_STORE, JSON.stringify({ persona: $("gx-persona").value, temp: $("gx-temp").value, len: $("gx-len").value, task }));
const personaPrompt = () => (PERSONAS.find((p) => p[0] === $("gx-persona").value) || PERSONAS[0])[2];
// System prompt for normal chats: persona + the user's own instructions.
const chatSystem = () => [personaPrompt(), system].filter(Boolean).join("\n\n");
let busy = false;
let stopDialogue = false;
const history = { chat: [], a: [], b: [] };   // [{role, content}]

// ---------- minimal safe markdown (escape first, then a few patterns) ----------
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function md(text) {
  const blocks = [];
  let s = esc(text.trim()).replace(/\n*```(\w*)\n?([\s\S]*?)```\n*/g, (_, lang, code) => { blocks.push(`<pre class="gx-code"><code>${code.replace(/\n$/, "")}</code></pre>`); return `\u0000${blocks.length - 1}\u0000`; });
  s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/^#{1,3} (.+)$/gm, "<strong class=\"gx-h\">$1</strong>")
    .replace(/^\s*[-*] (.+)$/gm, "• $1")
    .replace(/\n/g, "<br>")
    .replace(/(<br>)+(\u0000\d+\u0000)/g, "$2").replace(/(\u0000\d+\u0000)(<br>)+/g, "$1");
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[Number(i)]);
}

// ---------- UI helpers ----------
const fillSelect = (sel, providers, value) => {
  const groups = new Map();
  for (const [p, m, g, note] of OPTIONS) {
    if (!providers.includes(p)) continue;
    if (!groups.has(g)) { const og = document.createElement("optgroup"); og.label = g; groups.set(g, og); }
    const o = h("option", "", `${LABEL[m] || m}  —  ${note}`);
    o.value = `${p}:${m}`;
    groups.get(g).append(o);
  }
  sel.replaceChildren(...groups.values());
  if (value) sel.value = value;
};
const parse = (v) => { const [provider, model] = v.split(":"); return { provider, model }; };

function bubble(log, role, text, meta = {}) {
  const row = h("div", `gx-msg gx-${role}`);
  row._raw = text;
  row._who = role === "user" ? "You" : (meta.label || "AI");
  if (meta.provider) row.dataset.provider = meta.provider;
  const who = h("div", "gx-who", row._who);
  const body = h("div", "gx-text");
  if (role === "user") body.textContent = text; else body.innerHTML = md(text);
  row.append(who, body);
  if (role !== "user" && meta.copy !== false) {
    const bar = h("div", "gx-actions");
    const copy = h("button", "gx-copy", "Copy");
    copy.type = "button";
    copy.addEventListener("click", () => navigator.clipboard?.writeText(text).then(() => { copy.textContent = "Copied"; setTimeout(() => { copy.textContent = "Copy"; }, 1200); }));
    bar.append(copy);
    if ("speechSynthesis" in window) {
      const say = h("button", "gx-copy", "🔊 Listen");
      say.type = "button";
      say.addEventListener("click", () => speak(body.textContent, say));
      bar.append(say);
    }
    if (meta.onRegen) {
      const regen = h("button", "gx-copy gx-regen", "🔄 Regenerate");
      regen.type = "button";
      regen.addEventListener("click", () => { if (!busy) meta.onRegen(row); });
      bar.append(regen);
    }
    if (meta.stats) {
      const st = meta.stats;
      const parts = [`${(st.ms / 1000).toFixed(1)}s`];
      if (st.usage?.output) parts.push(`${st.usage.output} tokens`);
      if (st.truncated) parts.push("cut off: choose Long length");
      bar.append(h("span", `gx-stats${st.truncated ? " gx-stats-warn" : ""}`, parts.join(" · ")));
    }
    row.append(bar);
  }
  log.append(row);
  log.scrollTop = log.scrollHeight;
  return row;
}
// Read an answer aloud with the browser's built-in speech (nothing is sent to Code Init).
let speaking = null;
function speak(text, btn) {
  const synth = window.speechSynthesis;
  if (speaking === btn) { synth.cancel(); return; }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text.slice(0, 4000));
  u.lang = document.documentElement.lang || "en";
  const reset = () => { if (speaking === btn) { btn.textContent = "🔊 Listen"; speaking = null; } };
  u.onend = reset; u.onerror = reset;
  if (speaking) speaking.textContent = "🔊 Listen";
  speaking = btn; btn.textContent = "⏹ Stop";
  synth.speak(u);
}
function thinking(log, label, provider) {
  const row = h("div", "gx-msg gx-assistant gx-thinking");
  row.dataset.provider = provider;
  row.append(h("div", "gx-who", label), h("div", "gx-text", ""));
  row.querySelector(".gx-text").innerHTML = '<span class="gx-dots"><i></i><i></i><i></i></span>';
  log.append(row);
  log.scrollTop = log.scrollHeight;
  return row;
}
function errorBubble(log, text, action) {
  const row = h("div", "gx-msg gx-error");
  row.append(h("div", "gx-text", text));
  if (action) { const b = h("button", "gx-copy", action.label); b.type = "button"; b.addEventListener("click", action.run); row.append(b); }
  log.append(row);
  log.scrollTop = log.scrollHeight;
}
function emptyState(log, title, tips) {
  if (log.childElementCount) return;
  const box = h("div", "gx-empty");
  box.append(h("strong", "", title));
  const ul = h("div", "gx-tips");
  tips.forEach((t) => { const b = h("button", "gx-tip", t); b.type = "button"; b.addEventListener("click", () => { $("gx-text").value = t; $("gx-text").focus(); autosize(); }); ul.append(b); });
  box.append(ul);
  log.append(box);
}
const clearEmpty = (log) => log.querySelector(".gx-empty")?.remove();

// ---------- API ----------
async function callFull(provider, model, messages, opts = {}) {
  if (!user) throw new Error("Please sign in again.");
  if (provider === "grok" && !grok.hasKey) { const e = new Error("Add your Grok (xAI) API key in Settings to use Grok."); e.needsKey = true; throw e; }
  const token = await user.getIdToken();
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
  const sys = opts.system !== undefined ? opts.system : chatSystem();
  const started = performance.now();
  const res = await fetch(`${API}/chat`, {
    method: "POST", headers,
    body: JSON.stringify({ provider, model, system: sys || undefined, messages, temperature: Number($("gx-temp").value), maxTokens: opts.maxTokens || Number($("gx-len").value) }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.error || "Something went wrong.");
    e.needsKey = provider === "grok" && (res.status === 401 || data.needsKey);
    if (data.needsKey) setGrok({ hasKey: false });
    throw e;
  }
  if (typeof data.left === "number") setQuota(data.left);
  return { text: data.text, usage: data.usage, truncated: data.truncated, ms: performance.now() - started };
}
const call = async (...args) => (await callFull(...args)).text;
const setQuota = (left, limit) => {
  const q = $("gx-quota");
  q.dataset.limit = limit ?? q.dataset.limit ?? "";
  q.textContent = `Gemini: ${left}${q.dataset.limit ? `/${q.dataset.limit}` : ""} left today`;
  q.dataset.low = String(left <= 3);
};
async function loadModels() {
  try {
    const token = await user.getIdToken();
    const res = await fetch(`${API}/models`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    if (res.ok) {
      setQuota(data.providers.gemini.left, data.providers.gemini.dailyLimit);
      setGrok(data.providers.grok);
      if (!data.providers.gemini.available) $("gx-quota").textContent = "Gemini: not set up yet";
    }
  } catch { /* offline: leave blank */ }
}
const keyAction = { label: "Add Grok key", run: () => openSettings() };

// ---------- Grok key saved per account ----------
function setGrok(info) {
  grok = { hasKey: Boolean(info?.hasKey), last4: info?.last4 || "" };
  $("gx-keystate").hidden = !grok.hasKey;
  $("gx-key-last4").textContent = grok.hasKey ? `xai-…${grok.last4}` : "";
  $("gx-grok-key").placeholder = grok.hasKey ? "Paste a new key to replace it" : "xai-…";
  $("gx-grok-forget").hidden = !grok.hasKey;
}
async function keyRequest(method, body) {
  const token = await user.getIdToken();
  const res = await fetch(`${API}/grok-key`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not save the key.");
  return data;
}
// Move a key saved by the old version (browser only) to the account, then forget it locally.
async function migrateLocalKey() {
  const old = localStorage.getItem(KEY_STORE) || sessionStorage.getItem(KEY_STORE);
  if (!old) return;
  try { if (!grok.hasKey) setGrok(await keyRequest("POST", { key: old })); } catch { /* invalid old key: just drop it */ }
  localStorage.removeItem(KEY_STORE); sessionStorage.removeItem(KEY_STORE);
}

// ---------- modes ----------
async function sendChat(text) {
  const log = $("gx-chat-log");
  clearEmpty(log);
  bubble(log, "user", text);
  history.chat.push({ role: "user", content: text });
  await answerChat(log);
}
// Ask for the next assistant reply to history.chat (also used by Regenerate).
async function answerChat(log) {
  const { provider, model } = parse($("gx-chat-model").value);
  log.querySelectorAll(".gx-regen").forEach((b) => b.remove());   // only the latest answer can be regenerated
  const wait = thinking(log, LABEL[model], provider);
  try {
    const out = await callFull(provider, model, history.chat);
    wait.remove();
    history.chat.push({ role: "assistant", content: out.text });
    bubble(log, "assistant", out.text, { label: LABEL[model], provider, stats: out, onRegen: regenerate });
  } catch (e) {
    wait.remove();
    if (history.chat.at(-1)?.role === "user" && !e.keep) history.chat.pop();
    errorBubble(log, e.message, e.needsKey ? keyAction : null);
  }
}
async function regenerate(row) {
  const log = $("gx-chat-log");
  if (row !== log.lastElementChild || history.chat.at(-1)?.role !== "assistant") return;
  busy = true; $("gx-send").disabled = true;
  history.chat.pop();
  row.remove();
  try { await answerChatKeep(log); } finally { busy = false; $("gx-send").disabled = false; saveSession("chat"); }
}
// Like answerChat, but on error keep the user's message so they can retry.
async function answerChatKeep(log) {
  const { provider, model } = parse($("gx-chat-model").value);
  const wait = thinking(log, LABEL[model], provider);
  try {
    const out = await callFull(provider, model, history.chat);
    wait.remove();
    history.chat.push({ role: "assistant", content: out.text });
    bubble(log, "assistant", out.text, { label: LABEL[model], provider, stats: out, onRegen: regenerate });
  } catch (e) {
    wait.remove();
    errorBubble(log, e.message, e.needsKey ? keyAction : { label: "🔄 Try again", run: () => { if (!busy) { log.lastElementChild?.remove(); busy = true; answerChatKeep(log).finally(() => { busy = false; }); } } });
  }
}

async function sendCompare(text) {
  const sides = [["a", $("gx-cmp-a"), $("gx-cmp-log-a")], ["b", $("gx-cmp-b"), $("gx-cmp-log-b")]];
  await Promise.all(sides.map(async ([k, sel, log]) => {
    clearEmpty(log);
    const { provider, model } = parse(sel.value);
    bubble(log, "user", text);
    history[k].push({ role: "user", content: text });
    const wait = thinking(log, LABEL[model], provider);
    try {
      const out = await callFull(provider, model, history[k]);
      wait.remove();
      history[k].push({ role: "assistant", content: out.text });
      bubble(log, "assistant", out.text, { label: LABEL[model], provider, stats: out });
    } catch (e) {
      wait.remove();
      history[k].pop();
      errorBubble(log, e.message, e.needsKey ? keyAction : null);
    }
  }));
}

// Two AIs take turns discussing a topic. Each sees the other's last message as the "user".
async function runDialogue(topic) {
  const log = $("gx-dlg-log");
  log.replaceChildren();
  const A = parse($("gx-dlg-a").value), B = parse($("gx-dlg-b").value);
  const turns = Number($("gx-dlg-turns").value);
  const names = { A: `${LABEL[A.model]} (A)`, B: `${LABEL[B.model]} (B)` };
  const role = (me, other) => `You are ${names[me]} in a friendly debate with ${names[other]} about: "${topic}". Reply in 2–4 sentences, respond directly to their last point, and add one new idea. Do not repeat yourself.${system ? `\n\n${system}` : ""}`;
  const banner = h("div", "gx-topic");
  banner.append(h("span", "", "Topic"), h("strong", "", topic));
  log.append(banner);
  const transcript = [];   // [{speaker, text}]
  stopDialogue = false;
  $("gx-dlg-stop").hidden = false;
  try {
    for (let i = 0; i < turns && !stopDialogue; i++) {
      const me = i % 2 === 0 ? "A" : "B", other = me === "A" ? "B" : "A";
      const who = me === "A" ? A : B;
      // Build this speaker's view: own lines = assistant, other's lines = user.
      const msgs = transcript.length
        ? transcript.map((t) => ({ role: t.speaker === me ? "assistant" : "user", content: t.text }))
        : [{ role: "user", content: `Start the discussion about: ${topic}` }];
      if (msgs[0].role === "assistant") msgs.unshift({ role: "user", content: `Start the discussion about: ${topic}` });
      const wait = thinking(log, names[me], who.provider);
      let answer;
      try { answer = await call(who.provider, who.model, msgs, { system: role(me, other), maxTokens: 512 }); }
      finally { wait.remove(); }
      transcript.push({ speaker: me, text: answer });
      const row = bubble(log, "assistant", answer, { label: names[me], provider: who.provider });
      row.classList.add(me === "A" ? "gx-side-a" : "gx-side-b");
    }
    if (stopDialogue) errorBubble(log, "Dialogue stopped.");
  } catch (e) {
    errorBubble(log, e.message, e.needsKey ? keyAction : null);
  } finally {
    $("gx-dlg-stop").hidden = true;
  }
}

// ---------- Tasks: ready-made one-shot tools ----------
function renderTasks() {
  $("gx-tasks").replaceChildren(...TASKS.map((t) => {
    const b = h("button", "gx-task");
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(t.id === task));
    b.append(h("span", "gx-task-icon", t.icon), h("strong", "", t.name), h("small", "", t.hint));
    b.addEventListener("click", () => { task = t.id; savePrefs(); renderTasks(); $("gx-text").focus(); });
    return b;
  }));
  const t = TASKS.find((x) => x.id === task);
  $("gx-task-lang-wrap").hidden = task !== "translate";
  $("gx-task-count-wrap").hidden = task !== "quiz";
  if (mode === "tasks") $("gx-text").placeholder = `${t.icon} ${t.hint}…`;
}
async function runTask(text) {
  const log = $("gx-task-log");
  clearEmpty(log);
  const t = TASKS.find((x) => x.id === task);
  const { provider, model } = parse($("gx-task-model").value);
  const opts = { lang: $("gx-task-lang").value, count: $("gx-task-count").value };
  const row = bubble(log, "user", text);
  row.querySelector(".gx-who").textContent = `You · ${t.icon} ${t.name}${task === "translate" ? ` → ${opts.lang}` : ""}`;
  row._who = row.querySelector(".gx-who").textContent;
  const wait = thinking(log, LABEL[model], provider);
  try {
    const out = await callFull(provider, model, [{ role: "user", content: text }], { system: [t.prompt(opts), system].filter(Boolean).join("\n\n") });
    wait.remove();
    bubble(log, "assistant", out.text, { label: `${t.icon} ${t.name} · ${LABEL[model]}`, provider, stats: out });
  } catch (e) {
    wait.remove();
    errorBubble(log, e.message, e.needsKey ? keyAction : null);
  }
}

// ---------- Export the visible conversation as Markdown ----------
function exportChat() {
  const panel = document.querySelector(`[data-panel="${mode}"]`);
  const rows = [...panel.querySelectorAll(".gx-msg, .gx-topic")].filter((r) => !r.classList.contains("gx-thinking"));
  if (!rows.length) { $("gx-export").textContent = "Nothing to export"; setTimeout(() => { $("gx-export").textContent = "⬇️ Export"; }, 1400); return; }
  const title = { chat: "Chat", compare: "Compare", dialogue: "AI dialogue", tasks: "Tasks" }[mode];
  const lines = [`# Gen AI Playground: ${title}`, `_Exported ${new Date().toLocaleString()} from Code Init_`, ""];
  let column = null;
  for (const r of rows) {
    const col = r.closest(".gx-col");
    if (col && col !== column) { column = col; lines.push(`## ${col.querySelector(".gx-col-head").firstChild.textContent.trim()}: ${LABEL[parse(col.querySelector("select").value).model]}`, ""); }
    if (r.classList.contains("gx-topic")) { lines.push(`**Topic:** ${r.querySelector("strong").textContent}`, ""); continue; }
    if (r.classList.contains("gx-error")) continue;
    lines.push(`### ${r._who || "AI"}`, "", r._raw ?? r.querySelector(".gx-text").textContent, "");
  }
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/markdown" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `genai-${mode}-${new Date().toISOString().slice(0, 10)}.md` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Voice input (browser speech recognition) ----------
function setupMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const btn = $("gx-mic");
  if (!SR) return;
  btn.hidden = false;
  let rec = null, base = "";
  btn.addEventListener("click", () => {
    if (rec) { rec.stop(); return; }
    rec = new SR();
    rec.lang = navigator.language || "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    base = $("gx-text").value ? `${$("gx-text").value.trimEnd()} ` : "";
    rec.onresult = (e) => {
      const said = [...e.results].map((r) => r[0].transcript).join("");
      $("gx-text").value = base + said; autosize();
    };
    const end = () => { rec = null; btn.setAttribute("aria-pressed", "false"); $("gx-text").focus(); };
    rec.onend = end;
    rec.onerror = end;
    btn.setAttribute("aria-pressed", "true");
    rec.start();
  });
}

// ---------- Saved chats: users/{uid}/genaiChats/{id} (owner-only) ----------
let db = null;
const sessions = { chat: null, compare: null, dialogue: null, tasks: null };   // saved chat id per mode
const MODE_ICON = { chat: "💬", compare: "⚖️", dialogue: "🤖", tasks: "🧰" };
const MAX_SAVE_CHARS = 600000;   // stay well under Firestore's 1 MB document limit
const chatsCol = () => collection(db, "users", user.uid, "genaiChats");
const panelOf = (m) => document.querySelector(`[data-panel="${m}"]`);
const modelsOf = (m) => ({
  chat: { chat: $("gx-chat-model").value },
  compare: { a: $("gx-cmp-a").value, b: $("gx-cmp-b").value },
  dialogue: { a: $("gx-dlg-a").value, b: $("gx-dlg-b").value, turns: $("gx-dlg-turns").value },
  tasks: { task: $("gx-task-model").value },
}[m]);

// Read what is on screen for a mode into a compact list of items.
function itemsOf(m) {
  const items = [];
  for (const r of panelOf(m).querySelectorAll(".gx-msg, .gx-topic")) {
    if (r.classList.contains("gx-thinking") || r.classList.contains("gx-error")) continue;
    if (r.classList.contains("gx-topic")) { items.push({ r: "topic", t: r.querySelector("strong").textContent }); continue; }
    const it = { r: r.classList.contains("gx-user") ? "user" : "assistant", t: r._raw ?? r.querySelector(".gx-text").textContent, w: r._who || "" };
    if (r.dataset.provider) it.p = r.dataset.provider;
    const col = r.closest(".gx-col");
    if (col) it.c = col.querySelector("#gx-cmp-log-a") ? "a" : "b";
    if (r.classList.contains("gx-side-b")) it.s = "b";
    items.push(it);
  }
  // Keep the newest messages if a chat gets very large.
  let total = items.reduce((n, i) => n + i.t.length, 0);
  while (items.length > 400 || total > MAX_SAVE_CHARS) total -= items.shift().t.length;
  return items;
}
const savedState = (t, bad = false) => { const el = $("gx-saved"); el.textContent = t; el.dataset.bad = String(bad); };

async function saveSession(m) {
  if (!db || !user) return;
  const items = itemsOf(m);
  if (!items.some((i) => i.r === "assistant")) return;   // nothing worth saving yet
  const first = items.find((i) => i.r === "topic" || i.r === "user");
  const title = (first ? first.t : "Chat").replace(/\s+/g, " ").trim().slice(0, 80) || "Chat";
  const data = { mode: m, title, items, models: modelsOf(m), updatedAt: serverTimestamp() };
  savedState("Saving…");
  try {
    if (sessions[m]) await updateDoc(doc(chatsCol(), sessions[m]), data);
    else {
      const ref = doc(chatsCol());
      await setDoc(ref, { ...data, createdAt: serverTimestamp() });
      sessions[m] = ref.id;
    }
    savedState("✓ Saved");
  } catch (e) {
    console.error(e);
    savedState("Not saved", true);
  }
}

// Rebuild a saved chat on screen and restore the conversation memory.
function renderSaved(chat) {
  const m = chat.mode;
  setMode(m);
  const set = (id, v) => { if (v && [...$(id).options].some((o) => o.value === v)) $(id).value = v; };
  const md_ = chat.models || {};
  if (m === "chat") set("gx-chat-model", md_.chat);
  if (m === "compare") { set("gx-cmp-a", md_.a); set("gx-cmp-b", md_.b); }
  if (m === "dialogue") { set("gx-dlg-a", md_.a); set("gx-dlg-b", md_.b); set("gx-dlg-turns", md_.turns); }
  if (m === "tasks") set("gx-task-model", md_.task);
  const logs = { chat: [$("gx-chat-log")], compare: [$("gx-cmp-log-a"), $("gx-cmp-log-b")], dialogue: [$("gx-dlg-log")], tasks: [$("gx-task-log")] }[m];
  logs.forEach((l) => l.replaceChildren());
  if (m === "chat") history.chat = [];
  if (m === "compare") { history.a = []; history.b = []; }
  for (const it of chat.items || []) {
    if (it.r === "topic") { const b = h("div", "gx-topic"); b.append(h("span", "", "Topic"), h("strong", "", it.t)); logs[0].append(b); continue; }
    const log = m === "compare" ? (it.c === "b" ? logs[1] : logs[0]) : logs[0];
    const row = bubble(log, it.r, it.t, { label: it.w, provider: it.p });
    if (it.r === "user" && it.w) { row.querySelector(".gx-who").textContent = it.w; row._who = it.w; }
    if (it.s === "b") row.classList.add("gx-side-b");
    if (m === "chat") history.chat.push({ role: it.r, content: it.t });
    if (m === "compare") history[it.c === "b" ? "b" : "a"].push({ role: it.r, content: it.t });
  }
  if (m === "chat") {   // allow Regenerate on the last answer again
    const lastA = [...$("gx-chat-log").querySelectorAll(".gx-assistant")].pop();
    if (lastA && lastA === $("gx-chat-log").lastElementChild) {
      const btn = h("button", "gx-copy gx-regen", "🔄 Regenerate"); btn.type = "button";
      btn.addEventListener("click", () => { if (!busy) regenerate(lastA); });
      lastA.querySelector(".gx-actions")?.append(btn);
    }
  }
  sessions[m] = chat.id;
  logs.forEach((l) => { l.scrollTop = l.scrollHeight; });
  savedState("✓ Saved");
}

let historyCache = [];
const ago = (d) => {
  if (!d) return "";
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.round(s / 86400)} d ago`;
  return d.toLocaleDateString();
};
function renderHistory() {
  const q = $("gx-history-search").value.trim().toLowerCase();
  const list = historyCache.filter((c) => !q || c.title.toLowerCase().includes(q) || (c.items || []).some((i) => i.t.toLowerCase().includes(q)));
  if (!list.length) { $("gx-history-list").replaceChildren(h("li", "gx-history-empty", historyCache.length ? "No chats match." : "No saved chats yet. Your conversations are saved here automatically.")); return; }
  $("gx-history-list").replaceChildren(...list.map((c) => {
    const li = h("li", "gx-history-item");
    if (sessions[c.mode] === c.id) li.dataset.current = "true";
    const open = h("button", "gx-history-open");
    open.type = "button";
    const n = (c.items || []).filter((i) => i.r === "assistant").length;
    open.append(h("span", "gx-history-icon", MODE_ICON[c.mode] || "💬"), h("strong", "", c.title), h("small", "", `${ago(c.updatedAt)} · ${n} answer${n === 1 ? "" : "s"}`));
    open.addEventListener("click", () => { $("gx-history").close(); renderSaved(c); });
    const del = h("button", "gx-history-del", "🗑");
    del.type = "button";
    del.setAttribute("aria-label", `Delete chat: ${c.title}`);
    del.title = "Delete";
    del.addEventListener("click", async () => {
      if (!confirm(`Delete "${c.title}"? This cannot be undone.`)) return;
      try {
        await deleteDoc(doc(chatsCol(), c.id));
        historyCache = historyCache.filter((x) => x.id !== c.id);
        if (sessions[c.mode] === c.id) sessions[c.mode] = null;
        renderHistory();
      } catch (e) { console.error(e); alert("Could not delete. Check your connection."); }
    });
    li.append(open, del);
    return li;
  }));
}
async function openHistory() {
  $("gx-history").showModal();
  $("gx-history-search").value = "";
  $("gx-history-list").replaceChildren(h("li", "gx-history-empty", "Loading…"));
  try {
    const snap = await getDocs(query(chatsCol(), orderBy("updatedAt", "desc"), limit(100)));
    historyCache = snap.docs.map((d) => ({ id: d.id, ...d.data(), updatedAt: d.data().updatedAt?.toDate?.() || null }));
    renderHistory();
  } catch (e) {
    console.error(e);
    $("gx-history-list").replaceChildren(h("li", "gx-history-empty", "Could not load your chats. Check your connection."));
  }
  $("gx-history-search").focus();
}
$("gx-history-btn").addEventListener("click", openHistory);
$("gx-history-close").addEventListener("click", () => $("gx-history").close());
$("gx-history-search").addEventListener("input", renderHistory);
// Open a chat from a link like ?chat=<id> (for example from another device).
async function openFromUrl() {
  const id = new URLSearchParams(location.search).get("chat");
  if (!id || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return;
  try { const d = await getDoc(doc(chatsCol(), id)); if (d.exists()) renderSaved({ id: d.id, ...d.data() }); } catch { /* not found */ }
}

// ---------- wiring ----------
const PLACEHOLDER = { chat: "Message the AI…", compare: "Ask both AIs the same question…", dialogue: "Give the two AIs a topic to discuss…", tasks: "" };
function setMode(m) {
  mode = m;
  document.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.mode === m)));
  document.querySelectorAll("[data-panel]").forEach((p) => { p.hidden = p.dataset.panel !== m; });
  $("gx-text").placeholder = PLACEHOLDER[m];
  $("gx-controls").dataset.mode = m;
  if (m === "tasks") renderTasks();
  showEmpty();
}
function showEmpty() {
  emptyState($("gx-chat-log"), "Chat with Gemini or Grok", ["Explain RAG in simple words", "Write a Python function to reverse a string", "What is an AI agent?"]);
  emptyState($("gx-cmp-log-a"), "Same question, two AIs", ["Explain embeddings in 3 sentences", "Best way to learn Python fast?"]);
  emptyState($("gx-cmp-log-b"), "Answers appear side by side", []);
  emptyState($("gx-dlg-log"), "Two AIs discuss a topic in turns", ["Will AI agents replace software engineers?", "Python vs JavaScript for beginners", "Is RAG better than fine-tuning?"]);
  emptyState($("gx-task-log"), "Pick a task above, then paste your text below", []);
}
function autosize() { const t = $("gx-text"); t.style.height = "auto"; t.style.height = `${Math.min(t.scrollHeight, 180)}px`; }

$("gx-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("gx-text").value.trim();
  if (!text || busy) return;
  busy = true;
  $("gx-send").disabled = true;
  $("gx-text").value = ""; autosize();
  try {
    if (mode === "chat") await sendChat(text);
    else if (mode === "compare") await sendCompare(text);
    else if (mode === "tasks") await runTask(text);
    else { sessions.dialogue = null; await runDialogue(text); }   // each dialogue is its own saved chat
  } finally {
    busy = false; $("gx-send").disabled = false; $("gx-text").focus();
    saveSession(mode);
  }
});
$("gx-text").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("gx-form").requestSubmit(); } });
$("gx-text").addEventListener("input", autosize);
document.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
$("gx-dlg-stop").addEventListener("click", () => { stopDialogue = true; });
$("gx-clear").addEventListener("click", () => {
  history.chat = []; history.a = []; history.b = [];
  ["gx-chat-log", "gx-cmp-log-a", "gx-cmp-log-b", "gx-dlg-log", "gx-task-log"].forEach((id) => $(id).replaceChildren());
  Object.keys(sessions).forEach((k) => { sessions[k] = null; });
  savedState("");
  window.speechSynthesis?.cancel();
  showEmpty();
});
["gx-chat-model", "gx-cmp-a", "gx-cmp-b"].forEach((id) => $(id).addEventListener("change", () => {
  // Switching model starts that conversation fresh.
  if (id === "gx-chat-model") history.chat = []; else history[id.endsWith("a") ? "a" : "b"] = [];
}));

// Settings dialog
const dlg = $("gx-settings");
const keyMsg = (t, bad = false) => { $("gx-key-msg").textContent = t; $("gx-key-msg").dataset.bad = String(bad); };
function openSettings() {
  $("gx-grok-key").value = "";
  $("gx-system").value = system;
  keyMsg("");
  dlg.showModal();
  (grok.hasKey ? $("gx-system") : $("gx-grok-key")).focus();
}
$("gx-settings-btn").addEventListener("click", openSettings);
$("gx-settings-cancel").addEventListener("click", () => dlg.close());
$("gx-grok-forget").addEventListener("click", async () => {
  try { setGrok(await keyRequest("DELETE")); keyMsg("Key removed from your account."); }
  catch (e) { keyMsg(e.message, true); }
});
$("gx-settings-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  system = $("gx-system").value.trim();
  system ? localStorage.setItem(SYS_STORE, system) : localStorage.removeItem(SYS_STORE);
  const key = $("gx-grok-key").value.trim();
  if (key) {
    const btn = $("gx-settings-form").querySelector(".gx-primary");
    btn.disabled = true; keyMsg("Checking your key with xAI…");
    try { setGrok(await keyRequest("POST", { key })); $("gx-grok-key").value = ""; }
    catch (err) { keyMsg(err.message, true); btn.disabled = false; return; }
    btn.disabled = false;
  }
  dlg.close();
});

// Model pickers
fillSelect($("gx-chat-model"), ["gemini", "grok"], "gemini:gemini-3.5-flash-lite");
fillSelect($("gx-cmp-a"), ["gemini"], "gemini:gemini-3.5-flash-lite");
fillSelect($("gx-cmp-b"), ["grok", "gemini"], "grok:grok-4.7");
fillSelect($("gx-dlg-a"), ["gemini", "grok"], "gemini:gemini-3.5-flash-lite");
fillSelect($("gx-dlg-b"), ["gemini", "grok"], "grok:grok-4.7");
fillSelect($("gx-task-model"), ["gemini", "grok"], "gemini:gemini-3.5-flash-lite");
$("gx-persona").replaceChildren(...PERSONAS.map(([id, name]) => { const o = h("option", "", name); o.value = id; return o; }));
if (PERSONAS.some((p) => p[0] === prefs.persona)) $("gx-persona").value = prefs.persona;
if ([...$("gx-temp").options].some((o) => o.value === prefs.temp)) $("gx-temp").value = prefs.temp;
if ([...$("gx-len").options].some((o) => o.value === prefs.len)) $("gx-len").value = prefs.len;
["gx-persona", "gx-temp", "gx-len"].forEach((id) => $(id).addEventListener("change", savePrefs));
$("gx-export").addEventListener("click", exportChat);
setupMic();
setMode("chat");

let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
onAuthStateChanged(getAuth(app), async (u) => {
  if (u && !user) { user = u; db = getFirestore(app, "default"); openFromUrl(); await loadModels(); migrateLocalKey(); }
});

// Local preview hook (not used in production).
if (window.__gxMock) window.__gxMock({ bubble, setMode, md, $ });
