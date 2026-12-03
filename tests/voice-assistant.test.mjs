import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
// Tests exercise the readable authored source in src/ (the served copy is obfuscated at build time).
const srcOr = (rel) => { const s = path.join(REPO, "src", rel); return fs.existsSync(s) ? s : path.join(REPO, rel); };
const { validateChat, validateVoiceVision } = await import(path.join(REPO, "workers/backend/src/genai/index.js"));
let passed = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log("PASS", name); }
  catch (error) { console.log("FAIL", name, "-", error.stack || error.message); process.exitCode = 1; }
};

class El {
  constructor(tag = "div") {
    this.tagName = tag.toUpperCase(); this.children = []; this.listeners = {}; this.attributes = {};
    this.dataset = {}; this.style = {}; this.value = ""; this.disabled = false; this.hidden = false;
    this.parent = null; this._text = ""; this.type = ""; this.placeholder = ""; this.isConnected = true;
    this.clicked = 0; this.scrollTop = 0;
  }
  set className(value) { this._className = value; }
  get className() { return this._className || ""; }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this.children.length ? this.children.map((child) => child.textContent).join("") : this._text; }
  get options() { return this.children; }
  get firstElementChild() { return this.children[0] || null; }
  get scrollHeight() { return 120; }
  append(...nodes) { for (const node of nodes) { node.parent = this; this.children.push(node); } this.syncSelect(); }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((node) => node !== this); }
  syncSelect() { if (this.tagName === "SELECT" && !this.children.some((option) => option.value === this.value)) this.value = this.children[0]?.value || ""; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  async dispatch(type, event = {}) { await Promise.all((this.listeners[type] || []).map((fn) => fn({ preventDefault() {}, ...event }))); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name]; }
  focus() { this.focused = true; }
  click() { this.clicked += 1; }
  dispatchEvent() { return true; }
  getBoundingClientRect() { return { width: 120, height: 32 }; }
}
const option = (value, text = value) => { const node = new El("option"); node.value = value; node.textContent = text; return node; };
const ids = [
  "va-start", "va-orb", "va-orb-label", "va-status", "va-caption", "va-quota", "va-new",
  "va-tag", "va-model", "va-voice", "va-rate", "va-live", "va-session-state", "va-session-actions",
  "va-mic-state", "va-screen-state", "va-allow-screen", "va-stop-share", "va-stop-session", "va-screen",
  "va-action", "va-action-text", "va-action-confirm", "va-action-cancel" ,
];
const selectIds = new Set(["va-tag", "va-model", "va-voice", "va-rate"]);
const elements = new Map(ids.map((id) => [id, new El(selectIds.has(id) ? "select" : id === "va-screen" ? "video" : "div")]));
elements.get("va-start").disabled = true;
elements.get("va-model").disabled = true;
for (const id of ["va-session-state", "va-session-actions", "va-allow-screen", "va-action", "va-screen"]) elements.get(id).hidden = true;
elements.get("va-tag").append(option("vardan"), option("veera"), option("abi")); elements.get("va-tag").value = "veera";
elements.get("va-rate").append(option("0.9"), option("1"), option("1.1")); elements.get("va-rate").value = "1";
const video = elements.get("va-screen"); video.videoWidth = 1920; video.videoHeight = 1080; video.play = async () => {};
let safeControls = [];
globalThis.document = {
  documentElement: { lang: "en" },
  getElementById: (id) => elements.get(id) || null,
  querySelectorAll: () => safeControls,
  createElement: (tag) => {
    if (tag === "canvas") {
      const canvas = new El("canvas"); canvas.getContext = () => ({ drawImage() {} });
      canvas.toDataURL = () => "data:image/jpeg;base64,QUJD"; return canvas;
    }
    return new El(tag);
  },
};
globalThis.window = globalThis;
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...args) => realSetTimeout(fn, Math.min(Number(ms) || 0, 2), ...args);
globalThis.innerHeight = 900;
globalThis.scrollBy = (options) => { globalThis.__lastScroll = options; };
globalThis.Event = globalThis.Event || class { constructor(type) { this.type = type; } };
const storage = new Map();
globalThis.localStorage = { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)) };

