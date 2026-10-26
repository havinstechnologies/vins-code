// Code Init — Gen AI Playground backend (Cloudflare Worker).
//
//   POST /chat    { provider: "gemini"|"groq", model?, system?, messages:[{role,content}] }
//   GET  /models  -> available providers/models and today's remaining quota
//   /resume/*     -> AI Resume Builder (see handleResume)    /agent/* -> Agentic AI (see agent.js)
//
// Security
// - Every request needs a Firebase ID token (Authorization: Bearer <token>) for project codeinit-bf520.
//   Tokens are verified here (RS256 signature against Google's public keys, issuer, audience, expiry).
// - CORS only allows the Code Init site origins.
// - Gemini uses the official Gemini API with the GEMINI_API_KEY secret (never sent to the browser).
//   Each account gets DAILY_LIMIT Gemini messages per day (stored in KV); "unlimited" turns the cap off.
// - Groq (groq.com) uses the GROQ_API_KEY secret the same way (never sent to the browser).
//   Each account gets GROQ_DAILY_LIMIT Groq messages per day. Only models this key can use are offered.

import { handleAgent } from "./agent.js";
import { handleCli } from "./cli.js";

const FIREBASE_PROJECT = "codeinit-bf520";
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const ALLOWED_ORIGINS = new Set([
  "https://codeinit.site",
  // Code Init Job Applier Chrome extension (ID pinned by the "key" in its manifest.json)
  "chrome-extension://lfbhifanemiohahpkeebdffjbiimgflo",
  "https://codeinit.cloudgcp08.workers.dev",
  "https://codeinit-bf520.web.app",
  "https://codeinit-bf520.firebaseapp.com",
]);
const MODELS = {
  // Tested with the live key on 2026-10-08: only models that answered every time are listed.
  // Removed: gemini-3.8-flash (Google "high demand" 503s), gemma-4-31b-it (timeouts),
  // Pro models (no free quota), 2.5 models (retired for new keys).
  gemini: {
    default: "gemini-3.5-flash-lite",
    allowed: [
      "gemini-3.5-flash-lite", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.5-flash",
      "gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemma-4-26b-a4b-it",
    ],
  },
  // Groq chat models we support, best first. The live list from Groq decides which are offered.
  groq: { default: "openai/gpt-oss-20b", allowed: ["openai/gpt-oss-20b", "openai/gpt-oss-120b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant"] },
};
const MAX_MESSAGES = 40;
const MAX_CHARS = 8000;          // per message
const MAX_TOTAL_CHARS = 60000;   // whole conversation
const MAX_OUTPUT_TOKENS = 1024;   // default
const OUTPUT_TOKENS = [256, 512, 1024, 2048];
const CONNECTION_TAGS = new Set(["vardan", "veera", "abi"]);
const MAX_VISION_BASE64 = 1_600_000;

// ---------- helpers ----------
const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });

// Origins allowed to approve a terminal login (the website only, never an extension).
const CLI_SITE_ORIGINS = new Set(["https://codeinit.site", "https://codeinit.cloudgcp08.workers.dev", "https://codeinit-bf520.web.app", "https://codeinit-bf520.firebaseapp.com"]);

const cors = (origin, env) => {
  const extra = (env.EXTRA_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!origin || !(ALLOWED_ORIGINS.has(origin) || extra.includes(origin))) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
};

const b64urlToBytes = (s) => {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const b64urlJson = (s) => JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));

// ---------- Firebase ID token verification ----------
let jwksCache = { keys: null, exp: 0 };
async function getJwks(fetcher) {
  if (jwksCache.keys && Date.now() < jwksCache.exp) return jwksCache.keys;
  const res = await fetcher(JWKS_URL);
  if (!res.ok) throw new Error("jwks");
  const data = await res.json();
  const maxAge = Number((res.headers.get("cache-control") || "").match(/max-age=(\d+)/)?.[1] || 3600);
  jwksCache = { keys: data.keys || [], exp: Date.now() + Math.min(maxAge, 6 * 3600) * 1000 };
  return jwksCache.keys;
}

export async function verifyFirebaseToken(token, { project = FIREBASE_PROJECT, fetcher = fetch, now = Date.now() } = {}) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("malformed");
  const header = b64urlJson(parts[0]);
  const payload = b64urlJson(parts[1]);
  if (header.alg !== "RS256" || !header.kid) throw new Error("alg");
  const t = Math.floor(now / 1000);
  if (payload.aud !== project) throw new Error("aud");
  if (payload.iss !== `https://securetoken.google.com/${project}`) throw new Error("iss");
  if (typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 128) throw new Error("sub");
  if (!(payload.exp > t - 30)) throw new Error("expired");
  if (!(payload.iat <= t + 300)) throw new Error("iat");
  if (payload.auth_time && payload.auth_time > t + 300) throw new Error("auth_time");
  const jwk = (await getJwks(fetcher)).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("kid");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlToBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw new Error("signature");
  return { uid: payload.sub, email: payload.email || null };
}
export const _resetJwks = () => { jwksCache = { keys: null, exp: 0 }; };

