// Jupyter notebook AI helper. Uses Code Init's authenticated Cloudflare Workers AI and Gemini
// Workers; provider keys stay server-side and the browser only sends the user's Firebase ID token.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

const CLOUDFLARE_API = "https://freellm-codeinti.cloudgcp08.workers.dev";
const GEMINI_API = "https://codeinit-genai.cloudgcp08.workers.dev";
const SYSTEM = `You are Code Init's Jupyter notebook helper. Help with Python, data science, notebook errors, outputs, and clear learning explanations. Be concise and practical. When code is useful, return a complete runnable code block. Never claim you ran code or saw notebook content that the user did not provide.`;
const STORE = "ci-jupyter-helper-model";
const MAX_HISTORY = 16;
const MODEL_LABELS = {
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast": "Llama 3.3 70B (Cloudflare)",
  "@cf/openai/gpt-oss-120b": "GPT-OSS 120B (Cloudflare)",
  "@cf/openai/gpt-oss-20b": "GPT-OSS 20B (Cloudflare)",
  "@cf/qwen/qwen3-30b-a3b-fp8": "Qwen3 30B (Cloudflare)",
  "gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite",
  "gemini-3.7-flash": "Gemini 3.7 Flash",
  "gemini-3.6-flash": "Gemini 3.6 Flash",
  "gemini-3.5-flash": "Gemini 3.5 Flash",
  "gemini-3.1-flash-lite": "Gemini 3.1 Flash-Lite",
};
const ACTIONS = {
  explain: "Explain this notebook code or output step by step. Point out anything surprising:\n\n",
  debug: "Find the cause of this notebook error and give the smallest working fix:\n\n",
  improve: "Review and improve this notebook code for correctness, clarity, and efficiency:\n\n",
  write: "Write a runnable Jupyter Python cell for this task. Briefly explain how to use it:\n\n",
};

const $ = (id) => document.getElementById(id);
const els = {
  panel: $("jh-panel"), toggle: $("jh-toggle"), close: $("jh-close"), status: $("jh-status"),
  provider: $("jh-provider"), model: $("jh-model"), log: $("jh-log"), empty: $("jh-empty"),
  form: $("jh-form"), prompt: $("jh-prompt"), send: $("jh-send"), selection: $("jh-selection"),
  clear: $("jh-clear"), frame: $("lab-frame"),
};

let user = null;
let busy = false;
let history = [];
const backends = {
  cloudflare: { available: false, models: [], left: null, limit: null },
  gemini: { available: false, models: [], left: null, limit: null },
};

function setStatus(text, state = "") {
  els.status.textContent = text;
  els.status.dataset.state = state;
}

function setOpen(open, focus = true) {
  els.panel.hidden = !open;
  els.toggle.setAttribute("aria-expanded", String(open));
  if (open && focus) els.prompt.focus();
  else if (!open && focus) els.toggle.focus();
}

function addMessage(role, text, label) {
  els.empty?.remove();
  const row = document.createElement("div");
  row.className = "jh-message";
  row.dataset.role = role;
  const who = document.createElement("span");
  who.className = "jh-who";
  who.textContent = label || (role === "user" ? "You" : role === "error" ? "Error" : "AI helper");
  const body = document.createElement("pre");
  body.className = "jh-bubble";
  body.textContent = text;
  row.append(who, body);
  els.log.append(row);
  els.log.scrollTop = els.log.scrollHeight;
  return row;
}

function selectedNotebookText() {
  try {
    const doc = els.frame.contentDocument;
    const selected = els.frame.contentWindow?.getSelection()?.toString().trim();
    if (selected) return selected;
    const active = doc?.activeElement;
    if (active && typeof active.value === "string" && Number.isInteger(active.selectionStart)) {
      return active.value.slice(active.selectionStart, active.selectionEnd).trim();
    }
  } catch {
    // If a future Jupyter host is cross-origin, selection access is unavailable; manual paste still works.
  }
  return "";
}

function addSelection() {
  const text = selectedNotebookText();
  if (!text) {
    setStatus("Select notebook text first, or paste it below.", "error");
    els.prompt.focus();
    return false;
  }
  const insertion = ["", "", "Notebook selection:", "```", text.slice(0, 6000), "```"].join("\n");
  els.prompt.value = `${els.prompt.value.trimEnd()}${insertion}`.trimStart();
  setStatus("Notebook selection added.", "ready");
  els.prompt.focus();
  return true;
}

function availableBackend() {
  return backends[els.provider.value];
}

function refreshModels(preferred = "") {
  const backend = availableBackend();
  els.model.replaceChildren();
  for (const id of backend?.models || []) {
    const option = document.createElement("option");
    option.value = id;
    option.textContent = MODEL_LABELS[id] || id;
    els.model.append(option);
  }
  const saved = preferred || localStorage.getItem(STORE) || "";
  const options = [...els.model.options].map((option) => option.value);
  els.model.value = options.includes(saved) ? saved : options[0] || "";
  els.model.disabled = !backend?.available || !options.length || busy;
  els.send.disabled = !user || !backend?.available || !els.model.value || busy;
  showQuota();
}

function showQuota() {
  const backend = availableBackend();
  if (!backend?.available) {
    setStatus(`${els.provider.selectedOptions[0]?.textContent || "This backend"} is not available.`, "error");
    return;
  }
  const quota = typeof backend.left === "number" ? ` · ${backend.left}${backend.limit ? `/${backend.limit}` : ""} requests left` : "";
  setStatus(`${els.provider.value === "gemini" ? "Gemini" : "Cloudflare AI"} ready${quota}`, "ready");
}