let displayRequests = 0;
let microphoneRequests = 0;
const displayTracks = [];
const makeStream = (kind) => {
  const track = { kind, stopped: 0, listeners: {}, stop() { this.stopped++; }, addEventListener(type, fn) { this.listeners[type] = fn; } };
  if (kind === "video") displayTracks.push(track);
  return { getTracks: () => [track], getVideoTracks: () => kind === "video" ? [track] : [] };
};
Object.defineProperty(globalThis, "navigator", { configurable: true, value: {
  language: "en-US",
  mediaDevices: {
    getDisplayMedia: async () => { displayRequests++; return makeStream("video"); },
    getUserMedia: async () => { microphoneRequests++; return makeStream("audio"); },
  },
} });

const recognitions = [];
class FakeRecognition {
  constructor() { recognitions.push(this); }
  start() { this.started = true; this.onstart?.(); }
  stop() { this.stopped = true; }
}
globalThis.SpeechRecognition = FakeRecognition;
let activeUtterance = null;
const spoken = [];
globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.rate = 1; this.pitch = 1; } };
globalThis.speechSynthesis = {
  getVoices: () => [{ name: "Google Natural", voiceURI: "google-natural", lang: "en-US" }],
  addEventListener() {},
  speak(utterance) { activeUtterance = utterance; spoken.push(utterance); },
  cancel() { activeUtterance = null; },
};

const API = "https://vins-code-backend.havinstechnologies.workers.dev";
const calls = [];
let nextAnswer = null;
globalThis.fetch = async (url, init = {}) => {
  const body = init.body ? JSON.parse(init.body) : null;
  calls.push({ url: String(url), init, body });
  const response = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => data });
  if (String(url) === `${API}/models`) return response({ providers: { gemini: {
    available: true, models: ["gemini-3.5-flash-lite"], default: "gemini-3.5-flash-lite", left: 29, dailyLimit: 30,
  } } });
  if (String(url) === `${API}/chat`) {
    assert.equal(validateChat(body), null, validateChat(body));
    const text = nextAnswer || `Answer: ${body.messages.at(-1).content}`; nextAnswer = null;
    return response({ text, left: 28 });
  }
  if (String(url) === `${API}/voice/vision`) {
    assert.equal(validateVoiceVision(body), null, validateVoiceVision(body));
    const text = nextAnswer || "I can see the shared screen and suggest the next step."; nextAnswer = null;
    return response({ text, left: 27 });
  }
  throw new Error(`unexpected fetch ${url}`);
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ci-voice-first-"));
fs.writeFileSync(path.join(tmp, "firebase-stub.js"), `
export const initializeApp = () => ({}); export const getApps = () => []; export const getApp = () => ({});
export const getAuth = () => ({}); export const onAuthStateChanged = (auth, cb) => { globalThis.__voiceAuth = cb; };
`);
fs.writeFileSync(path.join(tmp, "account-store-stub.js"), `
const data = globalThis.__accountPrefs || (globalThis.__accountPrefs = {});
export const accountUser = Promise.resolve({ uid: "user-1" });
export const prefs = async (name) => (data[name] ||= {});
export const setPrefs = async (name, patch) => { Object.assign(data[name] ||= {}, patch); };
export const getDraft = async () => null;
export const saveDraft = () => {};
`);
const source = fs.readFileSync(srcOr("dashboard/voice-assistant/voice-assistant.js"), "utf8")
  .replace(/from\s*"https:\/\/www\.gstatic\.com\/firebasejs\/[^\"]+"/g, 'from "./firebase-stub.js"')
  .replace(/from\s*"\.\.\/\.\.\/shared\/account-store\.js"/, 'from "./account-store-stub.js"');
fs.writeFileSync(path.join(tmp, "voice-assistant.js"), source);
let voiceApi;
globalThis.__vaMock = (api) => { voiceApi = api; };
await import(pathToFileURL(path.join(tmp, "voice-assistant.js")).href);
globalThis.__voiceAuth({ uid: "user-1", getIdToken: async () => "firebase-id-token" });
const settle = () => new Promise((resolve) => realSetTimeout(resolve, 0));
const waitUntil = async (predicate, label) => {
  for (let i = 0; i < 80; i++) { if (predicate()) return; await settle(); }
  throw new Error(`timed out waiting for ${label}`);
};
const finishSpeech = async () => {
  for (let i = 0; i < 30 && activeUtterance; i++) {
    const utterance = activeUtterance; activeUtterance = null; utterance.onend?.(); await settle();
  }
};
const sayThroughRecognition = async (text) => {
  const rec = recognitions.at(-1);
  assert.ok(rec?.started, "recognition must be active");
  rec.onresult({ results: [{ 0: { transcript: text }, isFinal: true }] });
  rec.onend();
  await settle();
};
await waitUntil(() => !elements.get("va-start").disabled, "models");

