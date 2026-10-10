// Tests for dashboard/voice-assistant: real module with mocked browser voice and Worker APIs.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const { validateChat } = await import(path.join(REPO, "workers/genai/src/index.js"));
let passed = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log("PASS", name); }
  catch (error) { console.log("FAIL", name, "-", error.message); process.exitCode = 1; }
};

class El {
  constructor(tag = "div") {
    this.tagName = tag.toUpperCase(); this.children = []; this.listeners = {}; this.attributes = {};
    this.dataset = {}; this.style = {}; this.value = ""; this.disabled = false; this.hidden = false;
    this.checked = false; this.parent = null; this._text = ""; this.scrollTop = 0;
  }
  set className(value) { this._className = value; }
  get className() { return this._className || ""; }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this.children.length ? this.children.map((child) => child.textContent).join("") : this._text; }
  get options() { return this.children; }
  get scrollHeight() { return 120; }
  append(...nodes) { for (const node of nodes) { node.parent = this; this.children.push(node); } this.syncSelect(); }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((node) => node !== this); }
  syncSelect() { if (this.tagName === "SELECT" && !this.children.some((option) => option.value === this.value)) this.value = this.children[0]?.value || ""; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  async dispatch(type, event = {}) {
    const value = { preventDefault() {}, ...event };
    await Promise.all((this.listeners[type] || []).map((fn) => fn(value)));
  }
  requestSubmit() { return this.dispatch("submit"); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name]; }
  focus() {}
}

const ids = [
  "va-status", "va-support", "va-orb", "va-quota", "va-mic", "va-stop", "va-new",
  "va-tag", "va-model", "va-voice", "va-auto-speak", "va-log", "va-empty", "va-form",
  "va-text", "va-send",
];
const elements = new Map(ids.map((id) => [id, new El(id === "va-form" ? "form" : id.includes("model") || id.includes("voice") || id === "va-tag" ? "select" : "div")]));
const option = (value, text = value) => { const el = new El("option"); el.value = value; el.textContent = text; return el; };
const tag = elements.get("va-tag"); tag.append(option("vardan"), option("veera"), option("abi")); tag.value = "veera";
const autoSpeak = elements.get("va-auto-speak"); autoSpeak.checked = true;
const empty = elements.get("va-empty"); elements.get("va-log").append(empty);

globalThis.document = {
  documentElement: { lang: "en" },
  getElementById: (id) => elements.get(id) || null,
  createElement: (name) => new El(name),
};
globalThis.window = globalThis;
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { language: "en-US" } });
const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
};

const recognitionInstances = [];
class FakeRecognition {
  constructor() { recognitionInstances.push(this); }
  start() { this.started = true; this.onstart?.(); }
  stop() { this.stopped = true; this.onend?.(); }
}
globalThis.SpeechRecognition = FakeRecognition;

const spoken = [];
let activeUtterance = null;
globalThis.SpeechSynthesisUtterance = class {
  constructor(text) { this.text = text; this.lang = ""; this.voice = null; }
};
globalThis.speechSynthesis = {
  getVoices: () => [{ name: "Test Voice", voiceURI: "test-voice", lang: "en-US" }],
  addEventListener() {},
  speak(utterance) { activeUtterance = utterance; spoken.push(utterance); utterance.onstart?.(); },
  cancel() { activeUtterance = null; },
};

const calls = [];
let failChat = false;
const API = "https://codeinit-genai.cloudgcp08.workers.dev";
globalThis.fetch = async (url, init = {}) => {
  const body = init.body ? JSON.parse(init.body) : null;
  calls.push({ url: String(url), init, body });
  const response = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => data });
  if (String(url) === `${API}/models`) return response({ providers: { gemini: {
    available: true, models: ["gemini-3.5-flash-lite", "gemini-3.7-flash"],
    default: "gemini-3.5-flash-lite", left: 29, dailyLimit: 30,
  } } });
  if (String(url) === `${API}/chat`) {
    if (failChat) return response({ error: "Gemini is busy right now." }, 503);
    assert.equal(validateChat(body), null, validateChat(body));
    return response({ text: `Voice answer: ${body.messages.at(-1).content}`, left: 28 });
  }
  throw new Error(`unexpected fetch ${url}`);
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ci-voice-"));
fs.writeFileSync(path.join(tmp, "firebase-stub.js"), `
export const initializeApp = () => ({});
export const getApps = () => [];
export const getApp = () => ({});
export const getAuth = () => ({});
export const onAuthStateChanged = (auth, callback) => { globalThis.__voiceAuth = callback; };
`);
const source = fs.readFileSync(path.join(REPO, "dashboard/voice-assistant/voice-assistant.js"), "utf8")
  .replace(/from "https:\/\/www\.gstatic\.com\/firebasejs\/[^\"]+"/g, 'from "./firebase-stub.js"');
fs.writeFileSync(path.join(tmp, "voice-assistant.js"), source);
let exposed;
globalThis.__vaMock = (api) => { exposed = api; };
await import(pathToFileURL(path.join(tmp, "voice-assistant.js")).href);
assert.equal(typeof globalThis.__voiceAuth, "function");
globalThis.__voiceAuth({ uid: "user-1", getIdToken: async () => "firebase-id-token" });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
await settle(); await settle();

