// Tests for dashboard/jupyter/jupyter-helper.js (the Jupyter notebook AI helper).
// Runs the REAL helper module against mocked Worker endpoints, then validates every
// outgoing chat payload with the REAL Gen AI Worker validator.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const { validateChat: validateGemini } = await import(path.join(REPO, "workers/genai/src/index.js"));

let passed = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log("PASS", name); }
  catch (e) { console.log("FAIL", name, "-", e.message); process.exitCode = 1; }
};

// ---------- minimal DOM ----------
class El {
  constructor(tag = "div") {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.dataset = {};
    this.attributes = {};
    this.listeners = {};
    this.style = {};
    this.classList = {
      _s: new Set(),
      add: (...c) => c.forEach((x) => this.classList._s.add(x)),
      remove: (...c) => c.forEach((x) => this.classList._s.delete(x)),
      contains: (c) => this.classList._s.has(c),
    };
    this._text = "";
    this.hidden = false;
    this.disabled = false;
    this.value = "";
    this.parent = null;
  }
  set className(v) { this.classList._s = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get className() { return [...this.classList._s].join(" "); }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  dispatch(type, ev = {}) {
    const event = { preventDefault() {}, stopPropagation() {}, ...ev };
    return Promise.all((this.listeners[type] || []).map((fn) => fn(event)));
  }
  append(...nodes) { nodes.forEach((n) => { n.parent = this; this.children.push(n); }); this._syncSelect(); }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  // Browsers auto-select the first option of a single-select when its options change.
  _syncSelect() {
    if (this.tagName !== "SELECT") return;
    if (!this.children.some((c) => c.value === this.value)) this.value = this.children[0]?.value ?? "";
  }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k]; }
  focus() {}
  requestSubmit() { return this.dispatch("submit"); }
  get options() { return this.children; }
  get selectedOptions() { return this.children.filter((c) => c.value === this.value); }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join("") : this._text; }
  get scrollHeight() { return 100; }
}

const byId = new Map();
const make = (id, tag = "div") => { const el = new El(tag); byId.set(id, el); return el; };
for (const id of ["jh-panel", "jh-toggle", "jh-close", "jh-status", "jh-log", "jh-empty", "jh-prompt", "jh-send", "jh-selection", "jh-clear", "lab-frame", "jh-alert", "jh-alert-text", "jh-alert-ask"]) make(id);
globalThis.location = { origin: "https://codeinit.site" };
make("jh-form", "form");
const model = make("jh-model", "select");
byId.get("jh-panel").hidden = true;
byId.get("jh-alert").hidden = true;
const frame = byId.get("lab-frame");
frame.contentWindow = { getSelection: () => ({ toString: () => "" }) };

const quickButtons = [];

// A stand-in for the CodeMirror cell inside the JupyterLite iframe.
const pastes = [];
const cell = new El("div");
cell.classList.add("cm-content");
cell.textContent = "df = pd.read_csv('data.csv')";
cell.handlesPaste = true;
cell.focused = false;
cell.focus = () => { cell.focused = true; };
cell.dispatchEvent = (event) => {
  if (event.type === "paste") {
    pastes.push(event.clipboardData.getData("text/plain"));
    return !cell.handlesPaste; // CodeMirror calls preventDefault() -> dispatchEvent returns false
  }
  return true;
};

const insertTextCalls = [];
globalThis.document = {
  getElementById: (id) => byId.get(id) || null,
  createElement: (tag) => new El(tag),
  querySelectorAll: (sel) => (sel === "[data-jh-action]" ? quickButtons : []),
};

// A stand-in notebook: one code cell plus whatever outputs a test adds.
const outputs = [];
const notebookCell = new El("div");
notebookCell.classList.add("jp-CodeCell");
notebookCell.querySelector = (sel) => (sel.includes("cm-content") ? cell : null);
const addOutput = (text, mime = "") => {
  const out = new El("div");
  out.classList.add("jp-OutputArea-output");
  out.textContent = text;
  if (mime) out.setAttribute("data-mime-type", mime);
  out.closest = (sel) => (sel.includes("jp-CodeCell") ? notebookCell : null);
  outputs.push(out);
  return out;
};

