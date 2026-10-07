// Gen AI Playground front end. Talks to the codeinit-genai Cloudflare Worker with the user's Firebase ID token.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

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
const LABEL = { "gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite", "gemini-3.8-flash": "Gemini 3.8 Flash", "grok-4.7": "Grok 4.7" };
// Each option is "provider:model".
const OPTIONS = [["gemini", "gemini-3.5-flash-lite"], ["gemini", "gemini-3.8-flash"], ["grok", "grok-4.7"]];

const $ = (id) => document.getElementById(id);
const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

let user = null;
let mode = "chat";
let grok = { hasKey: false, last4: "" };   // the key itself stays on the server
let system = localStorage.getItem(SYS_STORE) || "";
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
  sel.replaceChildren(...OPTIONS.filter(([p]) => providers.includes(p)).map(([p, m]) => {
    const o = h("option", "", LABEL[m] || m);
    o.value = `${p}:${m}`;
    return o;
  }));
  if (value) sel.value = value;
};
const parse = (v) => { const [provider, model] = v.split(":"); return { provider, model }; };

function bubble(log, role, text, meta) {
  const row = h("div", `gx-msg gx-${role}`);
  if (meta?.provider) row.dataset.provider = meta.provider;
  const who = h("div", "gx-who", role === "user" ? "You" : (meta?.label || "AI"));
  const body = h("div", "gx-text");
  if (role === "user") body.textContent = text; else body.innerHTML = md(text);
  row.append(who, body);
  if (role !== "user" && meta?.copy !== false) {
    const copy = h("button", "gx-copy", "Copy");
    copy.type = "button";
    copy.addEventListener("click", () => navigator.clipboard?.writeText(text).then(() => { copy.textContent = "Copied"; setTimeout(() => { copy.textContent = "Copy"; }, 1200); }));
    row.append(copy);
  }
  log.append(row);
  log.scrollTop = log.scrollHeight;
  return row;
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
async function call(provider, model, messages) {
  if (!user) throw new Error("Please sign in again.");
  if (provider === "grok" && !grok.hasKey) { const e = new Error("Add your Grok (xAI) API key in Settings to use Grok."); e.needsKey = true; throw e; }
  const token = await user.getIdToken();
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
  const res = await fetch(`${API}/chat`, { method: "POST", headers, body: JSON.stringify({ provider, model, system: system || undefined, messages }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.error || "Something went wrong.");
    e.needsKey = provider === "grok" && (res.status === 401 || data.needsKey);
    if (data.needsKey) setGrok({ hasKey: false });
    throw e;
  }
  if (typeof data.left === "number") setQuota(data.left);
  return data.text;
}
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
  const { provider, model } = parse($("gx-chat-model").value);
  bubble(log, "user", text);
  history.chat.push({ role: "user", content: text });
  const wait = thinking(log, LABEL[model], provider);
  try {
    const answer = await call(provider, model, history.chat);
    wait.remove();
    history.chat.push({ role: "assistant", content: answer });
    bubble(log, "assistant", answer, { label: LABEL[model], provider });
  } catch (e) {
    wait.remove();
    history.chat.pop();
    errorBubble(log, e.message, e.needsKey ? keyAction : null);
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
      const answer = await call(provider, model, history[k]);
      wait.remove();
      history[k].push({ role: "assistant", content: answer });
      bubble(log, "assistant", answer, { label: LABEL[model], provider });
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
      const savedSystem = system;
      let answer;
      try {
        system = role(me, other);
        answer = await call(who.provider, who.model, msgs);
      } finally { system = savedSystem; wait.remove(); }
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

// ---------- wiring ----------
const PLACEHOLDER = { chat: "Message the AI…", compare: "Ask both AIs the same question…", dialogue: "Give the two AIs a topic to discuss…" };
function setMode(m) {
  mode = m;
  document.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.mode === m)));
  document.querySelectorAll("[data-panel]").forEach((p) => { p.hidden = p.dataset.panel !== m; });
  $("gx-text").placeholder = PLACEHOLDER[m];
  showEmpty();
}
function showEmpty() {
  emptyState($("gx-chat-log"), "Chat with Gemini or Grok", ["Explain RAG in simple words", "Write a Python function to reverse a string", "What is an AI agent?"]);
  emptyState($("gx-cmp-log-a"), "Same question, two AIs", ["Explain embeddings in 3 sentences", "Best way to learn Python fast?"]);
  emptyState($("gx-cmp-log-b"), "Answers appear side by side", []);
  emptyState($("gx-dlg-log"), "Two AIs discuss a topic in turns", ["Will AI agents replace software engineers?", "Python vs JavaScript for beginners", "Is RAG better than fine-tuning?"]);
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
    else await runDialogue(text);
  } finally { busy = false; $("gx-send").disabled = false; $("gx-text").focus(); }
});
$("gx-text").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("gx-form").requestSubmit(); } });
$("gx-text").addEventListener("input", autosize);
document.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
$("gx-dlg-stop").addEventListener("click", () => { stopDialogue = true; });
$("gx-clear").addEventListener("click", () => {
  history.chat = []; history.a = []; history.b = [];
  ["gx-chat-log", "gx-cmp-log-a", "gx-cmp-log-b", "gx-dlg-log"].forEach((id) => $(id).replaceChildren());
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
setMode("chat");

let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
onAuthStateChanged(getAuth(app), async (u) => { if (u && !user) { user = u; await loadModels(); migrateLocalKey(); } });

// Local preview hook (not used in production).
if (window.__gxMock) window.__gxMock({ bubble, setMode, md, $ });