// ---------- input validation ----------
export function validateChat(body) {
  if (!body || typeof body !== "object") return "Invalid request.";
  if (!MODELS[body.provider]) return "Unknown provider.";
  if (body.codeInitTag !== undefined
      && (typeof body.codeInitTag !== "string" || !CONNECTION_TAGS.has(body.codeInitTag))) {
    return "Unknown Code Init connection tag. Use one of: vardan, veera, abi.";
  }
  const model = body.model ?? MODELS[body.provider].default;
  if (!MODELS[body.provider].allowed.includes(model)) return "Unknown model.";
  if (body.system !== undefined && (typeof body.system !== "string" || body.system.length > 4000)) return "System prompt is too long.";
  if (body.temperature !== undefined && !(typeof body.temperature === "number" && body.temperature >= 0 && body.temperature <= 1.5)) return "Creativity must be between 0 and 1.5.";
  if (body.maxTokens !== undefined && !OUTPUT_TOKENS.includes(body.maxTokens)) return "Unknown answer length.";
  if (!Array.isArray(body.messages) || !body.messages.length || body.messages.length > MAX_MESSAGES) return `Send 1 to ${MAX_MESSAGES} messages.`;
  let total = 0;
  for (const m of body.messages) {
    if (!m || !["user", "assistant"].includes(m.role) || typeof m.content !== "string" || !m.content.trim()) return "Each message needs a role and text.";
    if (m.content.length > MAX_CHARS) return `Each message can be at most ${MAX_CHARS} characters.`;
    total += m.content.length;
  }
  if (total > MAX_TOTAL_CHARS) return "This conversation is too long. Start a new chat.";
  if (body.messages[body.messages.length - 1].role !== "user") return "The last message must be from the user.";
  return null;
}

// ---------- daily quota (KV) ----------
const today = () => new Date().toISOString().slice(0, 10);
async function quota(env, uid, provider = "gemini") {
  const raw = provider === "groq" ? env.GROQ_DAILY_LIMIT : env.DAILY_LIMIT;
  if (isUnlimited(raw)) return UNLIMITED;
  const limit = Number(raw || 30);
  const key = provider === "groq" ? `gq:${today()}:${uid}` : `q:${today()}:${uid}`;
  const used = Number((await env.QUOTA.get(key)) || 0);
  return { key, used, limit, left: Math.max(0, limit - used) };
}
async function spend(env, q) {
  if (q.unlimited) return;
  await env.QUOTA.put(q.key, String(q.used + 1), { expirationTtl: 60 * 60 * 48 });
}
// A daily limit set to "unlimited" (or 0) turns the cap off: nothing is counted or blocked.
// Upstream providers can still rate-limit; those errors are passed on as "busy, try again".
function isUnlimited(raw) { return raw === undefined ? false : ["unlimited", "0", "none", "off"].includes(String(raw).trim().toLowerCase()); }
const UNLIMITED = Object.freeze({ unlimited: true, limit: null, left: null });
const isOut = (q) => !q.unlimited && q.left <= 0;
const leftAfter = (q) => (q.unlimited ? null : q.left - 1);

// Each Gemini model has its own per-minute rate limit at Google. When the chosen one is busy (429/503),
// try the others so a learner keeps getting answers instead of "quota used up".
const GEMINI_FALLBACKS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-3.6-flash", "gemini-3.7-flash", "gemini-3-flash-preview"];
async function geminiWithFallback(model, run, allowed = GEMINI_FALLBACKS) {
  const order = [model, ...allowed.filter((m) => m !== model)];
  let out;
  for (const m of order) {
    out = await run(m);
    if (!out.error || (out.status !== 429 && out.status !== 503)) return { ...out, model: m };
  }
  return { ...out, model };
}

// ---------- providers ----------
async function callGemini(env, { model, system, messages, temperature, maxTokens }, fetcher) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const body = {
    contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
    generationConfig: { maxOutputTokens: maxTokens, temperature },
  };
  // Gemini: low thinking keeps answers fast and stops thinking from using up the output budget.
  // Gemma (open models) does not accept a thinking level.
  if (model.startsWith("gemini-")) body.generationConfig.thinkingConfig = { thinkingLevel: "low" };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const send = () => fetcher(url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY }, body: JSON.stringify(body) });
  let res = await send();
  if (res.status === 503 || res.status === 500) { await new Promise((r) => setTimeout(r, 800)); res = await send(); }   // "high demand": retry once
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 429) return { error: "Gemini's free quota is used up for now. Try again later or switch to the other Gemini model.", status: 429 };
    if (res.status === 503) return { error: "Gemini is very busy right now. Try again in a moment or switch model.", status: 503 };
    return { error: "Gemini could not answer right now.", status: 502 };
  }
  const cand = data.candidates?.[0];
  // Skip "thought" parts (Gemma returns its reasoning as a separate part).
  const text = (cand?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("").trim();
  if (!text) return { error: cand?.finishReason === "SAFETY" ? "Gemini declined to answer that." : "Gemini returned an empty answer.", status: 502 };
  return { text, truncated: cand?.finishReason === "MAX_TOKENS", usage: data.usageMetadata ? { input: data.usageMetadata.promptTokenCount, output: data.usageMetadata.candidatesTokenCount } : undefined };
}