await t("shows only an orb-first interface with no text form or visible chat history", async () => {
  const html = fs.readFileSync(path.join(REPO, "dashboard/voice-assistant/index.html"), "utf8");
  assert.match(html, /id="va-start"[^>]+aria-label="Start voice assistant"/);
  assert.match(html, /id="va-orb"/);
  assert.ok(!/id="va-log"|id="va-form"|id="va-text-form"|id="va-text"|id="va-send"|class="va-bubble"/.test(html));
  assert.match(html, /Start requests microphone and screen permission up front/);
});

await t("one Start click requests microphone and screen, then greets the user", async () => {
  const spokenBefore = spoken.length;
  assert.equal(await voiceApi.startSession(), true);
  assert.equal(microphoneRequests, 1);
  assert.equal(displayRequests, 1);
  assert.equal(elements.get("va-session-state").hidden, false);
  assert.equal(elements.get("va-screen-state").dataset.active, "true");
  assert.match(spoken[spokenBefore].text, /Hi, I am your Vins Code assistant/);
  assert.equal(calls.filter((call) => call.url === `${API}/voice/vision`).length, 0, "permission alone sends no screenshot");
  await finishSpeech();
  await waitUntil(() => recognitions.length === 1 && recognitions[0].started, "continuous listening");
  assert.match(elements.get("va-status").textContent, /Listening/);
});

await t("continues hands-free from speech to Gemini answer and back to listening", async () => {
  const before = recognitions.length;
  await sayThroughRecognition("Help me design a deployment solution");
  await waitUntil(() => calls.some((call) => call.url === `${API}/chat`), "chat call");
  const call = calls.filter((item) => item.url === `${API}/chat`).at(-1);
  assert.equal(call.init.headers.Authorization, "Bearer firebase-id-token");
  assert.equal(call.body.vinsCodeTag, "veera");
  assert.match(call.body.messages.at(-1).content, /deployment solution/);
  await waitUntil(() => Boolean(activeUtterance), "spoken answer");
  await finishSpeech();
  await waitUntil(() => recognitions.length > before, "listening restart");
});

await t("saying see my screen automatically captures and analyzes the approved share", async () => {
  const before = calls.filter((call) => call.url === `${API}/voice/vision`).length;
  await sayThroughRecognition("please see my screen");
  await waitUntil(() => calls.filter((call) => call.url === `${API}/voice/vision`).length === before + 1, "vision call");
  const call = calls.filter((item) => item.url === `${API}/voice/vision`).at(-1);
  assert.deepEqual(call.body.image, { mimeType: "image/jpeg", data: "QUJD" });
  assert.equal(call.body.messages.at(-1).content.length <= 7800, true);
  assert.ok(!JSON.stringify(call.body.messages).includes("QUJD"));
  await finishSpeech();
  await waitUntil(() => recognitions.at(-1)?.started, "post-vision listening");
});

await t("screen permission ending requires a real click instead of a fake voice prompt", async () => {
  voiceApi.stopScreenShare();
  const before = displayRequests;
  voiceApi.handleSpoken("see my screen");
  await waitUntil(() => Boolean(activeUtterance), "permission explanation");
  assert.equal(displayRequests, before, "voice command cannot bypass browser click requirement");
  assert.equal(elements.get("va-allow-screen").hidden, false);
  await finishSpeech();
  await elements.get("va-allow-screen").dispatch("click");
  await waitUntil(() => displayRequests === before + 1, "screen permission retry");
  assert.equal(elements.get("va-screen-state").dataset.active, "true");
});

await t("smooth speech is sentence-queued and uses the selected rate", async () => {
  voiceApi.stopSpeaking(); spoken.length = 0;
  assert.deepEqual(voiceApi.speechChunks("First sentence. Second sentence!"), ["First sentence.", "Second sentence!"]);
  voiceApi.speakText("First sentence. Second sentence!");
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].rate, 1);
  spoken[0].onend(); await settle();
  assert.equal(spoken.length, 2);
  spoken[1].onend(); await settle();
});