globalThis.btoa = (str) => Buffer.from(str, "binary").toString("base64");

// A fake JupyterLite app exposing just the kernel API the helper uses.
const executed = [];
let kernelId = "kernel-1";
let runningKernels = () => [{ id: kernelId, name: "python" }];
const runningChanged = { handlers: [], connect(fn) { this.handlers.push(fn); }, fire() { this.handlers.forEach((f) => f()); } };
const iopubSignals = new Map();
const iopubFor = (id) => {
  if (!iopubSignals.has(id)) {
    iopubSignals.set(id, {
      handlers: [],
      connect(fn) { this.handlers.push(fn); },
      fire(message) { this.handlers.forEach((fn) => fn(null, message)); },
    });
  }
  return iopubSignals.get(id);
};
frame.contentWindow.jupyterapp = {
  serviceManager: {
    kernels: {
      running: () => runningKernels(),
      runningChanged,
      connectTo: ({ model }) => ({
        id: model.id,
        iopubMessage: iopubFor(model.id),
        requestExecute: (msg) => { executed.push({ kernel: model.id, ...msg }); return { done: Promise.resolve() }; },
      }),
    },
  },
};

const observers = [];
globalThis.MutationObserver = class {
  constructor(cb) { this.cb = cb; observers.push(this); }
  observe() { this.observing = true; }
  trigger() { this.cb([], this); }
};

const notebookDoc = {
  activeElement: null,
  body: new El("body"),
  querySelector: (sel) => (sel.includes("cm-content") ? cell : null),
  querySelectorAll: (sel) => (sel.includes("jp-OutputArea-output") ? outputs : []),
  execCommand: (name, _show, text) => { insertTextCalls.push({ name, text }); return true; },
};
frame.contentDocument = notebookDoc;

globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
globalThis.matchMedia = () => ({ matches: false });
const clipboard = [];
// Node exposes a getter-only `navigator`, so replace the property descriptor.
Object.defineProperty(globalThis, "navigator", {
  configurable: true,
  value: { clipboard: { writeText: async (text) => { clipboard.push(text); } } },
});
class FakeDataTransfer {
  constructor() { this._d = new Map(); }
  setData(type, value) { this._d.set(type, value); }
  getData(type) { return this._d.get(type) ?? ""; }
}
class FakeClipboardEvent {
  constructor(type, init = {}) { this.type = type; this.clipboardData = init.clipboardData; }
}
globalThis.DataTransfer = FakeDataTransfer;
globalThis.ClipboardEvent = FakeClipboardEvent;
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
};
globalThis.window = globalThis;

// ---------- mocked Worker endpoints ----------
const GEM = "https://codeinit-genai.cloudgcp08.workers.dev";
const calls = [];
let geminiReply = null;

globalThis.fetch = async (url, init = {}) => {
  const body = init.body ? JSON.parse(init.body) : null;
  calls.push({ url, init, body, auth: init.headers?.Authorization });
  const json = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => data });

  if (String(url).endsWith("codeinit_ai.py")) {
    return { ok: true, status: 200, text: async () => fs.readFileSync(path.join(REPO, "dashboard/jupyter/codeinit_ai.py"), "utf8") };
  }
  if (url === `${GEM}/models`) {
    return json({ providers: {
      gemini: { models: ["gemini-3.5-flash-lite", "gemini-3.7-flash"], default: "gemini-3.5-flash-lite", available: true, dailyLimit: 30, left: 29 },
      groq: { models: [], available: false, dailyLimit: 30, left: 30 },
    } });
  }
  if (url === `${GEM}/chat`) {
    if (geminiReply) return json(geminiReply.body, geminiReply.status);
    const asked = body.messages.at(-1).content;
    const text = /KeyError/.test(asked)
      ? "That KeyError means the column is missing."
      : "Preview the first rows:\n\n```python\nimport pandas as pd\ndf.head()\n```\n";
    return json({ text, left: 28, usage: { input: 20, output: 11 } });
  }
  throw new Error(`unexpected fetch ${url}`);
};

