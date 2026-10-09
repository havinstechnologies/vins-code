// Jupyter notebook AI helper. Uses Code Init's authenticated Gemini Worker; the provider key
// stays server-side and the browser only sends the user's Firebase ID token.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

const GEMINI_API = "https://codeinit-genai.cloudgcp08.workers.dev";
const SYSTEM_BASE = "You are Code Init's Jupyter notebook helper. Help with Python, data science, notebook errors, outputs, and clear learning explanations. Be concise and practical. Never claim you ran code or saw notebook content that the user did not provide.";
const STORE = "ci-jupyter-helper-model";
const MAX_HISTORY = 16;
// Both Workers reject a message over 8000 chars and a conversation over 60000, so the
// notebook context is trimmed to fit rather than being rejected at the edge.
const MAX_MESSAGE_CHARS = 7800;
const MAX_TOTAL_CHARS = 55000;
const MODEL_LABELS = {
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
const CODEINIT_TAG = /^\s*#\s*@codeinit\b(?:\s+ask)?\s*:?\s*(.*?)\s*$/i;
const DEFAULT_TAG_PROMPT = "Explain this code, identify any problem, and suggest the next useful step.";
const MAX_TAG_QUEUE = 10;
const MAX_HANDLED_EXECUTIONS = 200;

const $ = (id) => document.getElementById(id);
const els = {
  panel: $("jh-panel"), toggle: $("jh-toggle"), close: $("jh-close"), status: $("jh-status"),
  model: $("jh-model"), log: $("jh-log"), empty: $("jh-empty"),
  form: $("jh-form"), prompt: $("jh-prompt"), send: $("jh-send"), selection: $("jh-selection"),
  clear: $("jh-clear"), frame: $("lab-frame"),
  alert: $("jh-alert"), alertText: $("jh-alert-text"), alertAsk: $("jh-alert-ask"),
};

let user = null;
let busy = false;
let history = [];
const gemini = { available: false, models: [], left: null, limit: null };
const pendingTaggedCells = [];
const handledExecutions = new Set();
const tagKernelConnections = new Map();
let drainingTags = false;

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

// A tag is active only when it is the first non-empty line, which avoids triggering on a tag-like
// comment later in ordinary code. The tag line itself is never sent as executable code.
export function parseCodeinitTag(source) {
  const lines = String(source || "").replace(/\r\n?/g, "\n").split("\n");
  const index = lines.findIndex((line) => line.trim());
  if (index < 0) return null;
  const match = lines[index].match(CODEINIT_TAG);
  if (!match) return null;
  lines.splice(index, 1);
  return {
    prompt: match[1]?.trim() || DEFAULT_TAG_PROMPT,
    code: lines.join("\n").trim().slice(0, MAX_MESSAGE_CHARS - 500),
  };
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
  els.model.replaceChildren();
  for (const id of gemini.models) {
    const option = document.createElement("option");
    option.value = id;
    option.textContent = MODEL_LABELS[id] || id;
    els.model.append(option);
  }
  const saved = preferred || localStorage.getItem(STORE) || "";
  const options = [...els.model.options].map((option) => option.value);
  els.model.value = options.includes(saved) ? saved : options[0] || "";
  els.model.disabled = !gemini.available || !options.length || busy;
  els.send.disabled = !user || !gemini.available || !els.model.value || busy;
  showQuota();
}

function showQuota() {
  if (!gemini.available) {
    setStatus("Gemini is not available right now.", "error");
    return;
  }
  const quota = typeof gemini.left === "number" ? ` · ${gemini.left}${gemini.limit ? `/${gemini.limit}` : ""} requests left` : "";
  setStatus(`Gemini ready${quota}`, "ready");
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

async function loadModels() {
  setStatus("Connecting to AI…");
  const provider = (await authedJson(`${GEMINI_API}/models`)).providers?.gemini;
  gemini.available = Boolean(provider?.available);
  gemini.models = provider?.models || [];
  gemini.left = provider?.left;
  gemini.limit = provider?.dailyLimit;
  refreshModels();
  if (!gemini.available || !gemini.models.length) {
    setStatus("Gemini is not set up yet.", "error");
    els.send.disabled = true;
  } else {
    drainTaggedCells();
  }
}

async function askGemini(model, messages) {
  const data = await authedJson(`${GEMINI_API}/chat`, {
    method: "POST",
    body: JSON.stringify({ provider: "gemini", model, system: SYSTEM, messages, maxTokens: 1024, temperature: 0.2 }),
  });
  gemini.left = data.left;
  if (typeof data.text !== "string" || !data.text.trim()) throw new Error("Gemini returned an empty answer.");
  return data.text.trim();
}

async function submitQuestion(text, options = {}) {
  if (busy || !text.trim() || !gemini.available) return false;
  const question = redactSecrets(text.trim());
  // Manual questions read the current notebook; tagged executions provide the exact cell that ran.
  const context = options.context || notebookContext(els.frame.contentDocument);
  history.push({ role: "user", content: question });
  history = history.slice(-MAX_HISTORY);
  const outbound = withContext(history, context.block);
  addMessage("user", question, options.label, context.seen);
  dismissAlert();
  if (!options.tagged) {
    els.prompt.value = "";
    els.prompt.style.height = "";
  }
  busy = true;
  els.model.disabled = true;
  els.send.disabled = true;
  setStatus(options.tagged ? "Code tag found — AI is thinking…" : "AI is thinking…");
  const thinking = addMessage("assistant", "Thinking…", "AI helper");
  thinking.classList.add("jh-thinking");

  try {
    const model = els.model.value;
    const answer = await askGemini(model, outbound);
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
    refreshModels(els.model.value);
    if (!options.tagged) els.prompt.focus();
    if (pendingTaggedCells.length) queueMicrotask(drainTaggedCells);
  }
  return true;
}

function enqueueTaggedCell(tagged) {
  if (pendingTaggedCells.length >= MAX_TAG_QUEUE) pendingTaggedCells.shift();
  pendingTaggedCells.push(tagged);
  setOpen(true, false);
  drainTaggedCells();
}

async function drainTaggedCells() {
  if (drainingTags || busy || !user || !gemini.available || !els.model.value) return;
  drainingTags = true;
  try {
    while (pendingTaggedCells.length && !busy && gemini.available) {
      const tagged = pendingTaggedCells.shift();
      const safeCode = redactSecrets(tagged.code);
      const block = safeCode ? `Tagged cell that just ran:
\`\`\`python
${safeCode}
\`\`\`` : "";
      await submitQuestion(tagged.prompt, {
        tagged: true,
        label: "Code tag",
        context: { block, seen: safeCode ? ["tagged cell"] : [], error: null },
      });
    }
  } finally {
    drainingTags = false;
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

// ---------- keyless AI inside the notebook ----------
// The shim is loaded straight into the kernel with a silent execute, so the learner never sees
// a bootstrap cell. Only their own short-lived login token travels; the Gemini key stays in the
// Worker, out of the browser's reach.
let shimSource = "";
let kernelReady = "";

export function buildKernelBootstrap(source, token) {
  // base64 keeps the module source safe from any quoting surprises.
  const encoded = btoa(unescape(encodeURIComponent(source)));
  return [
    "import base64 as _b64, sys as _sys, types as _types",
    `_src = _b64.b64decode("${encoded}").decode("utf-8")`,
    '_mod = _types.ModuleType("codeinit_ai")',
    '_mod.__file__ = "codeinit_ai.py"',
    'exec(compile(_src, "codeinit_ai.py", "exec"), _mod.__dict__)',
    '_sys.modules["codeinit_ai"] = _mod',
    `_mod.connect(${JSON.stringify(token)})`,
    "del _b64, _sys, _types, _src, _mod",
  ].join("\n");
}

function liteApp() {
  try { return els.frame.contentWindow?.jupyterapp || null; } catch { return null; }
}

export function handleKernelMessage(message) {
  const type = message?.header?.msg_type || message?.msg_type;
  if (type !== "execute_input") return false;
  const tagged = parseCodeinitTag(message?.content?.code);
  if (!tagged) return false;

  // A kernel can surface the same message through more than one listener. Deduplicate that single
  // execution, but allow the learner to deliberately run the same tagged cell again.
  const executionId = message?.parent_header?.msg_id || message?.header?.msg_id;
  if (executionId && handledExecutions.has(executionId)) return false;
  if (executionId) {
    handledExecutions.add(executionId);
    if (handledExecutions.size > MAX_HANDLED_EXECUTIONS) {
      handledExecutions.delete(handledExecutions.values().next().value);
    }
  }
  enqueueTaggedCell(tagged);
  return true;
}

function attachKernelTagWatcher(connection, kernelId) {
  if (!connection?.iopubMessage?.connect || tagKernelConnections.has(kernelId)) return;
  connection.iopubMessage.connect((_sender, message) => handleKernelMessage(message));
  tagKernelConnections.set(kernelId, connection);
}

// Run code on the learner's kernel without adding a cell or any output.
async function runSilently(code) {
  const app = liteApp();
  const kernels = app?.serviceManager?.kernels;
  if (!kernels) return false;
  const models = [];
  for (const model of kernels.running?.() || []) models.push(model);
  if (!models.length) return false;
  const connection = kernels.connectTo({ model: models[0] });
  attachKernelTagWatcher(connection, models[0].id);
  const future = connection.requestExecute({ code, silent: true, store_history: false, stop_on_error: false });
  await future.done;
  return models[0].id;
}

async function connectNotebookAI() {
  if (!user) return false;
  try {
    if (!shimSource) {
      const res = await fetch(new URL("./codeinit_ai.py", import.meta.url));
      if (!res.ok) throw new Error("shim");
      shimSource = await res.text();
    }
    const token = await user.getIdToken();
    const kernelId = await runSilently(buildKernelBootstrap(shimSource, token));
    if (!kernelId) return false;
    kernelReady = kernelId;
    return true;
  } catch {
    return false;
  }
}

// Connect when a kernel appears, and refresh before the hour-long token expires.
function watchKernels() {
  const attempt = () => { connectNotebookAI().catch(() => {}); };
  const kernels = liteApp()?.serviceManager?.kernels;
  kernels?.runningChanged?.connect?.(() => {
    const running = [...(kernels.running?.() || [])];
    if (running.length && running[0].id !== kernelReady) attempt();
  });
  attempt();
  setInterval(attempt, 30 * 60 * 1000);
}

els.alertAsk.addEventListener("click", () => {
  setOpen(true, false);
  els.prompt.value = "Fix the error in my notebook. Explain the cause in one or two sentences, then give the corrected cell.";
  els.form.requestSubmit();
});
els.toggle.addEventListener("click", () => setOpen(els.panel.hidden));
els.close.addEventListener("click", () => setOpen(false));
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
    loadModels().catch((error) => setStatus(error.message || "Could not load the AI models.", "error"));
    watchKernels();
  });
}