async function authedJson(url, options = {}) {
  const token = await user.getIdToken();
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: { Authorization: `Bearer ${token}`, ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
    });
  } catch {
    throw new Error("Could not reach the Code Init AI service.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || data.error || `AI service error ${response.status}.`);
  return data;
}

async function loadBackends() {
  setStatus("Connecting to AI…");
  const [cloudResult, geminiResult] = await Promise.allSettled([
    authedJson(`${CLOUDFLARE_API}/providers`),
    authedJson(`${GEMINI_API}/models`),
  ]);

  if (cloudResult.status === "fulfilled") {
    const data = cloudResult.value;
    const provider = data.providers?.find((item) => item.id === "cloudflare-workers-ai");
    backends.cloudflare = {
      available: Boolean(provider?.enabled),
      models: (provider?.models || []).map((model) => model.id),
      left: data.left,
      limit: data.dailyLimit,
    };
  }
  if (geminiResult.status === "fulfilled") {
    const provider = geminiResult.value.providers?.gemini;
    backends.gemini = {
      available: Boolean(provider?.available),
      models: provider?.models || [],
      left: provider?.left,
      limit: provider?.dailyLimit,
    };
  }

  const available = Object.entries(backends).filter(([, value]) => value.available && value.models.length).map(([key]) => key);
  for (const option of els.provider.options) option.disabled = !backends[option.value].available;
  if (!available.includes(els.provider.value)) els.provider.value = available[0] || "cloudflare";
  els.provider.disabled = available.length < 2;
  refreshModels();
  if (!available.length) {
    setStatus("No AI backend is available right now.", "error");
    els.send.disabled = true;
  }
}

async function askCloudflare(model, messages) {
  const data = await authedJson(`${CLOUDFLARE_API}/chat`, {
    method: "POST",
    body: JSON.stringify({
      provider: "cloudflare-workers-ai", model,
      messages: [{ role: "system", content: SYSTEM }, ...messages],
      max_tokens: 1024, temperature: 0.2,
    }),
  });
  if (!(data.status >= 200 && data.status < 300)) {
    throw new Error(data.response?.error?.message || `Cloudflare model error ${data.status || ""}.`.trim());
  }
  backends.cloudflare.left = data.left;
  const text = data.response?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new Error("Cloudflare AI returned an empty answer.");
  return text.trim();
}

async function askGemini(model, messages) {
  const data = await authedJson(`${GEMINI_API}/chat`, {
    method: "POST",
    body: JSON.stringify({ provider: "gemini", model, system: SYSTEM, messages, maxTokens: 1024, temperature: 0.2 }),
  });
  backends.gemini.left = data.left;
  if (typeof data.text !== "string" || !data.text.trim()) throw new Error("Gemini returned an empty answer.");
  return data.text.trim();
}

async function submitQuestion(text) {
  if (busy || !text.trim() || !availableBackend()?.available) return;
  const question = text.trim();
  history.push({ role: "user", content: question });
  history = history.slice(-MAX_HISTORY);
  addMessage("user", question);
  els.prompt.value = "";
  busy = true;
  els.provider.disabled = true;
  els.model.disabled = true;
  els.send.disabled = true;
  setStatus("AI is thinking…");
  const thinking = addMessage("assistant", "Thinking…", "AI helper");
  thinking.classList.add("jh-thinking");

  try {
    const model = els.model.value;
    const answer = els.provider.value === "gemini"
      ? await askGemini(model, history)
      : await askCloudflare(model, history);
    thinking.remove();
    history.push({ role: "assistant", content: answer });
    history = history.slice(-MAX_HISTORY);
    addMessage("assistant", answer, MODEL_LABELS[model] || "AI helper");
  } catch (error) {
    thinking.remove();
    history.pop();
    addMessage("error", error.message || "The AI could not answer.");
  } finally {
    busy = false;
    els.provider.disabled = Object.values(backends).filter((item) => item.available).length < 2;
    refreshModels(els.model.value);
    els.prompt.focus();
  }
}

els.toggle.addEventListener("click", () => setOpen(els.panel.hidden));
els.close.addEventListener("click", () => setOpen(false));
els.provider.addEventListener("change", () => refreshModels());
els.model.addEventListener("change", () => { localStorage.setItem(STORE, els.model.value); showQuota(); });
els.selection.addEventListener("click", addSelection);
els.clear.addEventListener("click", () => {
  history = [];
  els.log.replaceChildren();
  const empty = document.createElement("div");
  empty.className = "jh-empty";
  empty.id = "jh-empty";
  const title = document.createElement("strong");
  title.textContent = "New notebook chat";
  const note = document.createElement("span");
  note.textContent = "Ask a question or add selected notebook text.";
  empty.append(title, note);
  els.log.append(empty);
  els.prompt.focus();
});
document.querySelectorAll("[data-jh-action]").forEach((button) => button.addEventListener("click", () => {
  const selected = selectedNotebookText();
  els.prompt.value = ACTIONS[button.dataset.jhAction] + (selected ? `\`\`\`\n${selected.slice(0, 6000)}\n\`\`\`` : "");
  setOpen(true);
}));
els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  submitQuestion(els.prompt.value);
});
els.prompt.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    els.form.requestSubmit();
  }
});

authInit();
function authInit() {
  const firebaseConfig = {
    apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
    authDomain: "codeinit-bf520.firebaseapp.com",
    projectId: "codeinit-bf520",
    storageBucket: "codeinit-bf520.firebasestorage.app",
    messagingSenderId: "85108962011",
    appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
    measurementId: "G-MQR44G1QYQ",
  };
  let app;
  try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
  onAuthStateChanged(getAuth(app), (nextUser) => {
    if (!nextUser || user?.uid === nextUser.uid) return;
    user = nextUser;
    loadBackends().catch((error) => setStatus(error.message || "Could not load AI backends.", "error"));
  });
}