// ---------- load the real helper with a stubbed firebase module ----------
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ci-jh-"));
const authState = {};
fs.writeFileSync(path.join(tmp, "firebase-stub.js"), `
export const initializeApp = () => ({});
export const getApps = () => [];
export const getApp = () => ({});
export const getAuth = () => ({});
export const onAuthStateChanged = (auth, cb) => { globalThis.__authCb = cb; };
`);
const source = fs.readFileSync(path.join(REPO, "dashboard/jupyter/jupyter-helper.js"), "utf8")
  .replace(/from "https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+"/g, 'from "./firebase-stub.js"');
const helperPath = path.join(tmp, "jupyter-helper.js");
fs.writeFileSync(helperPath, source);
const helper = await import(pathToFileURL(helperPath).href);

assert.equal(typeof globalThis.__authCb, "function", "helper must subscribe to auth state");
globalThis.__authCb({ uid: "user-1", getIdToken: async () => "firebase-id-token" });
const settle = () => new Promise((r) => setTimeout(r, 0));
await settle(); await settle(); await settle();

const status = byId.get("jh-status");
const log = byId.get("jh-log");
const prompt = byId.get("jh-prompt");
const form = byId.get("jh-form");
const send = byId.get("jh-send");
const bubbles = () => log.children.filter((c) => c.dataset.role);

await t("discovers the Gemini models through the existing Worker", async () => {
  const urls = calls.map((c) => c.url);
  assert.ok(urls.includes(`${GEM}/models`), "calls Gemini /models");
  const workerCalls = calls.filter((c) => String(c.url).startsWith(GEM));
  assert.ok(workerCalls.every((c) => c.auth === "Bearer firebase-id-token"), "every Worker call carries the Firebase token");
});

await t("lists the Gemini models the Worker reports", async () => {
  assert.deepEqual(model.options.map((o) => o.value), ["gemini-3.5-flash-lite", "gemini-3.7-flash"]);
  assert.equal(model.value, "gemini-3.5-flash-lite", "first model selected");
  assert.equal(model.disabled, false);
  assert.equal(send.disabled, false);
  assert.match(status.textContent, /Gemini ready/);
  assert.match(status.textContent, /29\/30 requests left/);
});

await t("parses only an explicit first-line CodeInit tag", async () => {
  assert.deepEqual(helper.parseCodeinitTag("# @codeinit ask: find the bug\nx = 1 / 0"), {
    prompt: "find the bug",
    code: "x = 1 / 0",
  });
  assert.equal(helper.parseCodeinitTag("\n  # @codeinit: improve this\nprint('hi')").prompt, "improve this");
  assert.match(helper.parseCodeinitTag("# @codeinit\nprint('hi')").prompt, /Explain this code/);
  assert.equal(helper.parseCodeinitTag("x = 1\n# @codeinit ask: do not run"), null,
    "a tag later in normal code must not trigger");
  assert.equal(helper.parseCodeinitTag("# @codeinitial ask: no"), null, "lookalike tags are rejected");
  assert.equal(helper.parseCodeinitTag("print('# @codeinit ask: no')"), null, "a string is not a tag");
});