export function validateVoiceVision(body) {
  const problem = validateChat(body);
  if (problem) return problem;
  if (body.provider !== "gemini") return "Screen vision requires Google Gemini.";
  const image = body.image;
  if (!image || typeof image !== "object") return "A screen snapshot is required.";
  if (!["image/jpeg", "image/png"].includes(image.mimeType)) return "Use a JPEG or PNG screen snapshot.";
  if (typeof image.data !== "string" || !image.data || image.data.length > MAX_VISION_BASE64
      || !/^[A-Za-z0-9+/]+={0,2}$/.test(image.data)) return "Invalid or oversized screen snapshot.";
  return null;
}

async function callGeminiVision(env, { model, system, messages, temperature, maxTokens }, image, fetcher) {
  const contents = messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));
  contents.at(-1).parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
  const body = {
    contents,
    generationConfig: {
      maxOutputTokens: maxTokens,
      temperature,
      thinkingConfig: { thinkingLevel: "low" },
    },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const send = () => fetcher(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify(body),
  });
  let res = await send();
  if (res.status === 503 || res.status === 500) {
    res.body?.cancel?.().catch?.(() => {});
    await new Promise((resolve) => setTimeout(resolve, 800));
    res = await send();
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 429) return { error: "Gemini screen vision quota is busy. Try again shortly.", status: 429 };
    if (res.status === 503) return { error: "Gemini screen vision is busy right now.", status: 503 };
    return { error: "Gemini could not analyze the screen.", status: 502 };
  }
  const candidate = data.candidates?.[0];
  const text = (candidate?.content?.parts || []).filter((part) => !part.thought).map((part) => part.text || "").join("").trim();
  if (!text) return { error: "Gemini returned an empty screen analysis.", status: 502 };
  return {
    text,
    truncated: candidate?.finishReason === "MAX_TOKENS",
    usage: data.usageMetadata ? { input: data.usageMetadata.promptTokenCount, output: data.usageMetadata.candidatesTokenCount } : undefined,
  };
}

// Which of our Groq models this key can use (Groq's live list, cached for 10 minutes).
let groqCache = { models: null, exp: 0 };
export const _resetGroq = () => { groqCache = { models: null, exp: 0 }; };
async function groqModels(env, fetcher) {
  if (!env.GROQ_API_KEY) return [];
  if (groqCache.models && Date.now() < groqCache.exp) return groqCache.models;
  try {
    const res = await fetcher("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${env.GROQ_API_KEY}` } });
    if (!res.ok) return groqCache.models || [];
    const live = new Set(((await res.json()).data || []).filter((m) => m.active !== false).map((m) => m.id));
    groqCache = { models: MODELS.groq.allowed.filter((m) => live.has(m)), exp: Date.now() + 10 * 60 * 1000 };
    return groqCache.models;
  } catch { return groqCache.models || []; }
}

async function callGroq(env, { model, system, messages, temperature, maxTokens }, fetcher) {
  const msgs = system ? [{ role: "system", content: system }, ...messages] : messages;
  const body = { model, messages: msgs, max_completion_tokens: maxTokens, temperature };
  // GPT-OSS models reason first: keep it short and leave the reasoning out of the reply.
  if (model.startsWith("openai/gpt-oss")) { body.reasoning_effort = "low"; body.include_reasoning = false; }
  const res = await fetcher("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.GROQ_API_KEY}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 429) return { error: "Groq is busy (rate limit reached). Try again in a minute or switch model.", status: 429 };
    if (res.status === 404 || res.status === 400 && /model/i.test(String(data?.error?.message || ""))) { _resetGroq(); return { error: "This Groq model isn't available right now. Pick another one.", status: 400 }; }
    return { error: "Groq could not answer right now.", status: 502 };
  }
  const text = (data.choices?.[0]?.message?.content || "").trim();
  if (!text) return { error: "Groq returned an empty answer.", status: 502 };
  return { text, truncated: data.choices?.[0]?.finish_reason === "length", usage: data.usage ? { input: data.usage.prompt_tokens, output: data.usage.completion_tokens } : undefined };
}

// ---------- streaming answers (Code Init CLI) ----------
// The CLI asks with { stream: true } and gets server-sent events while the model is still writing:
//   data: {"t":"next piece of text"}   ...   data: {"done":true,"model":"...","truncated":false}
// or data: {"error":"...","status":502} if the model fails part-way. Errors before the first piece
// (busy, quota, bad model) are returned as normal JSON errors so the fallback models still apply.
async function forEachSseData(body, onData) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).replace(/\r$/, "");
      buf = buf.slice(i + 1);
      if (line.startsWith("data:")) await onData(line.slice(5).trim());
    }
  }
  if (buf.startsWith("data:")) await onData(buf.slice(5).trim());
}