const log = elements.get("va-log");
const messages = () => log.children.filter((node) => node.dataset.role);

await t("loads Google Gemini models through the authenticated Cloudflare Worker", async () => {
  const model = elements.get("va-model");
  assert.deepEqual(model.options.map((item) => item.value), ["gemini-3.5-flash-lite", "gemini-3.7-flash"]);
  assert.equal(model.value, "gemini-3.5-flash-lite");
  assert.equal(elements.get("va-send").disabled, false);
  assert.equal(elements.get("va-mic").disabled, false);
  assert.match(elements.get("va-status").textContent, /Ready to talk/);
  assert.match(elements.get("va-quota").textContent, /29\/30/);
  assert.equal(calls[0].init.headers.Authorization, "Bearer firebase-id-token");
});

await t("sends typed conversation with model and API tag, then speaks the answer", async () => {
  elements.get("va-text").value = "Help me design a multicloud deployment";
  await elements.get("va-form").dispatch("submit");
  await settle();
  const call = calls.filter((item) => item.url === `${API}/chat`).at(-1);
  assert.equal(call.init.headers.Authorization, "Bearer firebase-id-token");
  assert.equal(call.body.provider, "gemini");
  assert.equal(call.body.codeInitTag, "veera");
  assert.equal(call.body.model, "gemini-3.5-flash-lite");
  assert.match(call.body.system, /voice assistant/);
  assert.equal(validateChat(call.body), null);
  assert.deepEqual(messages().slice(-2).map((node) => node.dataset.role), ["user", "assistant"]);
  assert.match(messages().at(-1).textContent, /Voice answer/);
  assert.match(spoken.at(-1).text, /Voice answer/);
  assert.equal(elements.get("va-stop").disabled, false);
});

await t("recognizes speech and automatically sends the final transcript", async () => {
  elements.get("va-mic").dispatch("click");
  const rec = recognitionInstances.at(-1);
  assert.equal(rec.started, true);
  assert.equal(elements.get("va-mic").getAttribute("aria-pressed"), "true");
  rec.onresult({ results: [{ 0: { transcript: "Explain Kubernetes autoscaling" }, isFinal: true }] });
  rec.onend();
  await settle(); await settle();
  const call = calls.filter((item) => item.url === `${API}/chat`).at(-1);
  assert.equal(call.body.messages.at(-1).content, "Explain Kubernetes autoscaling");
  assert.equal(elements.get("va-mic").getAttribute("aria-pressed"), "false");
  assert.match(messages().at(-1).textContent, /Explain Kubernetes autoscaling/);
});

await t("changes and remembers the API tag", async () => {
  elements.get("va-tag").value = "abi";
  await elements.get("va-tag").dispatch("change");
  assert.equal(storage.get("ci-voice-tag"), "abi");
  await exposed.sendMessage("Give me a debugging plan");
  const call = calls.filter((item) => item.url === `${API}/chat`).at(-1);
  assert.equal(call.body.codeInitTag, "abi");
});

await t("surfaces Worker errors and restores controls", async () => {
  failChat = true;
  await exposed.sendMessage("This request should fail");
  assert.equal(messages().at(-1).dataset.role, "error");
  assert.match(messages().at(-1).textContent, /Gemini is busy/);
  assert.equal(elements.get("va-send").disabled, false);
  failChat = false;
});

await t("bounds history and masks credentials", async () => {
  assert.equal(exposed.redactSecrets('api_key="AIzaSySECRET123456789"'), 'api_key="<hidden>"');
  const turns = Array.from({ length: 30 }, (_, index) => ({ role: index % 2 ? "assistant" : "user", content: "x".repeat(9000) }));
  const bounded = exposed.boundedMessages(turns);
  assert.ok(bounded.length <= 16);
  assert.ok(bounded.every((turn) => turn.content.length <= 7800));
  assert.ok(bounded.reduce((sum, turn) => sum + turn.content.length, 0) <= 55000);
  assert.equal(bounded[0].role, "user");
});

await t("provides accessible page controls and a live Tools card", async () => {
  const html = fs.readFileSync(path.join(REPO, "dashboard/voice-assistant/index.html"), "utf8");
  const tools = fs.readFileSync(path.join(REPO, "dashboard/tools/index.html"), "utf8");
  assert.match(html, /id="va-status" role="status" aria-live="polite"/);
  assert.match(html, /id="va-log" role="log" aria-live="polite"/);
  assert.match(html, /id="va-mic"[^>]+aria-pressed="false"/);
  assert.match(html, /Voice recognition is provided by your browser/);
  assert.match(tools, /href="\.\.\/voice-assistant\/"[^>]*>[\s\S]*?<strong>AI Voice Assistant<\/strong>/);
  assert.ok(!/AI Voice Assistant<\/strong>[\s\S]{0,200}<span class="path-status">Soon/.test(tools));
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} voice assistant checks passed`);
process.exit(process.exitCode || 0);