await t("a tagged execution automatically calls the help bot and displays its answer once", async () => {
  const signal = iopubSignals.get("kernel-1");
  assert.ok(signal?.handlers.length, "the running kernel has an IOPub tag listener");
  const before = calls.filter((c) => c.url === `${GEM}/chat`).length;
  const message = {
    header: { msg_type: "execute_input", msg_id: "iopub-tag-1" },
    parent_header: { msg_id: "execution-tag-1" },
    content: {
      code: '# @codeinit ask: explain why this fails\napi_key = "AIzaSyTAGSECRET123456"\nprint(missing_name)',
    },
  };

  signal.fire(message);
  await settle(); await settle(); await settle();
  const chatCalls = calls.filter((c) => c.url === `${GEM}/chat`);
  assert.equal(chatCalls.length, before + 1, "the tag sends one automatic chat request");
  const asked = chatCalls.at(-1).body.messages.at(-1).content;
  assert.match(asked, /^explain why this fails/);
  assert.match(asked, /Tagged cell that just ran:/);
  assert.match(asked, /print\(missing_name\)/);
  assert.ok(!asked.includes("@codeinit"), "the control tag is removed from model context");
  assert.ok(!asked.includes("AIzaSyTAGSECRET123456"), "tagged code credentials are masked");
  assert.match(asked, /<hidden>/);
  assert.equal(byId.get("jh-panel").hidden, false, "the help panel opens automatically");
  assert.equal(byId.get("jh-toggle").getAttribute("aria-expanded"), "true");
  assert.equal(bubbles().at(-1).dataset.role, "assistant", "the answer is rendered in the help bot");
  assert.match(bubbles().at(-1).textContent, /Preview the first rows/);
  const tagQuestion = bubbles().filter((b) => b.dataset.role === "user").at(-1);
  assert.match(tagQuestion.children[0].textContent, /Code tag/);
  assert.match(tagQuestion.children.at(-1).textContent, /tagged cell/);

  signal.fire(message);
  await settle(); await settle();
  assert.equal(calls.filter((c) => c.url === `${GEM}/chat`).length, before + 1,
    "a duplicate event for the same execution is ignored");

  signal.fire({ ...message, header: { ...message.header, msg_id: "iopub-tag-2" }, parent_header: { msg_id: "execution-tag-2" } });
  await settle(); await settle(); await settle();
  assert.equal(calls.filter((c) => c.url === `${GEM}/chat`).length, before + 2,
    "running the tagged cell again is a new request");
});

await t("ordinary executions do not call the help bot", async () => {
  const before = calls.filter((c) => c.url === `${GEM}/chat`).length;
  iopubSignals.get("kernel-1").fire({
    header: { msg_type: "execute_input", msg_id: "plain-1" },
    parent_header: { msg_id: "plain-execution-1" },
    content: { code: "print('ordinary cell')" },
  });
  await settle(); await settle();
  assert.equal(calls.filter((c) => c.url === `${GEM}/chat`).length, before);
});

await t("sends a payload the real Gen AI Worker accepts", async () => {
  prompt.value = "How do I preview a DataFrame?";
  await form.dispatch("submit");
  await settle(); await settle();
  const sent = calls.filter((c) => c.url === `${GEM}/chat`).at(-1).body;
  assert.equal(validateGemini(sent), null, `genai rejected payload: ${validateGemini(sent)}`);
  assert.equal(sent.provider, "gemini");
  assert.equal(typeof sent.system, "string");
  assert.ok(!sent.messages.some((m) => m.role === "system"), "genai forbids system role inside messages");
  assert.equal(sent.messages.at(-1).role, "user");
  const asked = sent.messages.at(-1).content;
  assert.ok(asked.startsWith("How do I preview a DataFrame?"), "question comes first");
  assert.match(asked, /Cell I am editing:/, "the active cell travels with the question");
  assert.match(asked, /df = pd\.read_csv\('data\.csv'\)/);
  const last = bubbles().at(-1);
  assert.equal(last.dataset.role, "assistant");
  assert.match(last.textContent, /df\.head\(\)/);
});

await t("answers a follow-up about an error", async () => {
  prompt.value = "Why do I get a KeyError?";
  await form.dispatch("submit");
  await settle(); await settle();
  assert.match(bubbles().at(-1).textContent, /KeyError/);
});

await t("keeps multi-turn history valid", async () => {
  prompt.value = "And how do I fix it?";
  await form.dispatch("submit");
  await settle(); await settle();
  const sent = calls.filter((c) => c.url === `${GEM}/chat`).at(-1).body;
  assert.ok(sent.messages.length >= 3, "history is carried across turns");
  assert.equal(validateGemini(sent), null);
});

