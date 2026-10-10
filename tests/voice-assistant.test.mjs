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
    this.isConnected = true; this.type = ""; this.placeholder = ""; this.clicked = 0;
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
  focus() { this.focused = true; }
  click() { this.clicked += 1; }
  dispatchEvent() { return true; }
  getBoundingClientRect() { return { width: 100, height: 30 }; }
}

const ids = [
  "va-status", "va-support", "va-orb", "va-quota", "va-mic", "va-stop", "va-new",
  "va-tag", "va-model", "va-voice", "va-rate", "va-auto-speak", "va-share", "va-screen-panel",
  "va-screen", "va-analyze", "va-stop-share", "va-action", "va-action-text", "va-action-confirm",
  "va-action-cancel", "va-log", "va-empty", "va-form", "va-text", "va-send",
];
const elements = new Map(ids.map((id) => [id, new El(id === "va-form" ? "form" : id.includes("model") || id.includes("voice") || id === "va-tag" ? "select" : "div")]));
const option = (value, text = value) => { const el = new El("option"); el.value = value; el.textContent = text; return el; };
const tag = elements.get("va-tag"); tag.append(option("vardan"), option("veera"), option("abi")); tag.value = "veera";
const rate = elements.get("va-rate"); rate.append(option("0.9"), option("1"), option("1.1")); rate.value = "1";
const autoSpeak = elements.get("va-auto-speak"); autoSpeak.checked = true;
const screen = elements.get("va-screen"); screen.videoWidth = 1920; screen.videoHeight = 1080; screen.play = async () => {};
const empty = elements.get("va-empty"); elements.get("va-log").append(empty);

let safeControls = [];
globalThis.document = {
  documentElement: { lang: "en" },
  getElementById: (id) => elements.get(id) || null,
  querySelectorAll: () => safeControls,
  createElement: (name) => {
    if (name === "canvas") {
      const canvas = new El("canvas");
      canvas.getContext = () => ({ drawImage() {} });
      canvas.toDataURL = () => "data:image/jpeg;base64,QUJD";
      return canvas;
    }
    return new El(name);
  },
};
globalThis.window = globalThis;
let screenTrackEnded = null;
const screenTrack = { stopCalls: 0, stop() { this.stopCalls += 1; }, addEventListener(type, fn) { if (type === "ended") screenTrackEnded = fn; } };
const displayStream = { getVideoTracks: () => [screenTrack], getTracks: () => [screenTrack] };
Object.defineProperty(globalThis, "navigator", { configurable: true, value: {
  language: "en-US",
  mediaDevices: { getDisplayMedia: async () => displayStream },
} });
globalThis.innerHeight = 900;
globalThis.scrollBy = (options) => { globalThis.__lastScroll = options; };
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
let nextAnswer = null;
const API = "https://codeinit-genai.cloudgcp08.workers.dev";
globalThis.fetch = async (url, init = {}) => {
  const body = init.body ? JSON.parse(init.body) : null;
  calls.push({ url: String(url), init, body });
  const response = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => data });
  if (String(url) === `${API}/models`) return response({ providers: { gemini: {
    available: true, models: ["gemini-3.5-flash-lite", "gemini-3.7-flash"],
    default: "gemini-3.5-flash-lite", left: 29, dailyLimit: 30,
  } } });
  if (String(url) === `${API}/chat` || String(url) === `${API}/voice/vision`) {
    if (failChat) return response({ error: "Gemini is busy right now." }, 503);
    assert.equal(validateChat(body), null, validateChat(body));
    const text = nextAnswer || `Voice answer: ${body.messages.at(-1).content}`;
    nextAnswer = null;
    return response({ text, left: 28 });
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

await t("shares the screen only after permission and sends a compressed snapshot", async () => {
  assert.equal(await exposed.startScreenShare(), true);
  assert.equal(elements.get("va-share").getAttribute("aria-pressed"), "true");
  assert.equal(elements.get("va-screen-panel").hidden, false);
  assert.deepEqual(exposed.captureScreen(), { mimeType: "image/jpeg", data: "QUJD" });
  await exposed.sendMessage("Help me with what is on screen");
  const call = calls.filter((item) => item.url === `${API}/voice/vision`).at(-1);
  assert.ok(call, "screen request uses the dedicated vision endpoint");
  assert.deepEqual(call.body.image, { mimeType: "image/jpeg", data: "QUJD" });
  assert.equal(call.body.provider, "gemini");
  assert.equal(call.body.codeInitTag, "veera");
  assert.ok(call.body.messages.at(-1).content.length <= 7800, "screen context stays within Worker limit");
  assert.ok(!JSON.stringify(call.body.messages).includes("QUJD"), "image is separate from text history");
});

await t("queues speech by sentence for smoother output", async () => {
  exposed.stopSpeaking();
  spoken.length = 0;
  const chunks = exposed.speechChunks("First sentence. Second sentence! A final sentence?");
  assert.deepEqual(chunks, ["First sentence.", "Second sentence!", "A final sentence?"]);
  assert.equal(exposed.speakText("First sentence. Second sentence!"), true);
  assert.equal(spoken.length, 1, "first sentence starts immediately");
  assert.equal(spoken[0].rate, 1);
  spoken[0].onend();
  assert.equal(spoken.length, 2, "second sentence follows after the first ends");
  spoken[1].onend();
  assert.equal(elements.get("va-stop").disabled, true, "speaking state ends after the queue");
});

await t("requires confirmation before executing a screen-driven action", async () => {
  const target = new El("button");
  target.textContent = "Open solution";
  safeControls = [target];
  nextAnswer = 'I can open the solution control.\n[[action:{"type":"click","target":"e1"}]]';
  await exposed.sendMessage("Open the solution shown on my screen");
  assert.equal(target.clicked, 0, "the model cannot click before confirmation");
  assert.equal(elements.get("va-action").hidden, false);
  assert.match(elements.get("va-action-text").textContent, /Click Open solution/);
  await elements.get("va-action-confirm").dispatch("click");
  assert.equal(target.clicked, 1, "confirmed safe action executes once");
  assert.equal(elements.get("va-action").hidden, true);
  safeControls = [];
});

await t("rejects unsafe or malformed action markers", async () => {
  assert.equal(exposed.parseAction('No action [[action:{"type":"delete","target":"e1"}]]').action, null);
  assert.equal(exposed.parseAction('No action [[action:{"type":"click","target":"#raw-css"}]]').action, null);
  assert.equal(exposed.parseAction('No action [[action:{"type":"type","target":"e1","text":"x"}]]').action.type, "type");
});

await t("changes and remembers the API tag", async () => {
  elements.get("va-tag").value = "abi";
  await elements.get("va-tag").dispatch("change");
  assert.equal(storage.get("ci-voice-tag"), "abi");
  await exposed.sendMessage("Give me a debugging plan");
  const call = calls.filter((item) => item.url === `${API}/chat` || item.url === `${API}/voice/vision`).at(-1);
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
  assert.match(html, /Screen sharing starts only after browser permission/);
  assert.match(html, /id="va-screen-panel"[^>]+hidden/);
  assert.match(html, /id="va-action"[^>]+hidden/);
  assert.match(html, /id="va-action-confirm"/);
  assert.match(tools, /href="\.\.\/voice-assistant\/"[^>]*>[\s\S]*?<strong>AI Voice Assistant<\/strong>/);
  assert.ok(!/AI Voice Assistant<\/strong>[\s\S]{0,200}<span class="path-status">Soon/.test(tools));
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} voice assistant checks passed`);
process.exit(process.exitCode || 0);
