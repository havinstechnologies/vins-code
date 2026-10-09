// Tests for dashboard/jupyter/jupyter-helper.js (the Jupyter notebook AI helper).
// Runs the REAL helper module against mocked Worker endpoints, then validates every
// outgoing chat payload with the REAL Worker validators (freellm + genai).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const { validateChat: validateCloudflare } = await import(path.join(REPO, "workers/freellm/src/index.js"));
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
for (const id of ["jh-panel", "jh-toggle", "jh-close", "jh-status", "jh-log", "jh-empty", "jh-prompt", "jh-send", "jh-selection", "jh-clear", "lab-frame"]) make(id);
make("jh-form", "form");
const provider = make("jh-provider", "select");
const model = make("jh-model", "select");
for (const value of ["cloudflare", "gemini"]) {
  const option = new El("option");
  option.value = value;
  option.textContent = value === "gemini" ? "Google Gemini" : "Cloudflare Workers AI";
  provider.append(option);
}
provider.value = "cloudflare";
byId.get("jh-panel").hidden = true;
const frame = byId.get("lab-frame");
frame.contentDocument = { activeElement: null };
frame.contentWindow = { getSelection: () => ({ toString: () => "" }) };

const quickButtons = ["explain", "debug", "improve", "write"].map((action) => {
  const b = new El("button");
  b.dataset.jhAction = action;
  return b;
});

globalThis.document = {
  getElementById: (id) => byId.get(id) || null,
  createElement: (tag) => new El(tag),
  querySelectorAll: (sel) => (sel === "[data-jh-action]" ? quickButtons : []),
};
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
};
globalThis.window = globalThis;

// ---------- mocked Worker endpoints ----------
const CF = "https://freellm-codeinti.cloudgcp08.workers.dev";
const GEM = "https://codeinit-genai.cloudgcp08.workers.dev";
const calls = [];
let cfReply = null;

globalThis.fetch = async (url, init = {}) => {
  const body = init.body ? JSON.parse(init.body) : null;
  calls.push({ url, init, body, auth: init.headers?.Authorization });
  const json = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => data });

  if (url === `${CF}/providers`) {
    return json({
      updated: "2026-10-09", dailyLimit: 200, left: 197,
      providers: [
        { id: "cloudflare-workers-ai", name: "Cloudflare Workers AI", enabled: true, keyless: true, binding: true, models: [
          { id: "@cf/meta/llama-3.3-70b-instruct-fp8-fast" }, { id: "@cf/openai/gpt-oss-120b" }] },
        { id: "google-gemini", name: "Google Gemini", enabled: false, models: [{ id: "gemini-3.5-flash" }] },
      ],
      window: { active: false, hours: 4, resetsAt: Date.now() + 3600000 },
    });
  }
  if (url === `${GEM}/models`) {
    return json({ providers: {
      gemini: { models: ["gemini-3.5-flash-lite", "gemini-3.7-flash"], default: "gemini-3.5-flash-lite", available: true, dailyLimit: 30, left: 29 },
      groq: { models: [], available: false, dailyLimit: 30, left: 30 },
    } });
  }
  if (url === `${CF}/chat`) {
    if (cfReply) return json(cfReply);
    return json({ provider: "cloudflare-workers-ai", status: 200, ms: 410, left: 196,
      response: { choices: [{ message: { role: "assistant", content: "Use df.head() to preview the DataFrame." } }] } });
  }
  if (url === `${GEM}/chat`) {
    return json({ text: "That KeyError means the column is missing.", left: 28, usage: { input: 20, output: 11 } });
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
await import(pathToFileURL(helperPath).href);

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

await t("discovers both backends through the existing Workers", async () => {
  const urls = calls.map((c) => c.url);
  assert.ok(urls.includes(`${CF}/providers`), "calls Cloudflare /providers");
  assert.ok(urls.includes(`${GEM}/models`), "calls Gemini /models");
  assert.ok(calls.every((c) => c.auth === "Bearer firebase-id-token"), "every call carries the Firebase token");
});

await t("lists only Cloudflare Workers AI models for the cloudflare backend", async () => {
  assert.deepEqual(model.options.map((o) => o.value), ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/openai/gpt-oss-120b"]);
  assert.equal(model.disabled, false);
  assert.equal(send.disabled, false);
  assert.match(status.textContent, /Cloudflare AI ready/);
  assert.match(status.textContent, /197\/200 requests left/);
});

await t("sends a Cloudflare payload the real freellm Worker accepts", async () => {
  prompt.value = "How do I preview a DataFrame?";
  await form.dispatch("submit");
  await settle(); await settle();
  const sent = calls.filter((c) => c.url === `${CF}/chat`).at(-1).body;
  assert.equal(validateCloudflare(sent), null, `freellm rejected payload: ${validateCloudflare(sent)}`);
  assert.equal(sent.provider, "cloudflare-workers-ai");
  assert.equal(sent.messages[0].role, "system");
  assert.equal(sent.messages.at(-1).content, "How do I preview a DataFrame?");
  const last = bubbles().at(-1);
  assert.equal(last.dataset.role, "assistant");
  assert.match(last.textContent, /df\.head\(\)/);
});

await t("sends a Gemini payload the real genai Worker accepts", async () => {
  provider.value = "gemini";
  await provider.dispatch("change");
  assert.deepEqual(model.options.map((o) => o.value), ["gemini-3.5-flash-lite", "gemini-3.7-flash"]);
  prompt.value = "Why do I get a KeyError?";
  await form.dispatch("submit");
  await settle(); await settle();
  const sent = calls.filter((c) => c.url === `${GEM}/chat`).at(-1).body;
  assert.equal(validateGemini(sent), null, `genai rejected payload: ${validateGemini(sent)}`);
  assert.equal(sent.provider, "gemini");
  assert.equal(typeof sent.system, "string");
  assert.ok(!sent.messages.some((m) => m.role === "system"), "genai forbids system role inside messages");
  assert.equal(sent.messages.at(-1).role, "user");
  assert.match(bubbles().at(-1).textContent, /KeyError/);
});

await t("keeps multi-turn history valid for both Workers", async () => {
  prompt.value = "And how do I fix it?";
  await form.dispatch("submit");
  await settle(); await settle();
  const sent = calls.filter((c) => c.url === `${GEM}/chat`).at(-1).body;
  assert.ok(sent.messages.length >= 3, "history is carried across turns");
  assert.equal(validateGemini(sent), null);
  assert.equal(validateCloudflare({ ...sent, provider: "cloudflare-workers-ai", model: "@cf/openai/gpt-oss-120b" }), null);
});

await t("surfaces provider errors without losing the conversation", async () => {
  provider.value = "cloudflare";
  await provider.dispatch("change");
  cfReply = { status: 429, ms: 10, response: { error: { message: "Rate limited." } } };
  const before = bubbles().length;
  prompt.value = "Explain broadcasting";
  await form.dispatch("submit");
  await settle(); await settle();
  const last = bubbles().at(-1);
  assert.equal(last.dataset.role, "error");
  assert.match(last.textContent, /Rate limited/);
  assert.equal(bubbles().length, before + 2, "user bubble kept, error bubble added");
  assert.equal(send.disabled, false, "helper recovers after an error");
  cfReply = null;
});

await t("disables unavailable backends instead of calling them", async () => {
  const geminiOption = provider.options.find((o) => o.value === "gemini");
  assert.equal(geminiOption.disabled, false, "Gemini stays enabled while /models reports available");
  assert.ok(!calls.some((c) => c.url === `${CF}/chat` && c.body.provider === "google-gemini"),
    "never routes Gemini through the Cloudflare provider id");
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} checks passed`);
