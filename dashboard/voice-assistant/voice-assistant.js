// Code Init voice-first assistant: one Start orb, browser voice I/O, Cloudflare + Google Gemini.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { prefs, setPrefs } from "../../shared/account-store.js";

const API = "https://codeinit-genai.cloudgcp08.workers.dev";
// CodeInit pages the assistant can open in its workspace window, by spoken name (spaces removed).
const PAGES = {
  dashboard: "/dashboard/", home: "/dashboard/", tasks: "/dashboard/tasks/", statictasks: "/dashboard/tasks/static/",
  dynamictasks: "/dashboard/tasks/dynamic/", aitasks: "/dashboard/tasks/dynamic/", leaderboard: "/dashboard/leaderboard/",
  python: "/dashboard/python/", jupyter: "/dashboard/jupyter/", colab: "/dashboard/colab/", googlecolab: "/dashboard/colab/",
  notes: "/dashboard/notes/", mynotes: "/dashboard/notes/", profile: "/dashboard/profile/", myprofile: "/dashboard/profile/",
  messages: "/dashboard/messaging/", messaging: "/dashboard/messaging/", courses: "/dashboard/courses/", course: "/dashboard/course/",
  learn: "/dashboard/learn/", practice: "/dashboard/practice/", games: "/dashboard/games/", interview: "/dashboard/interview/",
  aiinterview: "/dashboard/interview/", resume: "/dashboard/resume/", resumebuilder: "/dashboard/resume/",
  airesumebuilder: "/dashboard/resume/", atsjobmatch: "/dashboard/ats-job-match/", ats: "/dashboard/ats-job-match/",
  atsscore: "/dashboard/ats-job-match/", jobfinder: "/dashboard/job-finder/", jobs: "/dashboard/job-finder/",
  cli: "/dashboard/cli/", apis: "/dashboard/apis/", api: "/dashboard/apis/", genai: "/dashboard/genai/",
  genaiplayground: "/dashboard/genai/", playground: "/dashboard/genai/", visualizer: "/dashboard/visualizer/",
  codevisualizer: "/dashboard/visualizer/", activity: "/dashboard/activity/", myactivity: "/dashboard/activity/",
  certificate: "/dashboard/certificate/", certificates: "/dashboard/certificate/", test: "/dashboard/test/",
  tests: "/dashboard/test/", tools: "/dashboard/tools/", voiceassistant: "/dashboard/voice-assistant/",
};
const PAGE_LIST = [...new Set(Object.values(PAGES))].join(" ");
const SYSTEM = `You are Code Init's friendly voice-first assistant. Help with coding, cloud, DevOps, learning, debugging, and solution design. Reply in short, natural spoken paragraphs. Ask one concise clarification only when essential. Never claim you accessed anything not supplied.
You can also operate the CodeInit site. Each request ends with a map of the page you control: its title, path, some visible text, and controls e1, e2, ... with their kind, value and options. Answer questions about that page from the map. To act, end your reply with one marker on one line: [[actions:[step, ...]]] with 1 to 8 steps, run in order:
{"type":"page","path":"/dashboard/tasks/"} opens a CodeInit page in the workspace window. Paths: ${PAGE_LIST}
{"type":"click","target":"e3"} or {"type":"focus","target":"e3"}
{"type":"type","target":"e3","text":"hello","enter":true} (enter is optional)
{"type":"select","target":"e3","option":"Hard"} and {"type":"check","target":"e3","checked":true}
{"type":"submit","target":"e3"} submits the form that control is in
{"type":"scroll","direction":"down"} (up, down, top or bottom), {"type":"back"}, {"type":"forward"}, {"type":"reload"}
{"type":"open","url":"https://..."} opens another website in a new tab.
After a page step, or a click that loads a new page, the e-numbers no longer apply: target later steps by their visible label instead, e.g. {"type":"click","label":"Start"}.
You cannot click inside other websites, only open or search them; say so if asked. Never type passwords or secrets. Steps that delete, sign out, reset or pay ask the user to confirm first, so include them only when the user clearly asked. Say briefly what you are doing.`;
// Common sites resolved locally so "open YouTube" opens instantly without a Gemini round trip.
const SITES = {
  youtube: "https://www.youtube.com", google: "https://www.google.com", gmail: "https://mail.google.com",
  github: "https://github.com", linkedin: "https://www.linkedin.com", facebook: "https://www.facebook.com",
  instagram: "https://www.instagram.com", twitter: "https://x.com", x: "https://x.com", reddit: "https://www.reddit.com",
  wikipedia: "https://www.wikipedia.org", amazon: "https://www.amazon.in", flipkart: "https://www.flipkart.com",
  netflix: "https://www.netflix.com", spotify: "https://open.spotify.com", whatsapp: "https://web.whatsapp.com",
  chatgpt: "https://chatgpt.com", gemini: "https://gemini.google.com", maps: "https://maps.google.com",
  googlemaps: "https://maps.google.com", drive: "https://drive.google.com", googledrive: "https://drive.google.com",
  stackoverflow: "https://stackoverflow.com", leetcode: "https://leetcode.com", hackerrank: "https://www.hackerrank.com",
  naukri: "https://www.naukri.com", indeed: "https://www.indeed.com", aws: "https://console.aws.amazon.com",
  awsconsole: "https://console.aws.amazon.com", gcp: "https://console.cloud.google.com", azure: "https://portal.azure.com",
};
const FILLER = /\b(please|can you|could you|for me|now|the|a|website|web site|site|page|app|tab|new tab|in a new tab)\b/gi;
const TAGS = ["vardan", "veera", "abi"];
const MODEL_LABELS = {
  "gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite",
  "gemini-3.7-flash": "Gemini 3.7 Flash",
  "gemini-3.6-flash": "Gemini 3.6 Flash",
  "gemini-3.5-flash": "Gemini 3.5 Flash",
  "gemini-3.1-flash-lite": "Gemini 3.1 Flash-Lite",
};
// Settings are saved on the account (users/{uid}/prefs/voice); older copies in this browser are moved there once.
const LEGACY = { "ci-voice-tag": "tag", "ci-voice-model": "model", "ci-voice-output": "voice", "ci-voice-rate": "rate" };
let saved = {};
const MAX_HISTORY = 16;
const MAX_MESSAGE_CHARS = 7800;
const MAX_TOTAL_CHARS = 55000;
const MAX_SCREEN_WIDTH = 1280;
const MAX_SCREEN_DATA_CHARS = 1_600_000;
// [[action:{...}]] (one step) or [[actions:[...]]] (several). Greedy, so the closing ]] of an array is kept.
const ACTION_RE = /\[\[(actions?):([\s\S]*)\]\]/;
const MAX_STEPS = 8;
const SCREEN_COMMAND = /\b(see|show|look at|analy[sz]e|check|read)\b[\s\S]{0,30}\b(my |the )?screen\b/i;
const STOP_COMMAND = /^(stop|stop listening|end|end session|goodbye|bye)$/i;
const YES_COMMAND = /^(yes|yeah|yep|confirm|do it|do that|open it|go ahead|proceed|okay|ok)$/i;
const NO_COMMAND = /^(no|nope|cancel|don't|do not)$/i;
// Steps whose control matches this wait for a spoken or tapped yes.
const RISKY = /\b(delete|remove|erase|discard|sign ?out|log ?out|reset|deactivate|unsubscribe|pay|payment|purchase|buy|checkout|place order)\b/i;
const WORKSPACE = "ci-workspace";
const CLICKABLE = "a[href], button, [role=button], [role=link], [role=tab], [role=menuitem], [role=option], [role=checkbox], [role=switch], summary, input[type=submit], input[type=button], input[type=checkbox], input[type=radio]";
const CONTROLS = `${CLICKABLE}, input, textarea, select, [contenteditable=true]`;
const firebaseConfig = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
  authDomain: "codeinit-bf520.firebaseapp.com",
  projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app",
  messagingSenderId: "85108962011",
  appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
  measurementId: "G-MQR44G1QYQ",
};