async function openGeminiStream(env, { model, system, messages, temperature, maxTokens }, fetcher) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
  const body = {
    contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
    generationConfig: { maxOutputTokens: maxTokens, temperature },
  };
  if (model.startsWith("gemini-")) body.generationConfig.thinkingConfig = { thinkingLevel: "low" };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const send = () => fetcher(url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY }, body: JSON.stringify(body) });
  let res = await send();
  if (res.status === 503 || res.status === 500) { res.body?.cancel?.().catch?.(() => {}); await new Promise((r) => setTimeout(r, 800)); res = await send(); }
  if (!res.ok || !res.body) {
    res.body?.cancel?.().catch?.(() => {});
    if (res.status === 429) return { error: "Gemini's free quota is used up for now. Try again later or switch to the other Gemini model.", status: 429 };
    if (res.status === 503) return { error: "Gemini is very busy right now. Try again in a moment or switch model.", status: 503 };
    return { error: "Gemini could not answer right now.", status: 502 };
  }
  return {
    pump: (emit, cut) => forEachSseData(res.body, async (data) => {
      let j; try { j = JSON.parse(data); } catch { return; }
      const cand = j.candidates?.[0];
      const text = (cand?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("");
      if (text) await emit(text);
      if (cand?.finishReason === "MAX_TOKENS") cut();
    }),
  };
}

async function openGroqStream(env, { model, system, messages, temperature, maxTokens }, fetcher) {
  const msgs = system ? [{ role: "system", content: system }, ...messages] : messages;
  const body = { model, messages: msgs, max_completion_tokens: maxTokens, temperature, stream: true };
  if (model.startsWith("openai/gpt-oss")) { body.reasoning_effort = "low"; body.include_reasoning = false; }
  const res = await fetcher("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.GROQ_API_KEY}` }, body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 429) return { error: "Groq is busy (rate limit reached). Try again in a minute or switch model.", status: 429 };
    if (res.status === 404 || res.status === 400 && /model/i.test(String(data?.error?.message || ""))) { _resetGroq(); return { error: "This Groq model isn't available right now. Pick another one.", status: 400 }; }
    return { error: "Groq could not answer right now.", status: 502 };
  }
  return {
    pump: (emit, cut) => forEachSseData(res.body, async (data) => {
      if (data === "[DONE]") return;
      let j; try { j = JSON.parse(data); } catch { return; }
      const choice = j.choices?.[0];
      if (choice?.delta?.content) await emit(choice.delta.content);
      if (choice?.finish_reason === "length") cut();
    }),
  };
}

