// Code Init AI Voice Assistant: browser voice I/O + authenticated Cloudflare/Google Gemini chat.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

const API = "https://codeinit-genai.cloudgcp08.workers.dev";
const SYSTEM = "You are Code Init's friendly AI voice assistant. Help users reason through coding, cloud, DevOps, learning, debugging, and solution design. Give accurate, practical answers in short spoken-friendly paragraphs. Ask one concise clarifying question when essential. Never claim you ran code or accessed systems you cannot access.";
const TAGS = ["vardan", "veera", "abi"];
const MODEL_LABELS = {
  "gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite",
  "gemini-3.7-flash": "Gemini 3.7 Flash",
  "gemini-3.6-flash": "Gemini 3.6 Flash",
  "gemini-3.5-flash": "Gemini 3.5 Flash",
  "gemini-3.1-flash-lite": "Gemini 3.1 Flash-Lite",
};
const STORE = {
  tag: "ci-voice-tag",
  model: "ci-voice-model",
  voice: "ci-voice-output",
  autoSpeak: "ci-voice-auto-speak",
};
const MAX_HISTORY = 16;
const MAX_MESSAGE_CHARS = 7800;
const MAX_TOTAL_CHARS = 55000;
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
  status: $("va-status"), support: $("va-support"), orb: $("va-orb"), quota: $("va-quota"),
  mic: $("va-mic"), stop: $("va-stop"), fresh: $("va-new"), tag: $("va-tag"),
  model: $("va-model"), voice: $("va-voice"), autoSpeak: $("va-auto-speak"),
  log: $("va-log"), empty: $("va-empty"), form: $("va-form"), text: $("va-text"), send: $("va-send"),
};