const $ = (id) => document.getElementById(id);
const els = {
  start: $("va-start"), orb: $("va-orb"), orbLabel: $("va-orb-label"), status: $("va-status"),
  caption: $("va-caption"), quota: $("va-quota"), fresh: $("va-new"), tag: $("va-tag"),
  model: $("va-model"), voice: $("va-voice"), rate: $("va-rate"), live: $("va-live"),
  sessionState: $("va-session-state"), sessionActions: $("va-session-actions"),
  micState: $("va-mic-state"), screenState: $("va-screen-state"), allowScreen: $("va-allow-screen"),
  stopShare: $("va-stop-share"), stopSession: $("va-stop-session"), screen: $("va-screen"),
  action: $("va-action"), actionText: $("va-action-text"), actionConfirm: $("va-action-confirm"),
  actionCancel: $("va-action-cancel"), workspaceState: $("va-workspace-state"),
};

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let user = null;
let available = false;
let sessionActive = false;
let starting = false;
let busy = false;
let recognition = null;
let speaking = false;
let speechToken = 0;
let screenStream = null;
let pendingSteps = null;   // steps waiting for a yes, starting with the risky one
let workspace = null;      // the CodeInit window the assistant controls
let history = [];
let voices = [];
let restartTimer = 0;
const pageTargets = new Map();