await t("surfaces Worker errors without losing the conversation", async () => {
  geminiReply = { status: 429, body: { error: "Gemini's free quota is used up for now." } };
  const before = bubbles().length;
  prompt.value = "Explain broadcasting";
  await form.dispatch("submit");
  await settle(); await settle();
  const last = bubbles().at(-1);
  assert.equal(last.dataset.role, "error");
  assert.match(last.textContent, /free quota is used up/);
  assert.equal(bubbles().length, before + 2, "user bubble kept, error bubble added");
  assert.equal(send.disabled, false, "helper recovers after an error");
  geminiReply = null;
});

await t("talks to the Gen AI Worker only", async () => {
  assert.ok(calls.every((c) => String(c.url).startsWith(GEM) || String(c.url).endsWith("codeinit_ai.py")),
    "only the Worker and same-origin shim are contacted");
  assert.ok(calls.every((c) => c.body === null || c.body.provider === "gemini" || String(c.url).endsWith("/models")),
    "every chat request names the gemini provider");
});

await t("extracts fenced code from an answer", async () => {
  assert.equal(helper.codeFromAnswer("text\n```python\ndf.head()\n```\n"), "df.head()");
  assert.equal(helper.codeFromAnswer("```\na\n```\nmid\n```js\nb\n```"), "a\n\nb");
  assert.equal(helper.codeFromAnswer("no code here"), "");
});

const actionRow = (row) => row.children.find((c) => c.classList.contains("jh-actions"));
const codeAnswer = () => bubbles()
  .filter((b) => b.dataset.role === "assistant")
  .find((b) => b.children.some((c) => c.classList.contains("jh-bubble") && c.textContent.includes("df.head()")));

await t("offers Insert into notebook only when the answer has code", async () => {
  const withCode = actionRow(codeAnswer());
  assert.ok(withCode, "the code answer has an action row");
  assert.deepEqual(withCode.children.map((b) => b.textContent), ["Insert into notebook", "Copy code"]);

  const noCode = bubbles().filter((b) => b.dataset.role === "assistant")
    .find((b) => b.children.some((c) => c.classList.contains("jh-bubble") && c.textContent.includes("KeyError")));
  assert.deepEqual(actionRow(noCode).children.map((b) => b.textContent), ["Copy"],
    "a code-free answer only offers Copy");
});

await t("pastes the code into the notebook cell being edited", async () => {
  pastes.length = 0;
  const result = await helper.insertIntoNotebook("df.head()");
  assert.equal(result, "inserted");
  assert.deepEqual(pastes, ["df.head()"], "code reaches the cell as a paste event");
  assert.equal(cell.focused, true, "the cell is focused first");
});

await t("falls back to insertText when the editor ignores the paste", async () => {
  cell.handlesPaste = false;
  insertTextCalls.length = 0;
  const result = await helper.insertIntoNotebook("print(1)");
  assert.equal(result, "inserted");
  assert.deepEqual(insertTextCalls, [{ name: "insertText", text: "print(1)" }]);
  cell.handlesPaste = true;
});

await t("falls back to the clipboard when no cell is reachable", async () => {
  const doc = frame.contentDocument;
  frame.contentDocument = null;
  clipboard.length = 0;
  const result = await helper.insertIntoNotebook("x = 1");
  assert.equal(result, "copied");
  assert.deepEqual(clipboard, ["x = 1"]);
  frame.contentDocument = doc;
  assert.equal(await helper.insertIntoNotebook(""), "empty");
});

await t("Insert into notebook button reports back in the status line", async () => {
  pastes.length = 0;
  const actions = actionRow(codeAnswer());
  await actions.children[0].dispatch("click");
  await settle();
  assert.deepEqual(pastes, ["import pandas as pd\ndf.head()"], "the answer's code block is inserted");
  assert.match(status.textContent, /Inserted into the notebook cell/);
  assert.equal(actions.children[0].disabled, false, "button is re-enabled");
});

