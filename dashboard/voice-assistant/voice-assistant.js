// Code Init voice-first assistant: one Start orb, browser voice I/O, Cloudflare + Google Gemini.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { prefs, setPrefs } from "../../shared/account-store.js";

const API = "https://codeinit-genai.cloudgcp08.workers.dev";
const SYSTEM = `You are Code Init's friendly voice-first assistant. Help with coding, cloud, DevOps, learning, debugging, and solution design. Reply in short, natural spoken paragraphs. Ask one concise clarification only when essential. Never claim you accessed anything not supplied. When the user asks to open a website, append [[action:{"type":"open","url":"https://..."}]]. When the request includes a safe-control map and the user asks to go to, select, press, focus, type, or scroll, use the matching safe control and append exactly one marker: [[action:{"type":"scroll","direction":"down"}]], [[action:{"type":"click","target":"e1"}]], [[action:{"type":"focus","target":"e1"}]], or [[action:{"type":"type","target":"e1","text":"safe text"}]]. Actions run immediately, so never propose submitting, deleting, purchasing, changing security settings, or entering secrets.`;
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
const ACTION_RE = /\[\[action:(\{[^\n]+\})\]\]/;
const SCREEN_COMMAND = /\b(see|show|look at|analy[sz]e|check|read)\b[\s\S]{0,30}\b(my |the )?screen\b/i;
const STOP_COMMAND = /^(stop|stop listening|end|end session|goodbye|bye)$/i;
const YES_COMMAND = /^(yes|yeah|yep|confirm|do it|do that|open it|go ahead|proceed|okay|ok)$/i;
const NO_COMMAND = /^(no|nope|cancel|don't|do not)$/i;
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
  actionCancel: $("va-action-cancel"),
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
let pendingAction = null;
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

// Fast local intents: open/search websites, scroll, and click page controls with no AI call and no confirmation.
export function quickCommand(rawText) {
  const text = String(rawText).trim().replace(/[.!?]+$/, "");
  const lower = text.toLowerCase();

  const ytSearch = lower.match(/^(?:play|search|find|watch)\s+(.+?)\s+(?:on|in)\s+you\s?tube$/) || lower.match(/^you\s?tube\s+(?:search\s+)?(?:for\s+)?(.+)$/);
  if (ytSearch) return { type: "open", url: `https://www.youtube.com/results?search_query=${encodeURIComponent(ytSearch[1])}`, say: `Searching YouTube for ${ytSearch[1]}` };
  const webSearch = lower.match(/^(?:google|search(?: google)?(?: for)?)\s+(.+?)(?:\s+on google)?$/);
  if (webSearch) return { type: "open", url: `https://www.google.com/search?q=${encodeURIComponent(webSearch[1])}`, say: `Searching for ${webSearch[1]}` };

  if (/\b(scroll|go|page|move)\s+(to\s+)?(the\s+)?top\b/.test(lower)) return { type: "scroll", direction: "top", say: "Top" };
  if (/\b(scroll|go|page|move)\s+(to\s+)?(the\s+)?bottom\b/.test(lower)) return { type: "scroll", direction: "bottom", say: "Bottom" };
  const scroll = lower.match(/\b(?:scroll|page|move|go)\s+(up|down)\b/) || lower.match(/^(up|down)( more)?$/);
  if (scroll) return { type: "scroll", direction: scroll[1], say: `Scrolling ${scroll[1]}` };

  const open = text.match(/^(?:open|launch|go to|goto|visit|navigate to|take me to|show me)\s+(.+)$/i);
  if (open) {
    const control = findControl(open[1]);
    if (control) return { type: "click", element: control, say: `Opening ${open[1]}` };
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

function controlLabel(element) {
  return String(element.getAttribute?.("aria-label") || element.textContent || element.placeholder || element.value || "")
    .replace(/\s+/g, " ").trim().toLowerCase();
}

// Finds the best visible, enabled control whose label matches the spoken name. Assistant controls are excluded.
function findControl(name) {
  const wanted = String(name).toLowerCase().replace(/\b(the|button|link|tab|option|please)\b/g, " ").replace(/\s+/g, " ").trim();
  if (!wanted) return null;
  let best = null;
  let bestScore = 0;
  for (const element of [...(document.querySelectorAll?.("a[href], button, [role=button], [role=link], [role=tab], summary, input[type=submit], input[type=button]") || [])]) {
    if (element.disabled || element.id?.startsWith("va-")) continue;
    const rect = element.getBoundingClientRect?.();
    if (rect && (!rect.width || !rect.height)) continue;
    const label = controlLabel(element);
    if (!label) continue;
    const score = label === wanted ? 3 : label.startsWith(wanted) ? 2 : label.includes(wanted) ? 1 : 0;
    if (score > bestScore) { best = element; bestScore = score; if (score === 3) break; }
  }
  return best;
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
  const top = direction === "top" ? 0 : direction === "bottom" ? (document.documentElement?.scrollHeight || 1e7) : null;
  if (top !== null) window.scrollTo?.({ top, behavior: "smooth" });
  else window.scrollBy({ top: (direction === "down" ? 1 : -1) * Math.max(300, window.innerHeight * 0.7), behavior: "smooth" });
  return true;
}

function runQuick(command) {
  let result = true;
  if (command.type === "open") result = openSite(command.url);
  else if (command.type === "scroll") result = scrollPage(command.direction);
  else if (command.type === "click") command.element.click();
  if (result === "blocked") {
    // Pop-ups blocked (no click gesture): go to the site in this tab so the command still works.
    activity("assistant", `${command.say} (same tab — allow pop-ups to keep the assistant open)`);
    endSession(false);
    window.location?.assign?.(safeUrl(command.url));
    return true;
  }
  activity("assistant", command.say);
  els.caption.textContent = `✓ ${command.say}`;
  // No spoken reply and no pause: the mic restarts right away for the next command.
  setVisual("listening", "Listening…", `✓ ${command.say}`);
  listenSoon(0);
  return true;
}

export function parseAction(text) {
  const match = String(text).match(ACTION_RE);
  if (!match) return { text: String(text).trim(), action: null };
  let action = null;
  try { action = JSON.parse(match[1]); } catch { action = null; }
  const valid = action && ["scroll", "click", "focus", "type", "open"].includes(action.type)
    && (action.type === "scroll" ? ["up", "down"].includes(action.direction)
      : action.type === "open" ? Boolean(safeUrl(action.url))
      : /^e\d+$/.test(action.target || ""))
    && (action.type !== "type" || (typeof action.text === "string" && action.text.length <= 500));
  return { text: String(text).replace(match[0], "").trim(), action: valid ? action : null };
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

function safeControlMap() {
  pageTargets.clear();
  const lines = [];
  for (const element of [...(document.querySelectorAll?.("a[href], button, input, textarea, select") || [])]) {
    if (lines.length >= 40 || element.disabled || element.type === "password" || element.id?.startsWith("va-action")) continue;
    const rect = element.getBoundingClientRect?.();
    if (rect && (!rect.width || !rect.height)) continue;
    const label = (element.getAttribute?.("aria-label") || element.textContent || element.placeholder || element.id || element.tagName).replace(/\s+/g, " ").trim().slice(0, 100);
    if (!label) continue;
    const token = `e${lines.length + 1}`;
    pageTargets.set(token, element);
    lines.push(`${token}: ${element.tagName.toLowerCase()} — ${label}`);
  }
  return lines.length ? `\n\nSafe controls on the current CodeInit page:\n${lines.join("\n")}` : "";
}

function actionDescription(action) {
  if (action.type === "open") return `open ${new URL(action.url).hostname}`;
  if (action.type === "scroll") return `scroll ${action.direction}`;
  const target = pageTargets.get(action.target);
  const label = target?.getAttribute?.("aria-label") || target?.textContent || target?.placeholder || action.target;
  if (action.type === "type") return `type into ${String(label).trim()}`;
  return `${action.type} ${String(label).trim()}`;
}

function offerAction(action) {
  if (!action || (!["scroll", "open"].includes(action.type) && !pageTargets.has(action.target))) return false;
  pendingAction = action;
  els.actionText.textContent = `The assistant wants to ${actionDescription(action)}.`;
  els.action.hidden = false;
  return true;
}

export function executePendingAction() {
  const action = pendingAction;
  pendingAction = null;
  els.action.hidden = true;
  if (!action) return false;
  if (action.type === "open") return openSite(action.url) === true;
  if (action.type === "scroll") return scrollPage(action.direction);
  const target = pageTargets.get(action.target);
  if (!target?.isConnected) return false;
  if (action.type === "click") target.click();
  else if (action.type === "focus") target.focus();
  else if (action.type === "type" && ["INPUT", "TEXTAREA"].includes(target.tagName) && target.type !== "password") {
    target.focus(); target.value = action.text; target.dispatchEvent(new Event("input", { bubbles: true }));
  } else return false;
  return true;
}

function cancelPendingAction() {
  pendingAction = null;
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
    const answer = parsed.text || "I found a possible action.";
    history.push({ role: "assistant", content: answer });
    history = boundedMessages(history);
    activity("assistant", answer);
    if (typeof data.left === "number") els.quota.textContent = `${data.left} left`;
    // Actions run immediately — no "say yes" confirmation round trip.
    const hasAction = offerAction(parsed.action) && executePendingAction();
    const spokenAnswer = hasAction || !parsed.action ? answer : `${answer} That action is not available right now.`;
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
  if (pendingAction && YES_COMMAND.test(text)) {
    const done = executePendingAction();
    speakText(done ? "Done." : "That action is no longer available.", () => listenSoon());
    return true;
  }
  if (pendingAction && NO_COMMAND.test(text)) {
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
  if (quick) return runQuick(quick);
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
els.actionConfirm.addEventListener("click", () => {
  const done = executePendingAction();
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
  parseAction, executePendingAction, quickCommand, resolveSite,
});