await t("open Tools clicks the matching page control instantly with no AI call or confirmation", async () => {
  voiceApi.stopScreenShare();
  const target = new El("a"); target.textContent = "Tools"; safeControls = [target];
  const before = calls.filter((call) => call.url === `${API}/chat`).length;
  voiceApi.handleSpoken("open Tools");
  assert.equal(target.clicked, 1, "clicked immediately");
  assert.equal(calls.filter((call) => call.url === `${API}/chat`).length, before, "no Gemini round trip");
  voiceApi.handleSpoken("click on tools button");
  assert.equal(target.clicked, 2);
  safeControls = [];
});

await t("open YouTube and other websites open a new tab instantly", async () => {
  const opened = [];
  globalThis.open = (url) => { opened.push(url); return {}; };
  voiceApi.handleSpoken("open YouTube");
  voiceApi.handleSpoken("open you tube");
  voiceApi.handleSpoken("go to github.com");
  voiceApi.handleSpoken("open LinkedIn website");
  voiceApi.handleSpoken("play lofi music on YouTube");
  voiceApi.handleSpoken("search for kubernetes tutorial");
  assert.deepEqual(opened, [
    "https://www.youtube.com/", "https://www.youtube.com/", "https://github.com/", "https://www.linkedin.com/",
    "https://www.youtube.com/results?search_query=lofi%20music", "https://www.google.com/search?q=kubernetes%20tutorial",
  ]);
  assert.equal(voiceApi.resolveSite("javascript:alert(1)"), null);
  assert.equal(voiceApi.quickCommand("open settings"), null, "unknown names fall back to Gemini");
  const assigned = [];
  globalThis.open = () => null;
  globalThis.location = { assign: (url) => assigned.push(url) };
  voiceApi.handleSpoken("open YouTube");
  assert.deepEqual(assigned, ["https://www.youtube.com/"], "pop-up blocked falls back to same-tab navigation");
  await voiceApi.startSession(); await finishSpeech();
});

await t("scroll commands run instantly", async () => {
  globalThis.__lastScroll = null;
  voiceApi.handleSpoken("scroll down");
  assert.ok(globalThis.__lastScroll.top > 0);
  voiceApi.handleSpoken("scroll up");
  assert.ok(globalThis.__lastScroll.top < 0);
});

await t("Gemini page actions execute immediately without yes confirmation", async () => {
  await voiceApi.startScreenShare();
  if (!recognitions.at(-1)?.started) voiceApi.startListening();
  const target = new El("button"); target.textContent = "Open solution"; safeControls = [target];
  nextAnswer = 'I found the solution control. [[action:{"type":"click","target":"e1"}]]';
  voiceApi.handleSpoken("see my screen");
  await waitUntil(() => target.clicked === 1, "auto action");
  assert.equal(elements.get("va-action").hidden, true);
  await finishSpeech(); safeControls = [];
});

await t("unsafe actions are rejected and yes without a proposal does nothing", async () => {
  assert.equal(voiceApi.parseAction('x [[action:{"type":"delete","target":"e1"}]]').action, null);
  assert.equal(voiceApi.parseAction('x [[action:{"type":"click","target":"#raw"}]]').action, null);
  assert.equal(voiceApi.handleSpoken("yes"), true, "ordinary yes is treated as a question when no action is pending");
  await waitUntil(() => Boolean(activeUtterance), "answer to ordinary yes");
  await finishSpeech();
});

await t("parses multi-step actions and refuses unsafe paths", async () => {
  const parsed = voiceApi.parseAction('Opening tasks. [[actions:[{"type":"page","path":"/dashboard/tasks/"},{"type":"click","label":"Static tasks"}]]]');
  assert.equal(parsed.text, "Opening tasks.");
  assert.equal(parsed.actions.length, 2);
  assert.equal(voiceApi.parseAction('x [[actions:[{"type":"page","path":"//evil.example"}]]]').actions.length, 0);
  assert.equal(voiceApi.parseAction('x [[actions:[{"type":"click","label":"ok"},{"type":"run","code":"x"}]]]').actions.length, 0, "one bad step rejects all");
  assert.equal(voiceApi.pagePath("https://evil.example/"), null);
  assert.equal(voiceApi.pagePath("/dashboard/../x"), null);
  assert.equal(voiceApi.resolvePage("the leaderboard page"), "/dashboard/leaderboard/");
  assert.equal(voiceApi.resolvePage("AI interview"), "/dashboard/interview/");
});