let user = null;
let history = [];
let busy = false;
let recognition = null;
let speaking = false;
let available = false;
let voices = [];
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export function redactSecrets(text) {
  return String(text)
    .replace(/((?:api[_-]?key|secret|token|password)\s*[=:]\s*)(["'])([^"']{4,})\2/gi, "$1$2<hidden>$2")
    .replace(/\bAIza[0-9A-Za-z_-]{10,}\b/g, "<hidden>")
    .replace(/\b(?:sk|ghp|hf)_[0-9A-Za-z_-]{12,}\b/g, "<hidden>");
}

export function boundedMessages(turns) {
  const messages = turns.slice(-MAX_HISTORY).map((turn) => ({
    role: turn.role,
    content: String(turn.content).slice(0, MAX_MESSAGE_CHARS),
  }));
  let total = messages.reduce((sum, turn) => sum + turn.content.length, 0);
  while (messages.length > 1 && total > MAX_TOTAL_CHARS) total -= messages.shift().content.length;
  while (messages.length > 1 && messages[0].role !== "user") messages.shift();
  return messages;
}

function setStatus(text, state = "idle") {
  els.status.textContent = text;
  els.status.dataset.state = state;
  els.orb.dataset.state = state;
}

function readyStatus() {
  if (speaking) return setStatus("Speaking…", "speaking");
  if (recognition) return setStatus("Listening…", "listening");
  if (busy) return setStatus("Thinking with Gemini…", "thinking");
  setStatus(available ? "Ready to talk" : "Gemini is unavailable", available ? "ready" : "error");
}

function syncControls() {
  const ready = Boolean(user && available && els.model.value);
  els.send.disabled = !ready || busy;
  els.mic.disabled = !ready || busy || !SpeechRecognition;
  els.model.disabled = !ready || busy;
  els.tag.disabled = !user || busy;
  els.stop.disabled = !speaking;
}

function addMessage(role, text) {
  els.empty?.remove();
  const row = document.createElement("article");
  row.className = `va-message va-${role}`;
  row.dataset.role = role;
  const who = document.createElement("span");
  who.className = "va-who";
  who.textContent = role === "user" ? "You" : role === "assistant" ? "CodeInit AI" : "Error";
  const body = document.createElement("div");
  body.className = "va-bubble";
  body.textContent = text;
  row.append(who, body);
  els.log.append(row);
  els.log.scrollTop = els.log.scrollHeight;
  return row;
}

async function authedJson(path, options = {}) {
  if (!user) throw new Error("Please sign in again.");
  let response;
  try {
    response = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${await user.getIdToken()}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error("Could not reach the CodeInit AI service.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || data.error || `AI service error ${response.status}.`);
  return data;
}

async function loadModels() {
  setStatus("Connecting to Gemini…", "thinking");
  const data = await authedJson("/models");
  const provider = data.providers?.gemini;
  available = Boolean(provider?.available && provider.models?.length);
  els.model.replaceChildren();
  for (const id of provider?.models || []) {
    const option = document.createElement("option");
    option.value = id;
    option.textContent = MODEL_LABELS[id] || id;
    els.model.append(option);
  }
  const saved = localStorage.getItem(STORE.model);
  const ids = [...els.model.options].map((option) => option.value);
  els.model.value = ids.includes(saved) ? saved : (provider?.default && ids.includes(provider.default) ? provider.default : ids[0] || "");
  if (typeof provider?.left === "number") {
    els.quota.textContent = `${provider.left}${provider.dailyLimit ? `/${provider.dailyLimit}` : ""} left`;
  }
  syncControls();
  readyStatus();
}

function selectedVoice() {
  return voices.find((voice) => (voice.voiceURI || voice.name) === els.voice.value) || null;
}

function fillVoices() {
  if (!("speechSynthesis" in window)) return;
  voices = window.speechSynthesis.getVoices?.() || [];
  const saved = localStorage.getItem(STORE.voice) || els.voice.value;
  els.voice.replaceChildren();
  const fallback = document.createElement("option");
  fallback.value = "";
  fallback.textContent = "System default";
  els.voice.append(fallback);
  for (const voice of voices) {
    const option = document.createElement("option");
    option.value = voice.voiceURI || voice.name;
    option.textContent = `${voice.name}${voice.lang ? ` (${voice.lang})` : ""}`;
    els.voice.append(option);
  }
  if ([...els.voice.options].some((option) => option.value === saved)) els.voice.value = saved;
}

export function stopSpeaking(updateStatus = true) {
  window.speechSynthesis?.cancel();
  speaking = false;
  els.stop.disabled = true;
  if (updateStatus) readyStatus();
}

export function speakText(text) {
  if (!els.autoSpeak.checked || !("speechSynthesis" in window) || !text.trim()) return false;
  stopSpeaking(false);
  const utterance = new SpeechSynthesisUtterance(text.slice(0, 5000));
  utterance.lang = selectedVoice()?.lang || document.documentElement.lang || navigator.language || "en-US";
  const voice = selectedVoice();
  if (voice) utterance.voice = voice;
  utterance.onstart = () => { speaking = true; syncControls(); readyStatus(); };
  const finish = () => { speaking = false; syncControls(); readyStatus(); };
  utterance.onend = finish;
  utterance.onerror = finish;
  speaking = true;
  syncControls();
  readyStatus();
  window.speechSynthesis.speak(utterance);
  return true;
}

export async function sendMessage(rawText) {
  if (busy || !available || !user) return false;
  const text = redactSecrets(String(rawText).trim());
  if (!text) return false;
  stopSpeaking(false);
  addMessage("user", text);
  history.push({ role: "user", content: text });
  history = boundedMessages(history);
  els.text.value = "";
  els.text.style.height = "";
  busy = true;
  syncControls();
  readyStatus();
  try {
    const data = await authedJson("/chat", {
      method: "POST",
      body: JSON.stringify({
        provider: "gemini",
        codeInitTag: TAGS.includes(els.tag.value) ? els.tag.value : "veera",
        model: els.model.value,
        system: SYSTEM,
        messages: boundedMessages(history),
        temperature: 0.4,
        maxTokens: 1024,
      }),
    });
    if (typeof data.text !== "string" || !data.text.trim()) throw new Error("Gemini returned an empty answer.");
    const answer = data.text.trim();
    history.push({ role: "assistant", content: answer });
    history = boundedMessages(history);
    addMessage("assistant", answer);
    if (typeof data.left === "number") els.quota.textContent = `${data.left} left`;
    speakText(answer);
  } catch (error) {
    if (history.at(-1)?.role === "user") history.pop();
    addMessage("error", error.message || "The assistant could not answer.");
  } finally {
    busy = false;
    syncControls();
    readyStatus();
  }
  return true;
}

function stopListening() {
  if (recognition) recognition.stop();
}

export function startListening() {
  if (!SpeechRecognition || busy || !available || !user) return false;
  if (recognition) { stopListening(); return true; }
  stopSpeaking(false);
  const instance = new SpeechRecognition();
  recognition = instance;
  let shouldSend = false;
  let failed = false;
  const before = els.text.value.trim();
  instance.lang = navigator.language || "en-US";
  instance.interimResults = true;
  instance.continuous = false;
  instance.onstart = () => {
    els.mic.setAttribute("aria-pressed", "true");
    els.mic.setAttribute("aria-label", "Stop listening");
    readyStatus();
  };
  instance.onresult = (event) => {
    let transcript = "";
    for (const result of event.results) {
      transcript += result[0]?.transcript || "";
      if (result.isFinal) shouldSend = true;
    }
    els.text.value = [before, transcript.trim()].filter(Boolean).join(" ");
    els.text.style.height = "auto";
    els.text.style.height = `${Math.min(els.text.scrollHeight || 0, 160)}px`;
  };
  instance.onerror = (event) => {
    failed = true;
    shouldSend = false;
    const denied = event.error === "not-allowed" || event.error === "service-not-allowed";
    setStatus(denied ? "Microphone permission was denied" : "I could not hear that. Try again.", "error");
  };
  instance.onend = () => {
    recognition = null;
    els.mic.setAttribute("aria-pressed", "false");
    els.mic.setAttribute("aria-label", "Start listening");
    syncControls();
    const text = els.text.value.trim();
    if (!failed && shouldSend && text && text !== before) sendMessage(text);
    else if (!failed) readyStatus();
  };
  syncControls();
  instance.start();
  return true;
}

function newConversation() {
  stopListening();
  stopSpeaking(false);
  history = [];
  els.log.replaceChildren();
  const empty = document.createElement("div");
  empty.className = "va-empty";
  empty.id = "va-empty";
  const title = document.createElement("strong");
  title.textContent = "How can I help?";
  const note = document.createElement("span");
  note.textContent = "Ask about code, cloud, DevOps, learning, debugging, or a solution you are building.";
  empty.append(title, note);
  els.log.append(empty);
  els.empty = empty;
  els.text.value = "";
  readyStatus();
}

const savedTag = localStorage.getItem(STORE.tag);
if (TAGS.includes(savedTag)) els.tag.value = savedTag;
els.autoSpeak.checked = localStorage.getItem(STORE.autoSpeak) !== "false";
fillVoices();
if ("speechSynthesis" in window) {
  window.speechSynthesis.addEventListener?.("voiceschanged", fillVoices);
} else {
  els.autoSpeak.checked = false;
  els.autoSpeak.disabled = true;
  els.voice.disabled = true;
  els.stop.hidden = true;
}
if (!SpeechRecognition) {
  els.support.textContent = "Voice input is not supported in this browser. You can still type and receive spoken replies.";
}

els.form.addEventListener("submit", (event) => { event.preventDefault(); sendMessage(els.text.value); });
els.text.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); els.form.requestSubmit(); }
});
els.text.addEventListener("input", () => {
  els.text.style.height = "auto";
  els.text.style.height = `${Math.min(els.text.scrollHeight || 0, 160)}px`;
});
els.mic.addEventListener("click", startListening);
els.stop.addEventListener("click", () => stopSpeaking());
els.fresh.addEventListener("click", newConversation);
els.tag.addEventListener("change", () => {
  if (!TAGS.includes(els.tag.value)) els.tag.value = "veera";
  localStorage.setItem(STORE.tag, els.tag.value);
});
els.model.addEventListener("change", () => localStorage.setItem(STORE.model, els.model.value));
els.voice.addEventListener("change", () => localStorage.setItem(STORE.voice, els.voice.value));
els.autoSpeak.addEventListener("change", () => {
  localStorage.setItem(STORE.autoSpeak, String(els.autoSpeak.checked));
  if (!els.autoSpeak.checked) stopSpeaking();
});

let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
onAuthStateChanged(getAuth(app), (nextUser) => {
  if (!nextUser) {
    user = null;
    available = false;
    syncControls();
    setStatus("Sign in to use the assistant", "error");
    return;
  }
  user = nextUser;
  loadModels().catch((error) => {
    available = false;
    syncControls();
    setStatus(error.message || "Could not connect to Gemini.", "error");
  });
});

if (window.__vaMock) window.__vaMock({ sendMessage, startListening, speakText, stopSpeaking, boundedMessages, redactSecrets });
