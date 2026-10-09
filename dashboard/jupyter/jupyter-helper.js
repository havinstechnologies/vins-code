// Jupyter notebook AI helper. Uses Code Init's authenticated Cloudflare Workers AI and Gemini
// Workers; provider keys stay server-side and the browser only sends the user's Firebase ID token.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

const CLOUDFLARE_API = "https://freellm-codeinti.cloudgcp08.workers.dev";
const GEMINI_API = "https://codeinit-genai.cloudgcp08.workers.dev";
const SYSTEM_BASE = "You are Code Init's Jupyter notebook helper. Help with Python, data science, notebook errors, outputs, and clear learning explanations. Be concise and practical. Never claim you ran code or saw notebook content that the user did not provide.";
const STORE = "ci-jupyter-helper-model";
const MAX_HISTORY = 16;
// Both Workers reject a message over 8000 chars and a conversation over 60000, so the
// notebook context is trimmed to fit rather than being rejected at the edge.
const MAX_MESSAGE_CHARS = 7800;
const MAX_TOTAL_CHARS = 55000;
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
const ACTION_HINT = "If you give code, put it in one fenced ```python block so it can be inserted into a cell.";
const SYSTEM = `${SYSTEM_BASE} ${ACTION_HINT}`;
const CODE_FENCE = /```[\w+-]*\n([\s\S]*?)```/g;
const MOTION_MS = 220;
// What the helper reads off the notebook, and how much of it travels with a question.
const MAX_CELL_CHARS = 2500;
const MAX_ERROR_CHARS = 2500;
const ERROR_TEXT = /Traceback \(most recent call last\)|^\s*[A-Za-z_]*(Error|Exception|Warning)\b.*:/m;
const ERROR_MIME = /stderr|error/;
const WATCH_DEBOUNCE_MS = 400;

const $ = (id) => document.getElementById(id);
const els = {
  panel: $("jh-panel"), toggle: $("jh-toggle"), close: $("jh-close"), status: $("jh-status"),
  provider: $("jh-provider"), model: $("jh-model"), log: $("jh-log"), empty: $("jh-empty"),
  form: $("jh-form"), prompt: $("jh-prompt"), send: $("jh-send"), selection: $("jh-selection"),
  clear: $("jh-clear"), frame: $("lab-frame"),
  alert: $("jh-alert"), alertText: $("jh-alert-text"), alertAsk: $("jh-alert-ask"), connect: $("jh-connect"),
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

const nextFrame = (fn) => (typeof requestAnimationFrame === "function" ? requestAnimationFrame(fn) : setTimeout(fn, 0));
const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const scrollLogToEnd = () => {
  if (typeof els.log.scrollTo === "function" && !reducedMotion()) {
    els.log.scrollTo({ top: els.log.scrollHeight, behavior: "smooth" });
  } else {
    els.log.scrollTop = els.log.scrollHeight;
  }
};

// The panel slides in and out; `hidden` is only applied once the exit animation is done
// so the transition can play while it is still in the layout.
let closeTimer = 0;
function setOpen(open, focus = true) {
  clearTimeout(closeTimer);
  els.toggle.setAttribute("aria-expanded", String(open));
  if (open) {
    els.panel.hidden = false;
    nextFrame(() => els.panel.classList.add("jh-open"));
    if (focus) els.prompt.focus();
    return;
  }
  els.panel.classList.remove("jh-open");
  const finish = () => { els.panel.hidden = true; };
  if (reducedMotion()) finish();
  else closeTimer = setTimeout(finish, MOTION_MS);
  if (focus) els.toggle.focus();
}

// Pull fenced code out of an answer so it can go straight into a notebook cell.
export function codeFromAnswer(text) {
  const blocks = [...String(text).matchAll(CODE_FENCE)].map((m) => m[1].replace(/\s+$/, ""));
  return blocks.filter(Boolean).join("\n\n");
}

// The notebook cell the learner is editing: the focused editor, else the active cell.
function notebookEditor() {
  const doc = els.frame.contentDocument;
  if (!doc) return null;
  const active = doc.activeElement;
  if (active?.classList?.contains?.("cm-content")) return active;
  return doc.querySelector(".jp-mod-active .cm-content, .jp-mod-selected .cm-content, .cm-content") || null;
}

// CodeMirror (JupyterLite's editor) owns its DOM, so we hand it a paste event instead of
// writing text in directly. Falls back to insertText, then to the system clipboard.
export async function insertIntoNotebook(code) {
  if (!code) return "empty";
  const editor = notebookEditor();
  if (editor) {
    editor.focus();
    try {
      if (typeof DataTransfer === "function" && typeof ClipboardEvent === "function") {
        const data = new DataTransfer();
        data.setData("text/plain", code);
        const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
        // CodeMirror calls preventDefault() when it handles the paste.
        if (editor.dispatchEvent(event) === false) return "inserted";
      }
    } catch { /* fall through to the next strategy */ }
    try {
      const doc = els.frame.contentDocument;
      if (doc?.execCommand?.("insertText", false, code)) return "inserted";
    } catch { /* fall through to the clipboard */ }
  }
  try {
    await navigator.clipboard.writeText(code);
    return "copied";
  } catch {
    return "failed";
  }
}

const INSERT_FEEDBACK = {
  inserted: ["Inserted into the notebook cell.", "ready"],
  copied: ["Copied — click the cell and press ⌘/Ctrl + V.", ""],
  empty: ["That answer has no code block.", "error"],
  failed: ["Could not reach the notebook cell. Copy the code manually.", "error"],
};

function addMessage(role, text, label, seen = []) {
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

  if (seen.length) {
    const note = document.createElement("span");
    note.className = "jh-context-note";
    note.textContent = `read from the notebook: ${seen.join(" · ")}`;
    row.append(note);
  }

  if (role === "assistant") {
    const code = codeFromAnswer(text);
    const actions = document.createElement("div");
    actions.className = "jh-actions";
    if (code) {
      const insert = document.createElement("button");
      insert.type = "button";
      insert.className = "jh-insert";
      insert.textContent = "Insert into notebook";
      insert.addEventListener("click", async () => {
        insert.disabled = true;
        const [message, state] = INSERT_FEEDBACK[await insertIntoNotebook(code)];
        setStatus(message, state);
        insert.disabled = false;
      });
      actions.append(insert);
    }
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "jh-copy";
    copy.textContent = code ? "Copy code" : "Copy";
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(code || text);
        copy.textContent = "Copied";
        setTimeout(() => { copy.textContent = code ? "Copy code" : "Copy"; }, 1200);
      } catch {
        setStatus("Could not copy to the clipboard.", "error");
      }
    });
    actions.append(copy);
    row.append(actions);
  }

  els.log.append(row);
  nextFrame(() => row.classList.add("jh-in"));
  scrollLogToEnd();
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