// Turns an opened upstream stream into the CLI's event stream.
function cliEventStream(stream, meta, headers) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const send = (o) => writer.write(enc.encode(`data: ${JSON.stringify(o)}\n\n`));
  (async () => {
    let any = false, truncated = false;
    try {
      await stream.pump((t) => { any = true; return send({ t }); }, () => { truncated = true; });
      await send(any ? { done: true, ...meta, truncated } : { error: `${meta.provider === "groq" ? "Groq" : "Gemini"} returned an empty answer.`, status: 502 });
    } catch {
      await send({ error: "The answer was cut off. Please try again.", status: 502 }).catch(() => {});
    } finally {
      await writer.close().catch(() => {});
    }
  })();
  return new Response(readable, { status: 200, headers: { ...headers, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}

// ---------- Jupyter notebooks (Gemini-compatible proxy) ----------
//   GET  /notebook/quota
//   POST /notebook/v1beta/models/{model}:generateContent
//   POST /notebook/v1beta/models/{model}:streamGenerateContent?alt=sse
// Notebook code runs in the learner's browser, so it can never hold the real key: anything the
// Pyodide kernel can read, the learner can print. Instead the google-genai SDK is pointed at this
// endpoint (api_key carries a public connection tag) and GEMINI_API_KEY is attached here,
// server-side. Signed-in users only, NOTEBOOK_DAILY_LIMIT requests per account per day.
const NOTEBOOK_MODELS = [
  "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.7-flash", "gemini-3.1-flash-lite",
];
const NOTEBOOK_MAX_BYTES = 200000;
const NOTEBOOK_MAX_TEXT = 60000;

async function notebookQuota(env, uid) {
  if (isUnlimited(env.NOTEBOOK_DAILY_LIMIT)) return UNLIMITED;
  const limit = Number(env.NOTEBOOK_DAILY_LIMIT || 50);
  const key = `nb:${today()}:${uid}`;
  const used = Number((await env.QUOTA.get(key)) || 0);
  return { key, used, limit, left: Math.max(0, limit - used) };
}

// Text-only pass-through: keep the fields the SDK sends, drop anything else.
export function cleanNotebookBody(body) {
  if (!body || typeof body !== "object" || !Array.isArray(body.contents) || !body.contents.length) return null;
  if (body.contents.length > 40) return null;
  let text = 0;
  const contents = [];
  for (const turn of body.contents) {
    const parts = turn?.parts;
    if (!Array.isArray(parts) || !parts.length || parts.length > 20) return null;
    const clean = [];
    for (const p of parts) {
      if (typeof p?.text !== "string") return null;
      text += p.text.length;
      clean.push({ text: p.text });
    }
    const role = turn.role === "model" ? "model" : "user";
    contents.push({ role, parts: clean });
  }
  const system = body.systemInstruction?.parts?.[0]?.text;
  if (system !== undefined && typeof system !== "string") return null;
  text += (system || "").length;
  if (text > NOTEBOOK_MAX_TEXT) return null;

  const cfg = body.generationConfig || {};
  const generationConfig = { maxOutputTokens: 2048, thinkingConfig: { thinkingLevel: "low" } };
  if (Number.isInteger(cfg.maxOutputTokens) && cfg.maxOutputTokens >= 1 && cfg.maxOutputTokens <= 4096) {
    generationConfig.maxOutputTokens = cfg.maxOutputTokens;
  }
  if (typeof cfg.temperature === "number" && cfg.temperature >= 0 && cfg.temperature <= 1.5) {
    generationConfig.temperature = cfg.temperature;
  }
  if (cfg.responseMimeType === "application/json") generationConfig.responseMimeType = "application/json";
  const out = { contents, generationConfig };
  if (system) out.systemInstruction = { parts: [{ text: system }] };
  return out;
}

async function handleNotebook(request, env, url, user, reply, fetcher) {
  if (request.method === "GET" && url.pathname === "/notebook/quota") {
    const q = await notebookQuota(env, user.uid);
    return reply({ dailyLimit: q.limit, left: q.left, unlimited: Boolean(q.unlimited), models: NOTEBOOK_MODELS });
  }
  const m = url.pathname.match(/^\/notebook\/v1beta\/models\/([A-Za-z0-9.\-]+):(generateContent|streamGenerateContent)$/);
  if (!m || request.method !== "POST") return reply({ error: { message: "Not found." } }, 404);
  const [, model, method] = m;
  if (!NOTEBOOK_MODELS.includes(model)) return reply({ error: { message: `Use one of: ${NOTEBOOK_MODELS.join(", ")}.` } }, 400);
  if (!env.GEMINI_API_KEY) return reply({ error: { message: "AI is not set up yet." } }, 503);
  if (Number(request.headers.get("Content-Length") || 0) > NOTEBOOK_MAX_BYTES) return reply({ error: { message: "Request too large." } }, 413);

  let input;
  try { input = JSON.parse(await request.text()); } catch { input = null; }
  const connectionTag = typeof input?.codeInitTag === "string" ? input.codeInitTag.trim().toLowerCase() : "";
  if (!CONNECTION_TAGS.has(connectionTag)) {
    return reply({ error: { message: "Unknown Code Init connection tag. Use one of: vardan, veera, abi." } }, 400);
  }
  // cleanNotebookBody deliberately drops codeInitTag, so the selector is never sent to Google.
  const body = cleanNotebookBody(input);
  if (!body) return reply({ error: { message: "Invalid request." } }, 400);

  const q = await notebookQuota(env, user.uid);
  if (isOut(q)) return reply({ error: { message: `You have used all ${q.limit} notebook AI requests for today. Try again tomorrow.` } }, 429);

  const stream = method === "streamGenerateContent";
  const target = (m) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:${method}${stream ? "?alt=sse" : ""}`;
  const send = (m = model) => fetcher(target(m), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify(body),
  });
  let res = await send();
  if (res.status === 503 || res.status === 500) {
    res.body?.cancel?.().catch?.(() => {});
    await new Promise((r) => setTimeout(r, 800));
    res = await send();
  }
  // The chosen model is rate-limited at Google: answer with the next notebook model instead.
  for (const other of NOTEBOOK_MODELS.filter((m) => m !== model)) {
    if (res.status !== 429 && res.status !== 503) break;
    res.body?.cancel?.().catch?.(() => {});
    res = await send(other);
  }
  if (!res.ok) {
    res.body?.cancel?.().catch?.(() => {});
    const message = res.status === 429 ? "The AI is busy (quota reached). Try again in a minute."
      : res.status === 503 ? "The AI is very busy right now. Try again in a moment."
      : "The AI could not answer right now.";
    return reply({ error: { message } }, res.status === 429 || res.status === 503 ? res.status : 502);
  }
  await spend(env, q);
  // Google's answer goes straight back; the API key never leaves this Worker.
  const resp = new Response(res.body, {
    status: 200,
    headers: {
      "Content-Type": stream ? "text/event-stream; charset=utf-8" : "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Notebook-Left": q.unlimited ? "unlimited" : String(q.left - 1),
    },
  });
  const corsHeaders = reply({}).headers;
  for (const k of ["Access-Control-Allow-Origin", "Vary"]) if (corsHeaders.get(k)) resp.headers.set(k, corsHeaders.get(k));
  resp.headers.set("Access-Control-Expose-Headers", "X-Notebook-Left");
  return resp;
}

// ---------- AI Resume Builder (Gemini-compatible proxy) ----------
//   POST /resume/v1beta/models/{model}:generateContent
//   POST /resume/v1beta/models/{model}:streamGenerateContent?alt=sse
// The resume editor speaks the Gemini API; this forwards it to Google with the GEMINI_API_KEY secret.
// Signed-in users only, RESUME_DAILY_LIMIT requests per account per day (separate from the playground).
// All answered reliably in the 2026-10-08 test (JSON mode, resume prompts). The URL's model must be one of these.
const RESUME_MODELS = ["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.1-flash-lite"];
const RESUME_MAX_BYTES = 16 * 1024 * 1024;   // PDF import sends up to 10 page images
const RESUME_MAX_TEXT = 120000;
const RESUME_MAX_IMAGES = 10;

async function resumeQuota(env, uid) {
  const limit = Number(env.RESUME_DAILY_LIMIT || 30);
  const key = `rq:${today()}:${uid}`;
  const used = Number((await env.QUOTA.get(key)) || 0);
  return { key, used, limit, left: Math.max(0, limit - used) };
}

// Only pass through the fields the editor uses, with size limits.
export function cleanResumeBody(body) {
  if (!body || typeof body !== "object" || !Array.isArray(body.contents) || body.contents.length !== 1) return null;
  const parts = body.contents[0]?.parts;
  if (!Array.isArray(parts) || !parts.length || parts.length > RESUME_MAX_IMAGES + 1) return null;
  let text = 0, images = 0;
  const clean = [];
  for (const p of parts) {
    if (typeof p?.text === "string") { text += p.text.length; clean.push({ text: p.text }); }
    else if (p?.inlineData && /^image\/(jpeg|png|webp)$/.test(p.inlineData.mimeType) && typeof p.inlineData.data === "string") {
      images += 1; clean.push({ inlineData: { mimeType: p.inlineData.mimeType, data: p.inlineData.data } });
    } else return null;
  }
  const system = body.systemInstruction?.parts?.[0]?.text;
  if (system !== undefined && typeof system !== "string") return null;
  text += (system || "").length;
  if (text > RESUME_MAX_TEXT || images > RESUME_MAX_IMAGES) return null;
  const out = { contents: [{ role: "user", parts: clean }], generationConfig: { maxOutputTokens: 8192, thinkingConfig: { thinkingLevel: "low" } } };
  if (body.generationConfig?.responseMimeType === "application/json") out.generationConfig.responseMimeType = "application/json";
  if (system) out.systemInstruction = { parts: [{ text: system }] };
  return out;
}

async function handleResume(request, env, url, user, reply, fetcher) {
  if (request.method === "GET" && url.pathname === "/resume/quota") {
    const q = await resumeQuota(env, user.uid);
    return reply({ dailyLimit: q.limit, left: q.left });
  }
  const m = url.pathname.match(/^\/resume\/v1beta\/models\/([A-Za-z0-9.\-]+):(generateContent|streamGenerateContent)$/);
  if (!m || request.method !== "POST") return reply({ error: { message: "Not found." } }, 404);
  const [, model, method] = m;
  if (!RESUME_MODELS.includes(model)) return reply({ error: { message: "Unknown model." } }, 400);
  if (!env.GEMINI_API_KEY) return reply({ error: { message: "AI is not set up yet." } }, 503);
  if (Number(request.headers.get("Content-Length") || 0) > RESUME_MAX_BYTES) return reply({ error: { message: "Request too large." } }, 413);

  let body;
  try { body = cleanResumeBody(JSON.parse(await request.text())); } catch { body = null; }
  if (!body) return reply({ error: { message: "Invalid request." } }, 400);

  const q = await resumeQuota(env, user.uid);
  if (q.left <= 0) return reply({ error: { message: `You have used all ${q.limit} AI requests for today. Try again tomorrow.` } }, 429);

  const stream = method === "streamGenerateContent";
  const payload = JSON.stringify(body);
  // Low latency: ask every resume model at the same time, keep the first good answer,
  // cancel the others. Each Gemini model has its own rate limit, so one busy model
  // doesn't slow anyone down.
  const race = () => {
    const controllers = RESUME_MODELS.map(() => new AbortController());
    const attempts = RESUME_MODELS.map((m, i) => {
      const target = `https://generativelanguage.googleapis.com/v1beta/models/${m}:${method}${stream ? "?alt=sse" : ""}`;
      return fetcher(target, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY }, body: payload, signal: controllers[i].signal })
        .then((res) => {
          if (!res.ok) { res.body?.cancel?.().catch?.(() => {}); throw Object.assign(new Error("upstream"), { status: res.status }); }
          return { res, i };
        });
    });
    return Promise.any(attempts).then(({ res, i }) => {
      controllers.forEach((c, j) => { if (j !== i) c.abort(); });
      return { res, model: RESUME_MODELS[i] };
    }, (all) => {
      const statuses = all.errors.map((e) => e.status || 0);
      return { error: statuses.includes(429) ? 429 : statuses.includes(503) ? 503 : 502 };
    });
  };
  let out = await race();
  if (out.error === 503 || out.error === 502) { await new Promise((r) => setTimeout(r, 800)); out = await race(); }
  if (out.error) {
    const message = out.error === 429 ? "The AI is busy (quota reached). Try again in a minute."
      : out.error === 503 ? "The AI is very busy right now. Try again in a moment." : "The AI could not answer right now.";
    return reply({ error: { message } }, out.error === 429 || out.error === 503 ? out.error : 502);
  }
  const res = out.res;
  await env.QUOTA.put(q.key, String(q.used + 1), { expirationTtl: 60 * 60 * 48 });
  // Pass Google's answer (JSON or SSE stream) straight through; the API key never leaves the Worker.
  const resp = new Response(res.body, { status: 200, headers: { "Content-Type": stream ? "text/event-stream; charset=utf-8" : "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Resume-Left": String(q.left - 1), "X-Resume-Model": out.model } });
  const corsHeaders = reply({}).headers;
  for (const k of ["Access-Control-Allow-Origin", "Vary"]) if (corsHeaders.get(k)) resp.headers.set(k, corsHeaders.get(k));
  resp.headers.set("Access-Control-Expose-Headers", "X-Resume-Left, X-Resume-Model");
  return resp;
}