await t("types, selects and ticks on the page instantly", async () => {
  const box = new El("input"); box.placeholder = "Search";
  const level = new El("select"); level.setAttribute("aria-label", "Level"); level.append(option("easy", "Easy"), option("hard", "Hard"));
  const remember = new El("input"); remember.type = "checkbox"; remember.checked = false; remember.setAttribute("aria-label", "Remember me");
  safeControls = [box, level, remember];
  voiceApi.handleSpoken("type kubernetes in search");
  assert.equal(box.value, "kubernetes");
  voiceApi.handleSpoken("select hard in level");
  assert.equal(level.value, "hard");
  voiceApi.handleSpoken("tick remember me");
  assert.equal(remember.clicked, 1);
  await settle(); safeControls = [];
});

await t("risky steps wait for a spoken yes", async () => {
  const del = new El("button"); del.textContent = "Delete account"; safeControls = [del];
  voiceApi.handleSpoken("click delete account");
  await waitUntil(() => elements.get("va-action").hidden === false, "confirmation prompt");
  assert.equal(del.clicked, 0, "not clicked before yes");
  assert.match(elements.get("va-action-text").textContent, /Delete account/);
  await finishSpeech();
  voiceApi.handleSpoken("yes");
  await waitUntil(() => del.clicked === 1, "confirmed click");
  assert.equal(elements.get("va-action").hidden, true);
  await waitUntil(() => activeUtterance?.text === "Done.", "spoken confirmation");
  await finishSpeech(); safeControls = [];
});

await t("opens Vins Code pages in a workspace window and acts inside it", async () => {
  const startButton = new El("button"); startButton.textContent = "Start";
  const workspaceDoc = { title: "Tasks — Vins Code", readyState: "complete", documentElement: {}, body: { dataset: {}, innerText: "Static tasks Dynamic tasks" }, querySelectorAll: () => [startButton] };
  const workspaceWin = {
    closed: false, document: workspaceDoc, history: {}, scrollBy() {}, close() { this.closed = true; },
    location: { pathname: "/dashboard/tasks/", href: "https://vinscode.invalid/dashboard/tasks/", assign(url) { this.pathname = new URL(url).pathname; } },
  };
  const opened = [];
  globalThis.open = (url, name) => { opened.push([url, name]); return workspaceWin; };
  if (!recognitions.at(-1)?.started) voiceApi.startListening();
  nextAnswer = 'Opening your tasks. [[actions:[{"type":"page","path":"/dashboard/tasks/"},{"type":"click","label":"Start"}]]]';
  voiceApi.handleSpoken("open my tasks and press start");
  await waitUntil(() => startButton.clicked === 1, "click inside the workspace");
  assert.equal(opened[0][1], "ci-workspace");
  assert.match(opened[0][0], /\/dashboard\/tasks\/$/);
  await waitUntil(() => Boolean(activeUtterance), "spoken answer after the steps");
  await finishSpeech();
  nextAnswer = "This page lists static and dynamic tasks.";
  voiceApi.handleSpoken("what is on this page");
  await waitUntil(() => calls.at(-1)?.body?.messages?.at(-1)?.content.startsWith("what is on this page"), "workspace page map");
  assert.match(calls.at(-1).body.messages.at(-1).content, /Tasks — Vins Code[\s\S]*e1: button — Start/);
  await finishSpeech();
  voiceApi.handleSpoken("close workspace");
  await settle();
  assert.equal(workspaceWin.closed, true);
});

await t("stop voice command ends continuous listening and sharing", async () => {
  voiceApi.handleSpoken("stop");
  assert.equal(elements.get("va-session-state").hidden, true);
  assert.equal(elements.get("va-session-actions").hidden, true);
  assert.equal(elements.get("va-screen-state").dataset.active, "false");
  assert.match(elements.get("va-status").textContent, /Speaking|Ready/);
  await finishSpeech();
});

await t("bounds history, masks credentials, and keeps screen activity out of visible chat", async () => {
  assert.equal(voiceApi.redactSecrets('api_key="AIzaSySECRET123456789"'), 'api_key="<hidden>"');
  const turns = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "x".repeat(9000) }));
  const bounded = voiceApi.boundedMessages(turns);
  assert.ok(bounded.length <= 16 && bounded.every((turn) => turn.content.length <= 7800));
  assert.ok(bounded.reduce((sum, turn) => sum + turn.content.length, 0) <= 55000);
  assert.equal(elements.get("va-live").className, "", "activity log is visually hidden by page markup, not exposed as chat");
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} voice-first checks passed`);
process.exit(process.exitCode || 0);