export function redactSecrets(text) {
  return String(text)
    .replace(/((?:api[_-]?key|secret|token|password)\s*[=:]\s*)(["'])([^"']{4,})\2/gi, "$1$2<hidden>$2")
    .replace(/\bAIza[0-9A-Za-z_-]{10,}\b/g, "<hidden>")
    .replace(/\b(?:sk|ghp|hf)_[0-9A-Za-z_-]{12,}\b/g, "<hidden>");
}

export function boundedMessages(turns) {
  const messages = turns.slice(-MAX_HISTORY).map((turn) => ({ role: turn.role, content: String(turn.content).slice(0, MAX_MESSAGE_CHARS) }));
  let total = messages.reduce((sum, turn) => sum + turn.content.length, 0);
  while (messages.length > 1 && total > MAX_TOTAL_CHARS) total -= messages.shift().content.length;
  while (messages.length > 1 && messages[0].role !== "user") messages.shift();
  return messages;
}

export function speechChunks(text, limit = 240) {
  const sentences = String(text).replace(ACTION_RE, "").trim().match(/[^.!?\n]+[.!?]+|[^.!?\n]+$/g) || [];
  const chunks = [];
  for (const sentence of sentences.map((part) => part.trim()).filter(Boolean)) {
    if (sentence.length <= limit) { chunks.push(sentence); continue; }
    let chunk = "";
    for (const word of sentence.split(/\s+/)) {
      if (chunk && `${chunk} ${word}`.length > limit) { chunks.push(chunk); chunk = word; }
      else chunk = chunk ? `${chunk} ${word}` : word;
    }
    if (chunk) chunks.push(chunk);
  }
  return chunks;
}

export function safeUrl(value) {
  try {
    const url = new URL(String(value));
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

// Turns a spoken site name ("you tube", "github.com", "google maps") into an HTTPS URL, or null.
export function resolveSite(name) {
  const cleaned = String(name).toLowerCase().replace(FILLER, " ").replace(/[^a-z0-9.\-\s/]/g, " ").trim();
  if (!cleaned) return null;
  const key = cleaned.replace(/\s+/g, "").replace(/\.com$/, "");
  if (SITES[key]) return SITES[key];
  const domain = cleaned.replace(/\s+dot\s+/g, ".").replace(/\s+/g, "");
  if (/^([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/.test(domain)) return safeUrl(`https://${domain}`);
  return null;
}

// Turns a spoken page name ("tasks", "the leaderboard page", "AI interview") into a CodeInit path, or null.
export function resolvePage(name) {
  const key = String(name).toLowerCase().replace(FILLER, " ").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, "");
  return PAGES[key] || null;
}

// A same-site path like /dashboard/tasks/ (no scheme, no //host). Anything else is refused.
export function pagePath(path) {
  const value = String(path || "");
  return /^\/(?!\/)[\w\-./]*$/.test(value) && !value.includes("..") ? value : null;
}

const TEXT_TYPES = /^(|text|search|email|url|tel|number|date|time|datetime-local|month|week)$/;
const isTextField = (el) => el?.tagName === "TEXTAREA" || (el?.tagName === "INPUT" && TEXT_TYPES.test(el.type || "")) || el?.isContentEditable === true;
const isToggle = (el) => (el?.tagName === "INPUT" && ["checkbox", "radio"].includes(el.type)) || ["checkbox", "switch"].includes(el?.getAttribute?.("role"));

// Fast local intents: open pages and websites, search, scroll, go back, click, type, select and tick, with no AI call.
export function quickCommand(rawText) {
  const text = String(rawText).trim().replace(/[.!?]+$/, "");
  const lower = text.toLowerCase();

  const ytSearch = lower.match(/^(?:play|search|find|watch)\s+(.+?)\s+(?:on|in)\s+you\s?tube$/) || lower.match(/^you\s?tube\s+(?:search\s+)?(?:for\s+)?(.+)$/);
  if (ytSearch) return { type: "open", url: `https://www.youtube.com/results?search_query=${encodeURIComponent(ytSearch[1])}`, say: `Searching YouTube for ${ytSearch[1]}` };
  const webSearch = lower.match(/^(?:google|search(?: google)?(?: for)?)\s+(.+?)(?:\s+on google)?$/);
  if (webSearch) return { type: "open", url: `https://www.google.com/search?q=${encodeURIComponent(webSearch[1])}`, say: `Searching for ${webSearch[1]}` };

  if (/^(?:go\s+)?back$|^(?:go\s+to\s+)?(?:the\s+)?previous page$/.test(lower)) return { type: "back", say: "Going back" };
  if (/^(?:go\s+)?forward$/.test(lower)) return { type: "forward", say: "Going forward" };
  if (/^(?:reload|refresh)(?:\s+(?:the|this))?(?:\s+page)?$/.test(lower)) return { type: "reload", say: "Reloading" };
  if (/^close\s+(?:the\s+)?(?:workspace|window)$/.test(lower)) return { type: "close", say: "Closed the workspace" };

  if (/\b(scroll|go|page|move)\s+(to\s+)?(the\s+)?top\b/.test(lower)) return { type: "scroll", direction: "top", say: "Top" };
  if (/\b(scroll|go|page|move)\s+(to\s+)?(the\s+)?bottom\b/.test(lower)) return { type: "scroll", direction: "bottom", say: "Bottom" };
  const scroll = lower.match(/\b(?:scroll|page|move|go)\s+(up|down)\b/) || lower.match(/^(up|down)( more)?$/);
  if (scroll) return { type: "scroll", direction: scroll[1], say: `Scrolling ${scroll[1]}` };

  if (/^(?:press|hit)\s+enter$|^submit(?:\s+(?:it|this|the form))?$/.test(lower)) {
    const field = focusedField();
    if (field) return { type: "submit", element: field, say: "Submitted" };
  }
  const typeInto = text.match(/^(?:type|write|enter|fill in|fill)\s+(.+?)\s+(?:in|into|in the|into the)\s+(?:the\s+)?(.+?)(?:\s+(?:box|field|input))?$/i);
  if (typeInto) {
    const field = findControl(typeInto[2], "field");
    if (field) return { type: "type", element: field, text: typeInto[1], say: `Typed into ${typeInto[2]}` };
  }
  const typeHere = text.match(/^(?:type|write)\s+(.+)$/i);
  if (typeHere) {
    const field = focusedField();
    if (field) return { type: "type", element: field, text: typeHere[1], say: "Typed it" };
  }
  const choose = text.match(/^(?:select|choose|pick)\s+(.+?)\s+(?:in|from|for|as)\s+(?:the\s+)?(.+)$/i);
  if (choose) {
    const field = findControl(choose[2], "select");
    if (field && optionFor(field, choose[1])) return { type: "select", element: field, option: choose[1], say: `Selected ${choose[1]}` };
  }
  const tick = text.match(/^(check|tick|enable|turn on|uncheck|untick|disable|turn off)\s+(.+)$/i);
  if (tick) {
    const box = findControl(tick[2], "toggle");
    if (box) return { type: "check", element: box, checked: !/^(un|disable|turn off)/i.test(tick[1]), say: `${tick[1][0].toUpperCase()}${tick[1].slice(1).toLowerCase()} ${tick[2]}` };
  }

  const open = text.match(/^(?:open|launch|go to|goto|visit|navigate to|take me to|show me)\s+(.+)$/i);
  if (open) {
    const control = findControl(open[1]);
    if (control) return { type: "click", element: control, say: `Opening ${open[1]}` };
    const path = resolvePage(open[1]);
    if (path) return { type: "page", path, say: `Opening ${open[1].replace(FILLER, " ").replace(/\s+/g, " ").trim()}` };
    const url = resolveSite(open[1]);
    if (url) return { type: "open", url, say: `Opening ${open[1].replace(FILLER, " ").trim()}` };
  }
  const click = text.match(/^(?:click on|click|press|tap on|tap|select|choose|hit)\s+(.+)$/i);
  if (click) {
    const control = findControl(click[1]);
    if (control) return { type: "click", element: control, say: `Clicked ${click[1]}` };
  }
  return null;
}

// ---------- workspace: the CodeInit window the assistant controls ----------
// Pages open in a separate window so the voice session here keeps running. Browsers only let a page
// control windows from its own site, so other websites can be opened and searched but not clicked inside.
function workspaceDoc() {
  try { return workspace && !workspace.closed && workspace.document?.documentElement ? workspace.document : null; }
  catch { return null; }   // an isolated page (such as Python) can't be reached
}
const targetDoc = () => workspaceDoc() || document;
const targetWin = () => (workspaceDoc() ? workspace : window);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function updateWorkspaceState() {
  const doc = workspaceDoc();
  if (!els.workspaceState) return;
  els.workspaceState.hidden = !doc;
  els.workspaceState.dataset.active = String(Boolean(doc));
  els.workspaceState.textContent = doc ? `● Working on ${String(doc.title || "a page").replace(/\s+—\s+Code Init.*$/, "")}` : "";
}

// Waits for the controlled page to finish loading and for its sign-in check, then lets it render.
async function waitLoaded() {
  for (let i = 0; i < 60; i++) {
    const doc = targetDoc();
    if (!doc.readyState || doc.readyState === "complete") break;
    await sleep(150);
  }
  for (let i = 0; i < 25 && targetDoc().body?.dataset?.auth === "checking"; i++) await sleep(150);
  await sleep(250);
  updateWorkspaceState();
}

const snapshot = () => ({ doc: targetDoc(), href: targetWin().location?.href });
// After a click or Enter: if the page starts changing, wait for the new one.
async function afterChange(before) {
  for (let i = 0; i < 7; i++) {
    await sleep(100);
    if (targetDoc() !== before.doc || targetWin().location?.href !== before.href) { await waitLoaded(); return; }
  }
}

export async function openPage(path) {
  const clean = pagePath(path);
  if (!clean) return "invalid";
  const href = new URL(clean, window.location?.origin || "https://codeinit.invalid").href;
  if (workspaceDoc()) workspace.location.assign(href);
  else {
    const win = window.open?.(href, WORKSPACE, "popup,width=1180,height=820");
    if (!win) return "blocked";
    workspace = win;
  }
  for (let i = 0; i < 40; i++) {
    await sleep(150);
    if (workspace.closed) break;
    const doc = workspaceDoc();
    if (doc && workspace.location.pathname === new URL(href).pathname && doc.readyState === "complete") { await waitLoaded(); return true; }
  }
  updateWorkspaceState();
  return workspaceDoc() ? true : "isolated";
}

function closeWorkspace() {
  try { workspace?.close(); } catch { /* already gone */ }
  workspace = null;
  updateWorkspaceState();
}

function rawLabel(element) {
  const own = element.getAttribute?.("aria-label") || element.labels?.[0]?.textContent || element.textContent
    || element.placeholder || element.title || element.getAttribute?.("name") || (element.type === "password" ? "" : element.value) || element.id || "";
  return String(own).replace(/\s+/g, " ").trim();
}
const controlLabel = (element) => rawLabel(element).toLowerCase();

function usable(element, doc) {
  if (element.disabled || element.type === "hidden" || element.type === "password") return false;
  if (doc === document && element.id?.startsWith("va-")) return false;   // the assistant's own controls
  const rect = element.getBoundingClientRect?.();
  return !rect || (rect.width > 0 && rect.height > 0);
}

// Finds the best visible, enabled control on the controlled page whose label matches the spoken name.
// kind: "click" (buttons, links, tabs), "field" (text boxes), "select" (dropdowns) or "toggle" (check boxes).
function findControl(name, kind = "click") {
  const wanted = String(name).toLowerCase().replace(/\b(the|button|link|tab|option|please|box|field|dropdown|menu|checkbox)\b/g, " ").replace(/\s+/g, " ").trim();
  if (!wanted) return null;
  const doc = targetDoc();
  const selector = kind === "click" ? CLICKABLE : kind === "select" ? "select" : kind === "toggle" ? "input[type=checkbox], input[type=radio], [role=checkbox], [role=switch]" : "input, textarea, [contenteditable=true]";
  let best = null;
  let bestScore = 0;
  for (const element of [...(doc.querySelectorAll?.(selector) || [])]) {
    if (!usable(element, doc) || (kind === "field" && !isTextField(element))) continue;
    const label = controlLabel(element);
    if (!label) continue;
    const score = label === wanted ? 3 : label.startsWith(wanted) ? 2 : label.includes(wanted) ? 1 : 0;
    if (score > bestScore) { best = element; bestScore = score; if (score === 3) break; }
  }
  return best;
}

// The text box the user is in, or the first one on the page.
function focusedField() {
  const doc = targetDoc();
  if (isTextField(doc.activeElement) && usable(doc.activeElement, doc)) return doc.activeElement;
  return [...(doc.querySelectorAll?.("input, textarea, [contenteditable=true]") || [])].find((el) => isTextField(el) && usable(el, doc)) || null;
}

function optionFor(select, wanted) {
  const want = String(wanted).toLowerCase().trim();
  const options = [...(select.options || [])];
  return options.find((o) => String(o.textContent).trim().toLowerCase() === want || String(o.value).toLowerCase() === want)
    || options.find((o) => String(o.textContent).toLowerCase().includes(want)) || null;
}

export function openSite(url) {
  const href = safeUrl(url);
  if (!href) return false;
  // "noopener" in the features string makes window.open return null, so detach the opener manually instead.
  const win = window.open?.(href, "_blank");
  if (!win) return "blocked";
  try { win.opener = null; } catch { /* cross-origin already */ }
  return true;
}

export function scrollPage(direction) {
  const win = targetWin();
  const top = direction === "top" ? 0 : direction === "bottom" ? (targetDoc().documentElement?.scrollHeight || 1e7) : null;
  if (top !== null) win.scrollTo?.({ top, behavior: "smooth" });
  else win.scrollBy({ top: (direction === "down" ? 1 : -1) * Math.max(300, (win.innerHeight || 800) * 0.7), behavior: "smooth" });
  return true;
}

async function runQuick(command) {
  busy = true;
  stopRecognition();
  const result = await runSteps([command]);
  busy = false;
  if (result.navigated) return;
  const say = result.paused ? `Say yes to ${result.paused}, or no to cancel.`
    : result.failed ? `I couldn't ${result.failed}.` : command.say;
  activity("assistant", say);
  if (result.paused || result.failed) { speakText(say, () => listenSoon()); return; }
  // No spoken reply and no pause: the mic restarts right away for the next command.
  setVisual("listening", "Listening…", `✓ ${say}`);
  listenSoon(0);
}

function validStep(step) {
  if (!step || typeof step !== "object") return false;
  const target = /^e\d+$/.test(step.target || "") || (typeof step.label === "string" && step.label.trim().length > 0 && step.label.length <= 80);
  switch (step.type) {
    case "scroll": return ["up", "down", "top", "bottom"].includes(step.direction);
    case "open": return Boolean(safeUrl(step.url));
    case "page": return Boolean(pagePath(step.path));
    case "back": case "forward": case "reload": return true;
    case "type": return target && typeof step.text === "string" && step.text.length <= 500 && (step.enter === undefined || typeof step.enter === "boolean");
    case "select": return target && typeof step.option === "string" && step.option.length <= 120;
    case "check": return target && (step.checked === undefined || typeof step.checked === "boolean");
    case "click": case "focus": case "submit": return target;
    default: return false;
  }
}

// Reads the action marker. Returns the text without it, the steps (all valid, or none), and whether a marker was there.
export function parseAction(text) {
  const match = String(text).match(ACTION_RE);
  if (!match) return { text: String(text).trim(), action: null, actions: [], marked: false };
  let steps = null;
  try {
    const value = JSON.parse(match[2].trim());
    steps = match[1] === "actions" ? value : [value];
  } catch { steps = null; }
  const ok = Array.isArray(steps) && steps.length > 0 && steps.length <= MAX_STEPS && steps.every(validStep);
  const actions = ok ? steps : [];
  return { text: String(text).replace(match[0], "").trim(), action: actions[0] || null, actions, marked: true };
}

function activity(role, text) {
  const item = document.createElement("span");
  item.dataset.role = role;
  item.textContent = text;
  els.live.append(item);
  while (els.live.children.length > 40) els.live.firstElementChild?.remove();
}

function setVisual(state, status, caption = "") {
  els.orb.dataset.state = state;
  els.status.dataset.state = state;
  els.status.textContent = status;
  if (caption) els.caption.textContent = caption;
  const label = { idle: "Start", ready: "Start", permission: "Allow", listening: "Listening", thinking: "Thinking", speaking: "Speaking", screen: "Seeing", error: "Retry" }[state] || "Start";
  els.orbLabel.textContent = label;
  els.start.setAttribute("aria-label", `${label} voice assistant`);
}

function syncControls() {
  const voiceReady = Boolean(user && available && els.model.value && SpeechRecognition);
  els.start.disabled = !voiceReady || starting;
  els.model.disabled = !user || !available || busy || sessionActive;
  els.tag.disabled = !user || busy || sessionActive;
  els.allowScreen.disabled = !sessionActive || busy || !navigator.mediaDevices?.getDisplayMedia;
  els.stopShare.disabled = !screenStream;
  els.fresh.disabled = busy;
}

function updateScreenState(shared) {
  els.screenState.dataset.active = String(shared);
  els.screenState.textContent = shared ? "● Screen ready" : "○ Screen not shared";
  els.allowScreen.hidden = !sessionActive || shared;
  els.stopShare.disabled = !shared;
}

function selectedVoice() {
  return voices.find((voice) => (voice.voiceURI || voice.name) === els.voice.value)
    || voices.find((voice) => /google|natural/i.test(voice.name) && /^en/i.test(voice.lang))
    || null;
}

function fillVoices() {
  if (!("speechSynthesis" in window)) return;
  voices = window.speechSynthesis.getVoices?.() || [];
  const savedVoice = String(saved.voice || "");
  els.voice.replaceChildren();
  const fallback = document.createElement("option"); fallback.value = ""; fallback.textContent = "System default"; els.voice.append(fallback);
  for (const voice of voices) {
    const option = document.createElement("option");
    option.value = voice.voiceURI || voice.name;
    option.textContent = `${voice.name}${voice.lang ? ` (${voice.lang})` : ""}`;
    els.voice.append(option);
  }
  if ([...els.voice.options].some((option) => option.value === savedVoice)) els.voice.value = savedVoice;
}

function stopRecognition() {
  clearTimeout(restartTimer);
  const active = recognition;
  recognition = null;
  if (!active) return;
  active.onend = null;
  active.onerror = null;
  try { active.stop(); } catch { /* already stopped */ }
}

export function stopSpeaking() {
  speechToken += 1;
  window.speechSynthesis?.cancel();
  speaking = false;
}

export function speakText(text, onComplete) {
  stopRecognition();
  const queue = speechChunks(text);
  if (!("speechSynthesis" in window) || !queue.length) {
    els.caption.textContent = String(text).slice(0, 500);
    onComplete?.();
    return false;
  }
  stopSpeaking();
  const token = ++speechToken;
  speaking = true;
  setVisual("speaking", "Speaking…", queue[0]);
  const next = () => {
    if (token !== speechToken) return;
    const chunk = queue.shift();
    if (!chunk) {
      speaking = false;
      onComplete?.();
      return;
    }
    els.caption.textContent = chunk;
    const utterance = new SpeechSynthesisUtterance(chunk);
    const voice = selectedVoice();
    utterance.lang = voice?.lang || document.documentElement.lang || navigator.language || "en-US";
    utterance.rate = Number(els.rate.value) || 1;
    utterance.pitch = 1;
    if (voice) utterance.voice = voice;
    utterance.onend = next;
    utterance.onerror = () => { speaking = false; onComplete?.(); };
    window.speechSynthesis.speak(utterance);
  };
  next();
  return true;
}

async function authedJson(path, options = {}) {
  if (!user) throw new Error("Please sign in again.");
  let response;
  try {
    response = await fetch(`${API}${path}`, {
      ...options,
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
    });
  } catch { throw new Error("Could not reach the CodeInit AI service."); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || data.error || `AI service error ${response.status}.`);
  return data;
}

async function loadModels() {
  setVisual("thinking", "Connecting to Gemini…");
  const provider = (await authedJson("/models")).providers?.gemini;
  available = Boolean(provider?.available && provider.models?.length);
  els.model.replaceChildren();
  for (const id of provider?.models || []) {
    const option = document.createElement("option"); option.value = id; option.textContent = MODEL_LABELS[id] || id; els.model.append(option);
  }
  const ids = [...els.model.options].map((option) => option.value);
  els.model.value = ids.includes(saved.model) ? saved.model : (provider?.default && ids.includes(provider.default) ? provider.default : ids[0] || "");
  if (typeof provider?.left === "number") els.quota.textContent = `${provider.left}${provider.dailyLimit ? `/${provider.dailyLimit}` : ""} left`;
  else if (provider?.unlimited) els.quota.textContent = "Unlimited";
  syncControls();
  setVisual(available ? "ready" : "error", available ? "Ready when you are" : "Gemini is unavailable", available ? "Tap Start for a hands-free conversation." : "Try again later.");
}

async function requestMicrophonePermission() {
  if (!SpeechRecognition) return false;
  if (!navigator.mediaDevices?.getUserMedia) return true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const track of stream.getTracks?.() || []) track.stop();
    return true;
  } catch { return false; }
}

export async function startScreenShare() {
  if (!navigator.mediaDevices?.getDisplayMedia || screenStream) return Boolean(screenStream);
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 5, max: 10 }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    screenStream = stream;
    els.screen.srcObject = stream;
    await els.screen.play?.();
    stream.getVideoTracks?.()[0]?.addEventListener?.("ended", () => stopScreenShare());
    updateScreenState(true);
    if (sessionActive && !speaking && !recognition && !busy) listenSoon();
    return true;
  } catch {
    updateScreenState(false);
    return false;
  }
}

export function stopScreenShare() {
  const stream = screenStream;
  screenStream = null;
  for (const track of stream?.getTracks?.() || []) track.stop();
  els.screen.srcObject = null;
  updateScreenState(false);
}

export function captureScreen() {
  if (!screenStream || !els.screen.videoWidth || !els.screen.videoHeight) return null;
  const scale = Math.min(1, MAX_SCREEN_WIDTH / els.screen.videoWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(els.screen.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(els.screen.videoHeight * scale));
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Screen capture is unavailable.");
  context.drawImage(els.screen, 0, 0, canvas.width, canvas.height);
  const data = (canvas.toDataURL("image/jpeg", 0.68).split(",")[1] || "");
  if (!data || data.length > MAX_SCREEN_DATA_CHARS) throw new Error("The screen snapshot is too large. Share a smaller window.");
  return { mimeType: "image/jpeg", data };
}

function describeControl(element) {
  const tag = element.tagName?.toLowerCase() || "control";
  if (tag === "select") {
    const options = [...(element.options || [])].slice(0, 15).map((o) => String(o.textContent).trim()).filter(Boolean);
    const chosen = element.selectedOptions?.[0]?.textContent || element.value || "";
    return `dropdown (now "${String(chosen).trim().slice(0, 40)}"; options: ${options.join(" | ")})`;
  }
  if (isToggle(element)) return `${element.type || element.getAttribute?.("role")} (${element.checked || element.getAttribute?.("aria-checked") === "true" ? "on" : "off"})`;
  if (isTextField(element)) return `${tag === "textarea" ? "text area" : "text box"}${element.value ? ` (has "${String(element.value).slice(0, 40)}")` : ""}`;
  return tag === "a" ? "link" : tag;
}

function pageText(doc) {
  const root = doc.querySelector?.("main") || doc.body;
  return String(root?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 1200);
}

// Describes the controlled page (workspace window, or this page) with numbered controls for Gemini.
function safeControlMap() {
  pageTargets.clear();
  const doc = targetDoc();
  const lines = [];
  for (const element of [...(doc.querySelectorAll?.(CONTROLS) || [])]) {
    if (lines.length >= 60) break;
    // The assistant's own buttons stay in the map (e.g. "new conversation"), except the yes/no prompt.
    if (element.disabled || element.type === "password" || element.type === "hidden" || element.id?.startsWith("va-action")) continue;
    const rect = element.getBoundingClientRect?.();
    if (rect && (!rect.width || !rect.height)) continue;
    const label = rawLabel(element).slice(0, 80);
    if (!label) continue;
    const token = `e${lines.length + 1}`;
    pageTargets.set(token, element);
    lines.push(`${token}: ${describeControl(element)} — ${label}`);
  }
  const where = doc === document ? "this assistant page (no workspace window open yet)" : "the workspace window";
  const path = targetWin().location?.pathname || "";
  const text = pageText(doc);
  const head = `\n\nPage you control: ${where}, "${String(doc.title || "").slice(0, 80)}" at ${path}.${text ? `\nVisible text: ${text}` : ""}`;
  return `${head}${lines.length ? `\nControls:\n${lines.join("\n")}` : ""}`.slice(0, 5200);
}

const resolveTarget = (step) => step.element || (step.target ? pageTargets.get(step.target) : findControl(step.label, step.type === "type" ? "field" : step.type === "select" ? "select" : step.type === "check" ? "toggle" : "click"));

function describeStep(step) {
  if (step.type === "open") return `open ${new URL(step.url).hostname}`;
  if (step.type === "page") return `open ${step.path}`;
  if (step.type === "scroll") return `scroll ${step.direction}`;
  if (["back", "forward", "reload"].includes(step.type)) return `go ${step.type}`;
  const target = resolveTarget(step);
  const label = target ? rawLabel(target) : step.label || step.target;
  if (step.type === "type") return `type into ${label}`;
  if (step.type === "select") return `choose ${step.option} in ${label}`;
  if (step.type === "check") return `${step.checked === false ? "untick" : "tick"} ${label}`;
  return `${step.type} ${label}`;
}

function isRisky(step) {
  if (!["click", "submit", "check", "select"].includes(step.type)) return false;
  const target = resolveTarget(step);
  return RISKY.test(target ? rawLabel(target) : step.label || "") || (step.type === "select" && RISKY.test(step.option));
}

const eventFor = (element, type, init = {}) => {
  const view = element.ownerDocument?.defaultView;
  const Ctor = (type.startsWith("key") ? view?.KeyboardEvent || globalThis.KeyboardEvent : null) || view?.Event || Event;
  return new Ctor(type, { bubbles: true, cancelable: true, ...init });
};

function typeText(element, text) {
  if (!isTextField(element) && !["INPUT", "TEXTAREA"].includes(element.tagName)) return false;
  if (element.type === "password") return false;
  element.focus?.();
  if (element.isContentEditable) element.textContent = text;
  else element.value = text;
  element.dispatchEvent(eventFor(element, "input"));
  element.dispatchEvent(eventFor(element, "change"));
  return true;
}

function pressEnter(element) {
  const down = eventFor(element, "keydown", { key: "Enter", code: "Enter" });
  const handled = element.dispatchEvent(down) === false || down.defaultPrevented;
  element.dispatchEvent(eventFor(element, "keyup", { key: "Enter", code: "Enter" }));
  const form = element.form || element.closest?.("form");
  if (!handled && form) form.requestSubmit ? form.requestSubmit() : form.submit();
}

function submitFrom(element) {
  const form = element.form || element.closest?.("form");
  if (form) form.requestSubmit ? form.requestSubmit() : form.submit();
  else if (element.tagName === "BUTTON" || element.type === "submit") element.click();
  else pressEnter(element);
}

// Runs one step. Returns true, "navigated" (this page is leaving), or a short reason it could not run.
async function runStep(step) {
  if (step.type === "open") {
    const opened = openSite(step.url);
    if (opened === "blocked") {
      // Pop-ups blocked (no click gesture): go to the site in this tab so the command still works.
      activity("assistant", `${step.say || describeStep(step)} (same tab — allow pop-ups to keep the assistant open)`);
      endSession(false);
      window.location?.assign?.(safeUrl(step.url));
      return "navigated";
    }
    return opened === true || "blocked";
  }
  if (step.type === "scroll") return scrollPage(step.direction);
  if (step.type === "close") { closeWorkspace(); return true; }
  if (step.type === "page") {
    const result = await openPage(step.path);
    return result === true ? true
      : result === "blocked" ? "open that page because pop-ups are blocked. Allow pop-ups for this site and ask again"
      : result === "isolated" ? "control that page; it opened, but it is isolated from the assistant"
      : "open that page";
  }
  const win = targetWin();
  if (["back", "forward", "reload"].includes(step.type)) {
    const before = snapshot();
    if (step.type === "reload") win.location?.reload?.();
    else win.history?.[step.type]?.();
    await afterChange(before);
    return true;
  }
  const element = resolveTarget(step);
  if (!element || element.isConnected === false) return `find ${step.label || "that control"}`;
  const before = snapshot();
  element.scrollIntoView?.({ block: "center", behavior: "smooth" });
  if (step.type === "click") { element.click(); await afterChange(before); }
  else if (step.type === "focus") element.focus?.();
  else if (step.type === "type") {
    if (!typeText(element, step.text)) return `type into ${rawLabel(element)}`;
    if (step.enter) { pressEnter(element); await afterChange(before); }
  } else if (step.type === "select") {
    const option = optionFor(element, step.option);
    if (element.tagName !== "SELECT" || !option) return `find ${step.option} in ${rawLabel(element)}`;
    element.value = option.value;
    element.dispatchEvent(eventFor(element, "input"));
    element.dispatchEvent(eventFor(element, "change"));
  } else if (step.type === "check") {
    const on = element.checked ?? element.getAttribute?.("aria-checked") === "true";
    if (Boolean(on) !== (step.checked !== false)) element.click();
  } else if (step.type === "submit") { submitFrom(element); await afterChange(before); }
  else return "do that";
  return true;
}

// Runs steps in order. A risky step pauses the run until the user says yes (confirmed covers that one step).
export async function runSteps(steps, confirmed = false) {
  let done = 0;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (!confirmed && isRisky(step)) { offerSteps(steps.slice(i)); return { done, paused: describeStep(step) }; }
    confirmed = false;
    const result = await runStep(step);
    if (result === "navigated") return { done, navigated: true };
    if (result !== true) return { done, failed: typeof result === "string" ? result : describeStep(step) };
    done += 1;
  }
  return { done };
}

function offerSteps(steps) {
  pendingSteps = steps;
  els.actionText.textContent = `The assistant wants to ${describeStep(steps[0])}.`;
  els.action.hidden = false;
}

export async function executePendingAction() {
  const steps = pendingSteps;
  pendingSteps = null;
  els.action.hidden = true;
  if (!steps) return false;
  const result = await runSteps(steps, true);
  return !result.failed && !result.paused;
}

function cancelPendingAction() {
  pendingSteps = null;
  els.action.hidden = true;
}

function listenSoon(delay = 0) {
  clearTimeout(restartTimer);
  if (!sessionActive) {
    if (!busy && !speaking && available) setVisual("ready", "Ready when you are", "Tap Start for a hands-free conversation.");
    return;
  }
  if (busy || speaking || recognition) return;
  restartTimer = setTimeout(() => startListening(), delay);
}

export function startListening() {
  if (!sessionActive || busy || speaking || recognition || !SpeechRecognition) return false;
  const instance = new SpeechRecognition();
  recognition = instance;
  let finalText = "";
  let failed = false;
  instance.lang = navigator.language || "en-US";
  instance.interimResults = true;
  instance.continuous = false;
  instance.onstart = () => {
    els.micState.textContent = "● Microphone listening";
    setVisual("listening", "Listening…", "Say “see my screen” whenever you want visual help.");
  };
  instance.onresult = (event) => {
    let transcript = "";
    for (const result of event.results) {
      transcript += result[0]?.transcript || "";
      if (result.isFinal) finalText += result[0]?.transcript || "";
    }
    if (transcript.trim()) els.caption.textContent = transcript.trim();
  };
  instance.onerror = (event) => {
    failed = true;
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      endSession(false);
      setVisual("error", "Microphone permission denied", "Allow microphone access, then tap Start again.");
    }
  };
  instance.onend = () => {
    if (recognition !== instance) return;
    recognition = null;
    els.micState.textContent = "● Microphone ready";
    if (!sessionActive) return;
    if (!failed && finalText.trim()) handleSpoken(finalText.trim());
    else if (!failed) listenSoon();
    else if (sessionActive) listenSoon(150);
  };
  instance.start();
  return true;
}

async function sendQuestion(text, useScreen = false) {
  if (busy || !sessionActive || !user || !available) return false;
  const spoken = redactSecrets(text.trim());
  if (!spoken) { listenSoon(); return false; }
  stopRecognition();
  let image = null;
  if (useScreen) {
    try { image = captureScreen(); }
    catch (error) {
      speakText(error.message || "I could not capture the screen.", () => listenSoon());
      return false;
    }
    if (!image) {
      els.allowScreen.hidden = false;
      speakText("Your screen is not shared. Tap Allow screen sharing, then say see my screen again.", () => listenSoon());
      return false;
    }
  }
  // Ordinary voice commands need the same safe map as screen questions so requests such as
  // "open Tools" can resolve to a real, current CodeInit control without arbitrary selectors.
  const controls = safeControlMap();
  const requestText = controls
    ? `${spoken.slice(0, Math.max(0, MAX_MESSAGE_CHARS - controls.length))}${controls}`
    : spoken;
  history.push({ role: "user", content: requestText });
  history = boundedMessages(history);
  activity("user", spoken);
  busy = true;
  syncControls();
  setVisual(useScreen ? "screen" : "thinking", useScreen ? "Looking at your screen…" : "Thinking with Gemini…", spoken);
  try {
    const data = await authedJson(image ? "/voice/vision" : "/chat", {
      method: "POST",
      body: JSON.stringify({
        provider: "gemini",
        codeInitTag: TAGS.includes(els.tag.value) ? els.tag.value : "veera",
        model: els.model.value,
        system: SYSTEM,
        messages: boundedMessages(history),
        temperature: 0.4,
        maxTokens: 1024,
        ...(image ? { image } : {}),
      }),
    });
    if (typeof data.text !== "string" || !data.text.trim()) throw new Error("Gemini returned an empty answer.");
    const parsed = parseAction(data.text.trim());
    const answer = parsed.text || "Done.";
    history.push({ role: "assistant", content: answer });
    history = boundedMessages(history);
    activity("assistant", answer);
    if (typeof data.left === "number") els.quota.textContent = `${data.left} left`;
    // Steps run right away; only risky ones (delete, sign out, pay…) wait for a yes.
    let spokenAnswer = answer;
    if (parsed.actions.length) {
      setVisual("thinking", "Working on it…", answer);
      const result = await runSteps(parsed.actions);
      if (result.navigated) { busy = false; return true; }
      if (result.paused) spokenAnswer = `${answer} Say yes to ${result.paused}, or no to cancel.`;
      else if (result.failed) spokenAnswer = `${answer} I couldn't ${result.failed}.`;
    } else if (parsed.marked) spokenAnswer = `${answer} That action is not available right now.`;
    busy = false;
    syncControls();
    speakText(spokenAnswer, () => listenSoon());
  } catch (error) {
    if (history.at(-1)?.role === "user") history.pop();
    busy = false;
    syncControls();
    activity("error", error.message || "The assistant could not answer.");
    speakText(error.message || "The assistant could not answer. Please try again.", () => listenSoon());
  }
  return true;
}

export function handleSpoken(rawText) {
  const text = rawText.trim();
  if (!text || !sessionActive) return false;
  els.caption.textContent = `You said: ${text}`;
  if (pendingSteps && YES_COMMAND.test(text)) {
    stopRecognition();
    busy = true;
    executePendingAction().then((done) => {
      busy = false;
      speakText(done ? "Done." : "That action is no longer available.", () => listenSoon());
    });
    return true;
  }
  if (pendingSteps && NO_COMMAND.test(text)) {
    cancelPendingAction();
    speakText("Cancelled.", () => listenSoon());
    return true;
  }
  if (STOP_COMMAND.test(text)) {
    endSession(false);
    speakText("Voice session ended. Tap Start whenever you need me.");
    return true;
  }
  if (/\b(stop|end)\b[\s\S]{0,16}\bscreen( sharing)?\b/i.test(text)) {
    stopScreenShare();
    speakText("Screen sharing stopped.", () => listenSoon());
    return true;
  }
  if (SCREEN_COMMAND.test(text)) {
    sendQuestion("Analyze what is visible on my shared screen and help me with the next useful step.", true);
    return true;
  }
  const quick = quickCommand(text);
  if (quick) { runQuick(quick); return true; }
  sendQuestion(text, false);
  return true;
}

export async function startSession() {
  if (sessionActive || starting || !user || !available || !SpeechRecognition) return false;
  starting = true;
  sessionActive = true;
  syncControls();
  els.sessionState.hidden = false;
  els.sessionActions.hidden = false;
  setVisual("permission", "Requesting permissions…", "Allow microphone and screen access in your browser.");

  // Both calls begin directly from the Start click so browser transient-activation rules are met.
  const screenPermission = startScreenShare();
  const microphonePermission = requestMicrophonePermission();
  const [screenReady, microphoneReady] = await Promise.all([screenPermission, microphonePermission]);
  starting = false;
  if (!microphoneReady) {
    endSession(false);
    setVisual("error", "Microphone permission denied", "Allow microphone access, then tap Start again.");
    return false;
  }
  updateScreenState(screenReady);
  syncControls();
  speakText(
    screenReady
      ? "Hi, I am your Code Init assistant. I am ready to help. Say see my screen whenever you want visual guidance."
      : "Hi, I am your Code Init assistant. I am ready to help. Screen sharing was not enabled, but you can allow it at any time.",
    () => listenSoon(100),
  );
  return true;
}

export function endSession(clearHistory = false) {
  sessionActive = false;
  starting = false;
  stopRecognition();
  stopSpeaking();
  stopScreenShare();
  cancelPendingAction();
  if (clearHistory) history = [];
  els.sessionState.hidden = true;
  els.sessionActions.hidden = true;
  els.allowScreen.hidden = true;
  els.micState.textContent = "○ Microphone ready";
  syncControls();
  setVisual("ready", "Ready when you are", "Tap Start for a hands-free conversation.");
}

function resetConversation() {
  history = [];
  activity("system", "New conversation");
  cancelPendingAction();
  if (sessionActive) speakText("New conversation started. What would you like help with?", () => listenSoon());
  else setVisual("ready", "Ready when you are", "Tap Start for a new conversation.");
}

function applySaved() {
  if (TAGS.includes(saved.tag)) els.tag.value = saved.tag;
  if ([...els.rate.options].some((option) => option.value === saved.rate)) els.rate.value = saved.rate;
  fillVoices();
  const ids = [...els.model.options].map((option) => option.value);
  if (ids.includes(saved.model)) els.model.value = saved.model;
}
fillVoices();
prefs("voice", LEGACY).then((data) => { saved = data; applySaved(); });
window.speechSynthesis?.addEventListener?.("voiceschanged", fillVoices);
if (!SpeechRecognition) setVisual("error", "Voice input is not supported", "Use Chrome or Edge with microphone permission.");

els.start.addEventListener("click", () => sessionActive ? (recognition ? stopRecognition() : listenSoon(0)) : startSession());
els.allowScreen.addEventListener("click", startScreenShare);
els.stopShare.addEventListener("click", stopScreenShare);
els.stopSession.addEventListener("click", () => endSession(false));
els.actionConfirm.addEventListener("click", async () => {
  const done = await executePendingAction();
  if (sessionActive) speakText(done ? "Done." : "That action is no longer available.", () => listenSoon());
});
els.actionCancel.addEventListener("click", () => {
  cancelPendingAction();
  if (sessionActive) speakText("Cancelled.", () => listenSoon());
});
els.fresh.addEventListener("click", resetConversation);
els.tag.addEventListener("change", () => {
  if (!TAGS.includes(els.tag.value)) els.tag.value = "veera";
  saved.tag = els.tag.value;
  setPrefs("voice", { tag: els.tag.value });
});
els.model.addEventListener("change", () => { saved.model = els.model.value; setPrefs("voice", { model: els.model.value }); });
els.voice.addEventListener("change", () => { saved.voice = els.voice.value; setPrefs("voice", { voice: els.voice.value }); });
els.rate.addEventListener("change", () => { saved.rate = els.rate.value; setPrefs("voice", { rate: els.rate.value }); });
window.addEventListener?.("beforeunload", () => endSession(false));

let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
onAuthStateChanged(getAuth(app), (nextUser) => {
  if (!nextUser) {
    user = null; available = false; syncControls();
    setVisual("error", "Sign in to use the assistant", "Return to CodeInit login, then come back.");
    return;
  }
  user = nextUser;
  loadModels().catch((error) => {
    available = false; syncControls();
    setVisual("error", error.message || "Could not connect to Gemini.", "Try again in a moment.");
  });
});

if (window.__vaMock) window.__vaMock({
  startSession, endSession, startListening, handleSpoken, sendQuestion, speakText, stopSpeaking,
  speechChunks, boundedMessages, redactSecrets, startScreenShare, stopScreenShare, captureScreen,
  parseAction, executePendingAction, quickCommand, resolveSite, resolvePage, pagePath, runSteps,
});