// ---------- handler ----------
export async function handle(request, env, fetcher = fetch, opts = {}) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  const ch = cors(origin, env);

  if (request.method === "OPTIONS") return ch ? new Response(null, { status: 204, headers: ch }) : new Response(null, { status: 403 });
  if (url.pathname === "/" && request.method === "GET") return json({ ok: true, service: "codeinit-genai" });

  // Code Init CLI: terminals send no Origin and use their own token; /cli/approve needs the site login.
  if (url.pathname.startsWith("/cli/")) {
    const headers = ch || {};
    return handleCli(request, env, url, {
      reply: (body, status = 200) => json(body, status, headers),
      cliReply: (body, status = 200) => json(body, status, headers),
      siteOrigin: Boolean(ch) && CLI_SITE_ORIGINS.has(origin),
      verifyFirebase: async (header) => {
        try { return header?.startsWith("Bearer ") ? await verifyFirebaseToken(header.slice(7), { fetcher }) : null; } catch { return null; }
      },
      providers: async () => {
        const groq = await groqModels(env, fetcher);
        return {
          gemini: { available: Boolean(env.GEMINI_API_KEY), default: MODELS.gemini.default, models: MODELS.gemini.allowed },
          groq: { available: groq.length > 0, default: groq.includes(MODELS.groq.default) ? MODELS.groq.default : groq[0] || null, models: groq },
        };
      },
      validate: validateChat,
      chat: async (_env, body) => {
        const input = { model: body.model ?? MODELS[body.provider].default, system: body.system, messages: body.messages, temperature: 0.7, maxTokens: MAX_OUTPUT_TOKENS };
        if (body.provider === "gemini") {
          if (!env.GEMINI_API_KEY) return { error: "Gemini is not set up yet.", status: 503 };
          const out = await geminiWithFallback(input.model, (model) => callGemini(env, { ...input, model }, fetcher));
          return out.error ? out : { provider: "gemini", model: out.model, text: out.text, truncated: out.truncated };
        }
        if (!env.GROQ_API_KEY) return { error: "Groq is not set up yet.", status: 503 };
        if (!(await groqModels(env, fetcher)).includes(input.model)) return { error: "This Groq model isn't available right now.", status: 400 };
        const out = await callGroq(env, input, fetcher);
        return out.error ? out : { provider: "groq", model: input.model, text: out.text, truncated: out.truncated };
      },
      // Same as chat, but the answer arrives piece by piece (server-sent events). Returns a Response or { error, status }.
      chatStream: async (_env, body) => {
        const input = { model: body.model ?? MODELS[body.provider].default, system: body.system, messages: body.messages, temperature: 0.7, maxTokens: MAX_OUTPUT_TOKENS };
        if (body.provider === "gemini") {
          if (!env.GEMINI_API_KEY) return { error: "Gemini is not set up yet.", status: 503 };
          const out = await geminiWithFallback(input.model, (model) => openGeminiStream(env, { ...input, model }, fetcher));
          return out.error ? out : cliEventStream(out, { provider: "gemini", model: out.model }, headers);
        }
        if (!env.GROQ_API_KEY) return { error: "Groq is not set up yet.", status: 503 };
        if (!(await groqModels(env, fetcher)).includes(input.model)) return { error: "This Groq model isn't available right now.", status: 400 };
        const out = await openGroqStream(env, input, fetcher);
        return out.error ? out : cliEventStream(out, { provider: "groq", model: input.model }, headers);
      },
    });
  }

  if (!ch) return json({ error: "Origin not allowed." }, 403);

  const reply = (body, status = 200) => json(body, status, ch);

  let user;
  try {
    const auth = request.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) throw new Error("missing");
    user = await verifyFirebaseToken(auth.slice(7), { fetcher });
  } catch {
    return reply({ error: "Please sign in again." }, 401);
  }

  if (url.pathname === "/models" && request.method === "GET") {
    const [q, gq, groq] = await Promise.all([quota(env, user.uid), quota(env, user.uid, "groq"), groqModels(env, fetcher)]);
    return reply({
      providers: {
        gemini: { models: MODELS.gemini.allowed, default: MODELS.gemini.default, available: Boolean(env.GEMINI_API_KEY), dailyLimit: q.limit, left: q.left, unlimited: Boolean(q.unlimited) },
        groq: { models: groq, default: groq.includes(MODELS.groq.default) ? MODELS.groq.default : groq[0] || null, available: groq.length > 0, dailyLimit: gq.limit, left: gq.left, unlimited: Boolean(gq.unlimited) },
      },
    });
  }

  if (url.pathname === "/voice/vision") {
    if (request.method !== "POST") return reply({ error: "Not found." }, 404);
    if (Number(request.headers.get("Content-Length") || 0) > 2_000_000) return reply({ error: "Screen request too large." }, 413);
    let body;
    try { body = await request.json(); } catch { return reply({ error: "Invalid JSON." }, 400); }
    const problem = validateVoiceVision(body);
    if (problem) return reply({ error: problem }, 400);
    if (!env.GEMINI_API_KEY) return reply({ error: "Gemini is not set up yet." }, 503);
    const q = await quota(env, user.uid);
    if (isOut(q)) return reply({ error: `You have used all ${q.limit} Gemini messages for today.`, left: 0 }, 429);
    const input = {
      model: body.model ?? MODELS.gemini.default,
      system: body.system,
      messages: body.messages,
      temperature: body.temperature ?? 0.4,
      maxTokens: body.maxTokens ?? MAX_OUTPUT_TOKENS,
    };
    const out = await geminiWithFallback(input.model, (model) => callGeminiVision(env, { ...input, model }, body.image, fetcher));
    if (out.error) return reply({ error: out.error }, out.status);
    await spend(env, q);
    return reply({ provider: "gemini", model: out.model, text: out.text, truncated: out.truncated, usage: out.usage, left: leftAfter(q), unlimited: Boolean(q.unlimited) });
  }

  if (url.pathname.startsWith("/notebook/")) return handleNotebook(request, env, url, user, reply, fetcher);
  if (url.pathname.startsWith("/resume/")) return handleResume(request, env, url, user, reply, fetcher);
  if (url.pathname.startsWith("/agent/")) return handleAgent(request, env, url, user, reply, fetcher, opts);

  if (url.pathname !== "/chat" || request.method !== "POST") return reply({ error: "Not found." }, 404);
  if (Number(request.headers.get("Content-Length") || 0) > 200000) return reply({ error: "Request too large." }, 413);

  let body;
  try { body = await request.json(); } catch { return reply({ error: "Invalid JSON." }, 400); }
  const problem = validateChat(body);
  if (problem) return reply({ error: problem }, 400);
  const input = {
    model: body.model ?? MODELS[body.provider].default, system: body.system, messages: body.messages,
    temperature: body.temperature ?? 0.8, maxTokens: body.maxTokens ?? MAX_OUTPUT_TOKENS,
  };

  if (body.provider === "gemini") {
    if (!env.GEMINI_API_KEY) return reply({ error: "Gemini is not set up yet. Ask the admin to add the Gemini API key." }, 503);
    const q = await quota(env, user.uid);
    if (isOut(q)) return reply({ error: `You have used all ${q.limit} Gemini messages for today. Try again tomorrow, or switch to Groq.`, left: 0 }, 429);
    const out = await geminiWithFallback(input.model, (model) => callGemini(env, { ...input, model }, fetcher));
    if (out.error) return reply({ error: out.error }, out.status);
    await spend(env, q);
    return reply({ provider: "gemini", model: out.model, text: out.text, truncated: out.truncated, usage: out.usage, left: leftAfter(q), unlimited: Boolean(q.unlimited) });
  }

  // Groq
  if (!env.GROQ_API_KEY) return reply({ error: "Groq is not set up yet. Ask the admin to add the Groq API key." }, 503);
  if (!(await groqModels(env, fetcher)).includes(input.model)) return reply({ error: "This Groq model isn't available right now. Pick another one." }, 400);
  const q = await quota(env, user.uid, "groq");
  if (isOut(q)) return reply({ error: `You have used all ${q.limit} Groq messages for today. Try again tomorrow, or switch to Gemini.`, left: 0 }, 429);
  const out = await callGroq(env, input, fetcher);
  if (out.error) return reply({ error: out.error }, out.status);
  await spend(env, q);
  return reply({ provider: "groq", model: input.model, text: out.text, truncated: out.truncated, usage: out.usage, left: leftAfter(q), unlimited: Boolean(q.unlimited) });
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (error) { console.error("genai", error && error.message); return json({ error: "Something went wrong." }, 500); }
  },
};