await t("panel animates open and is only hidden after the exit transition", async () => {
  const panel = byId.get("jh-panel");
  const toggle = byId.get("jh-toggle");
  // Tagged execution opens the panel, so normalize it before testing the toggle transition itself.
  panel.hidden = true;
  panel.classList.remove("jh-open");
  toggle.setAttribute("aria-expanded", "false");
  await toggle.dispatch("click");
  assert.equal(panel.hidden, false, "shown immediately so the transition can run");
  await settle();
  assert.equal(panel.classList.contains("jh-open"), true, "opens on the next frame");
  assert.equal(toggle.getAttribute("aria-expanded"), "true");

  await toggle.dispatch("click");
  assert.equal(panel.classList.contains("jh-open"), false, "exit transition starts");
  assert.equal(panel.hidden, false, "still in the layout while animating");
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  await new Promise((r) => setTimeout(r, 260));
  assert.equal(panel.hidden, true, "hidden once the animation finishes");
});

await t("messages fade in and the quick-action buttons are gone", async () => {
  assert.ok(bubbles().every((b) => b.classList.contains("jh-in")), "every message got its entry class");
  const markup = fs.readFileSync(path.join(REPO, "dashboard/jupyter/index.html"), "utf8");
  assert.ok(!markup.includes("data-jh-action"), "no quick-prompt buttons in the markup");
  for (const label of ["Explain<", "Debug<", "Improve<", "Write code<"]) {
    assert.ok(!markup.includes(label), `"${label.slice(0, -1)}" button removed`);
  }
  assert.ok(markup.includes('id="jh-selection"') && markup.includes('id="jh-clear"'), "Add selection / New chat kept");
  assert.match(markup, /# @codeinit ask: explain this/, "the automatic tag is documented in the panel");
});

await t("reads the active cell and finds an error in the notebook", async () => {
  assert.equal(helper.activeCellCode(notebookDoc), "df = pd.read_csv('data.csv')");
  assert.equal(helper.findError(notebookDoc), null, "no error while outputs are clean");

  addOutput("42");
  addOutput("Traceback (most recent call last)\n  File <cell>, line 1\nKeyError: 'price'");
  const found = helper.findError(notebookDoc);
  assert.ok(found, "traceback detected by its text");
  assert.match(found.text, /KeyError: 'price'/);
  assert.equal(found.code, "df = pd.read_csv('data.csv')", "the failing cell's code comes along");
});

await t("detects errors by output mime type too", async () => {
  outputs.length = 0;
  addOutput("some warning text", "application/vnd.jupyter.stderr");
  assert.match(helper.findError(notebookDoc).text, /some warning text/);
  outputs.length = 0;
  addOutput("all good");
  assert.equal(helper.findError(notebookDoc), null);
});

await t("builds context with both the cell and the error", async () => {
  outputs.length = 0;
  addOutput("ValueError: bad input");
  const ctx = helper.notebookContext(notebookDoc);
  assert.deepEqual(ctx.seen, ["active cell", "error on screen"]);
  assert.match(ctx.block, /Cell I am editing:/);
  assert.match(ctx.block, /Error shown in the notebook:/);
  assert.match(ctx.block, /ValueError: bad input/);
  assert.equal(helper.notebookContext(null).block, "", "no notebook, no context");
});

await t("sends the error to the AI without the learner pasting it", async () => {
  outputs.length = 0;
  addOutput("Traceback (most recent call last)\nZeroDivisionError: division by zero");
  prompt.value = "what went wrong?";
  await form.dispatch("submit");
  await settle(); await settle();
  const asked = calls.filter((c) => c.url === `${GEM}/chat`).at(-1).body.messages.at(-1).content;
  assert.match(asked, /ZeroDivisionError: division by zero/, "the traceback is attached automatically");
  const note = bubbles().filter((b) => b.dataset.role === "user").at(-1)
    .children.find((c) => c.classList.contains("jh-context-note"));
  assert.match(note.textContent, /active cell · error on screen/, "the learner is told what was read");
});

await t("flags a new error on the toolbar and offers a one-click fix", async () => {
  const alert = byId.get("jh-alert");
  const toggle = byId.get("jh-toggle");
  byId.get("jh-panel").hidden = true;
  alert.hidden = true;
  outputs.length = 0;

  assert.equal(helper.watchNotebook(), true, "watcher attaches to the notebook document");
  assert.ok(observers.length, "a MutationObserver is registered");

  addOutput("Traceback (most recent call last)\nNameError: name 'foo' is not defined");
  observers.at(-1).trigger();
  await new Promise((r) => setTimeout(r, 450)); // debounce window
  assert.equal(alert.hidden, false, "banner is shown");
  assert.match(byId.get("jh-alert-text").textContent, /NameError: name 'foo' is not defined/);
  assert.equal(toggle.dataset.alert, "true", "toolbar dot while the panel is closed");

  const before = calls.filter((c) => c.url === `${GEM}/chat`).length;
  await byId.get("jh-alert-ask").dispatch("click");
  await settle(); await settle();
  assert.equal(calls.filter((c) => c.url === `${GEM}/chat`).length, before + 1, "asking sends one request");
  const asked = calls.filter((c) => c.url === `${GEM}/chat`).at(-1).body.messages.at(-1).content;
  assert.match(asked, /Fix the error in my notebook/);
  assert.match(asked, /NameError: name 'foo' is not defined/);
  assert.equal(alert.hidden, true, "banner clears once asked");
  assert.equal(toggle.dataset.alert, undefined, "dot clears too");
});

await t("does not re-flag the same error twice", async () => {
  const alert = byId.get("jh-alert");
  alert.hidden = true;
  observers.at(-1).trigger();
  await new Promise((r) => setTimeout(r, 450));
  assert.equal(alert.hidden, true, "the already-seen error stays quiet");
});

await t("keeps an oversized error inside the Workers' size limits", async () => {
  outputs.length = 0;
  addOutput(`Traceback (most recent call last)\n${"x".repeat(9000)}\nMemoryError: huge`);
  prompt.value = "y".repeat(7000);
  await form.dispatch("submit");
  await settle(); await settle();
  const sent = calls.filter((c) => c.url === `${GEM}/chat`).at(-1).body;
  const longest = Math.max(...sent.messages.map((m) => m.content.length));
  assert.ok(longest <= 8000, `longest message ${longest} must stay within 8000`);
  assert.equal(validateGemini(sent), null, "genai still accepts it");
  outputs.length = 0;
});

await t("withContext trims old turns and opens with the user", async () => {
  const long = (n) => ({ role: "assistant", content: "a".repeat(n) });
  const turns = [long(30000), { role: "user", content: "q1" }, long(30000), { role: "user", content: "q2" }];
  const out = helper.withContext(turns, "");
  const total = out.reduce((n, m) => n + m.content.length, 0);
  assert.ok(total <= 55000, `total ${total} must stay within 55000`);
  assert.equal(out[0].role, "user", "conversation opens with the user");
  assert.equal(out.at(-1).content, "q2", "newest question is kept");
});

await t("hides keys the learner typed before anything is sent", async () => {
  assert.equal(helper.redactSecrets('client = genai.Client(api_key="AIzaSyREAL123456")'),
    'client = genai.Client(api_key="<hidden>")');
  assert.equal(helper.redactSecrets("token: 'ghp_abcdefghijklmnopqrstuvwxyz'"), "token: '<hidden>'");
  assert.equal(helper.redactSecrets("key = AIzaSyABCDEFGHIJKLMNO"), "key = <hidden>");
  assert.equal(helper.redactSecrets("sk-abcdefghijklmnopqrst"), "<hidden>");
  assert.equal(helper.redactSecrets("df.head()"), "df.head()", "ordinary code is untouched");
});

await t("a key in the notebook never reaches the model", async () => {
  outputs.length = 0;
  cell.textContent = 'client = genai.Client(api_key="AIzaSyLEAKED0000000")';
  prompt.value = 'why does api_key="AIzaSyTYPED99999999" fail?';
  await form.dispatch("submit");
  await settle(); await settle();
  const asked = calls.filter((c) => c.url === `${GEM}/chat`).at(-1).body.messages.at(-1).content;
  assert.ok(!asked.includes("AIzaSyLEAKED0000000"), "the cell's key is masked");
  assert.ok(!asked.includes("AIzaSyTYPED99999999"), "the typed key is masked");
  assert.match(asked, /<hidden>/);
  cell.textContent = "df = pd.read_csv('data.csv')";
});

await t("loads the shim into the kernel silently, with no bootstrap cell", async () => {
  await settle(); await settle(); await settle();
  assert.ok(executed.length, "the kernel was given setup code");
  const run = executed.at(-1);
  assert.equal(run.silent, true, "no cell and no output");
  assert.equal(run.store_history, false, "does not appear in the cell history");
  assert.equal(run.kernel, "kernel-1");
  assert.match(run.code, /_sys\.modules\["codeinit_ai"\] = _mod/, "registers the module");
  assert.match(run.code, /_mod\.connect\("firebase-id-token"\)/, "signs in with the learner's own token");
  assert.ok(!pastes.length || !pastes.some((p) => /open_url|codeinit_ai\.py/.test(p)), "nothing is pasted into a cell");
});

await t("the injected bootstrap carries the shim but no provider key", async () => {
  const shim = fs.readFileSync(path.join(REPO, "dashboard/jupyter/codeinit_ai.py"), "utf8");
  const code = helper.buildKernelBootstrap(shim, "USER-TOKEN");
  assert.match(code, /_mod\.connect\("USER-TOKEN"\)/);
  assert.ok(!/AIza|GEMINI_API_KEY|sk-/.test(code), "no provider key in what the kernel receives");
  const encoded = code.match(/_b64\.b64decode\("([^"]+)"\)/)[1];
  const decoded = Buffer.from(encoded, "base64").toString("utf-8");
  assert.equal(decoded, shim, "the shim source survives the round trip");
  assert.match(decoded, /class _Interactions/, "includes interactions.create");
});

await t("reconnects when the learner starts a new kernel", async () => {
  const before = executed.length;
  kernelId = "kernel-2";
  runningChanged.fire();
  await settle(); await settle(); await settle();
  assert.ok(executed.length > before, "the new kernel is set up too");
  assert.equal(executed.at(-1).kernel, "kernel-2");
});

await t("stays quiet when no kernel is running", async () => {
  const before = executed.length;
  runningKernels = () => [];
  runningChanged.fire();
  await settle(); await settle();
  assert.equal(executed.length, before, "nothing is executed without a kernel");
  runningKernels = () => [{ id: kernelId, name: "python" }];
});

await t("the notebook shim keeps the provider key out of the browser", async () => {
  const shim = fs.readFileSync(path.join(REPO, "dashboard/jupyter/codeinit_ai.py"), "utf8");
  assert.ok(!/AIza[0-9A-Za-z_-]{10,}/.test(shim), "no Gemini key in the shim");
  assert.match(shim, /def connect\(token\)/, "takes the learner's token, not a provider key");
  assert.match(shim, /class _Interactions/, "supports client.interactions.create");
  assert.match(shim, /"gemini-2\.5-flash": "gemini-3\.5-flash"/, "maps legacy model names");
  assert.match(shim, /codeinit-genai\.cloudgcp08\.workers\.dev\/notebook/, "talks to the proxy");
  assert.match(shim, /api_key=None/, "Client accepts and ignores api_key");
  assert.match(shim, /Never stored/, "documents why the key is dropped");
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} checks passed`);
process.exit(process.exitCode || 0);