// Attach the notebook context to the newest question only, inside the Worker's size limits.
// Older turns stay context-free so a stale error can't confuse the next answer.
export function withContext(turns, block) {
  const messages = turns.map((m) => ({ role: m.role, content: m.content }));
  const last = messages.at(-1);
  if (last) {
    if (block) {
      const room = MAX_MESSAGE_CHARS - last.content.length - 2;
      if (room > 200) last.content = `${last.content}\n\n${block.slice(0, room)}`;
    }
    if (last.content.length > MAX_MESSAGE_CHARS) last.content = last.content.slice(0, MAX_MESSAGE_CHARS);
  }
  let total = messages.reduce((n, m) => n + m.content.length, 0);
  while (messages.length > 1 && total > MAX_TOTAL_CHARS) total -= messages.shift().content.length;
  // Gemini expects the exchange to open with the user.
  while (messages.length > 1 && messages[0].role !== "user") messages.shift();
  return messages;
}

// Anything that looks like a pasted credential is masked before it reaches a model,
// so a key typed into a notebook never leaves the browser.
const SECRET_PATTERNS = [
  /((?:api[_-]?key|secret|token|password|authorization)\s*[=:]\s*)(['"])([^'"]{4,})\2/gi,
  /\b(AIza[0-9A-Za-z_-]{10,})\b/g,
  /\b((?:sk|pk|rk)-[0-9A-Za-z_-]{12,})\b/g,
  /\b(gh[pousr]_[0-9A-Za-z]{20,})\b/g,
  /\b(hf_[0-9A-Za-z]{20,})\b/g,
];

export function redactSecrets(text) {
  let out = String(text);
  out = out.replace(SECRET_PATTERNS[0], (_m, lead, quote) => `${lead}${quote}<hidden>${quote}`);
  for (const pattern of SECRET_PATTERNS.slice(1)) out = out.replace(pattern, "<hidden>");
  return out;
}

// ---------- reading the notebook ----------
const nodeText = (node) => (node?.innerText || node?.textContent || "").trim();

// The code in the cell the learner is working in.
export function activeCellCode(doc) {
  if (!doc) return "";
  const focused = doc.activeElement?.classList?.contains?.("cm-content") ? doc.activeElement : null;
  const editor = focused || doc.querySelector(".jp-mod-active .cm-content, .jp-mod-selected .cm-content, .cm-content");
  return nodeText(editor).slice(0, MAX_CELL_CHARS);
}

// The newest error visible in the notebook, with the code that produced it.
export function findError(doc) {
  if (!doc) return null;
  const outputs = [...(doc.querySelectorAll(".jp-OutputArea-output") || [])];
  for (let i = outputs.length - 1; i >= 0; i -= 1) {
    const node = outputs[i];
    const text = nodeText(node);
    if (!text) continue;
    const mime = node.getAttribute?.("data-mime-type") || "";
    if (!(ERROR_MIME.test(mime) || ERROR_TEXT.test(text))) continue;
    const cell = node.closest?.(".jp-CodeCell, .jp-Cell");
    return { text: text.slice(0, MAX_ERROR_CHARS), code: nodeText(cell?.querySelector?.(".cm-content")).slice(0, MAX_CELL_CHARS) };
  }
  return null;
}

// Everything the helper can see right now, as a prompt block plus a short label for the UI.
export function notebookContext(doc) {
  const error = findError(doc);
  const cell = redactSecrets(activeCellCode(doc));
  const parts = [];
  const seen = [];
  if (cell) {
    parts.push(`Cell I am editing:\n\`\`\`python\n${cell}\n\`\`\``);
    seen.push("active cell");
  }
  if (error) {
    const failing = redactSecrets(error.code);
    if (failing && failing !== cell) parts.push(`The cell that failed:\n\`\`\`python\n${failing}\n\`\`\``);
    parts.push(`Error shown in the notebook:\n\`\`\`\n${redactSecrets(error.text)}\n\`\`\``);
    seen.push("error on screen");
  }
  return { block: parts.join("\n\n"), seen, error };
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
  const question = redactSecrets(text.trim());
  // The helper reads the notebook itself, so an error never has to be pasted by hand.
  const context = notebookContext(els.frame.contentDocument);
  history.push({ role: "user", content: question });
  history = history.slice(-MAX_HISTORY);
  const outbound = withContext(history, context.block);
  addMessage("user", question, undefined, context.seen);
  dismissAlert();
  els.prompt.value = "";
  els.prompt.style.height = "";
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
      ? await askGemini(model, outbound)
      : await askCloudflare(model, outbound);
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

// ---------- watching the notebook for errors ----------
let lastErrorSeen = "";

function dismissAlert() {
  els.alert.hidden = true;
  els.alert.classList.remove("jh-in");
  delete els.toggle.dataset.alert;
}

function showAlert(error) {
  const firstLine = error.text.split("\n").filter(Boolean).at(-1) || "An error appeared in your notebook.";
  els.alertText.textContent = firstLine.slice(0, 140);
  els.alert.hidden = false;
  nextFrame(() => els.alert.classList.add("jh-in"));
  // A dot on the toolbar button so it is noticeable while the panel is closed.
  if (els.panel.hidden) els.toggle.dataset.alert = "true";
}

// JupyterLite renders tracebacks into the DOM, so a DOM observer is enough to notice them.
export function watchNotebook() {
  const doc = els.frame.contentDocument;
  if (!doc?.body || typeof MutationObserver !== "function") return false;
  let timer = 0;
  const check = () => {
    const error = findError(doc);
    if (!error) { lastErrorSeen = ""; return; }
    if (error.text === lastErrorSeen) return;
    lastErrorSeen = error.text;
    showAlert(error);
  };
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(check, WATCH_DEBOUNCE_MS);
  }).observe(doc.body, { childList: true, subtree: true });
  check();
  return true;
}

// "Connect AI": gives notebook code AI access with no API key. The learner's own short-lived
// Code Init token goes into the cell; the Gemini key stays in the Worker, out of the browser's reach.
export function connectSnippet(origin, token) {
  return [
    "# Code Init AI for notebooks - no API key needed.",
    "from pyodide.http import open_url",
    `open("codeinit_ai.py", "w").write(open_url("${origin}/dashboard/jupyter/codeinit_ai.py").read())`,
    `import codeinit_ai; codeinit_ai.connect("${token}")`,
    "",
    "# Now this works, and the api_key you pass is ignored:",
    "# from google import genai",
    '# client = genai.Client(api_key="null")',
    '# print(client.models.generate_content(model="gemini-3.5-flash", contents="what is multicloud devops").text)',
  ].join("\n");
}

els.connect.addEventListener("click", async () => {
  if (!user) { setStatus("Please sign in again.", "error"); return; }
  els.connect.disabled = true;
  try {
    const token = await user.getIdToken();
    const origin = typeof location === "object" ? location.origin : "";
    const [message, state] = INSERT_FEEDBACK[await insertIntoNotebook(connectSnippet(origin, token))];
    setStatus(message === INSERT_FEEDBACK.inserted[0] ? "Bootstrap added — run that cell, then use genai with no key." : message, state);
  } catch {
    setStatus("Could not set up notebook AI access.", "error");
  } finally {
    els.connect.disabled = false;
  }
});
els.alertAsk.addEventListener("click", () => {
  setOpen(true, false);
  els.prompt.value = "Fix the error in my notebook. Explain the cause in one or two sentences, then give the corrected cell.";
  els.form.requestSubmit();
});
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
els.prompt.addEventListener("input", () => {
  // Grow with the question instead of showing a scrollbar.
  els.prompt.style.height = "auto";
  els.prompt.style.height = `${Math.min(els.prompt.scrollHeight || 0, 180)}px`;
});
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
// JupyterLite loads on its own schedule, so try now and again once the iframe is ready.
if (!watchNotebook()) els.frame.addEventListener("load", () => watchNotebook());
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
