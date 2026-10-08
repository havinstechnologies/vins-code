// Code Init — Gen AI Playground backend (Cloudflare Worker).
//
//   POST /chat    { provider: "gemini"|"grok", model?, system?, messages:[{role,content}] }
//   GET  /models  -> available providers/models and today's remaining Gemini quota
//
// Security
// - Every request needs a Firebase ID token (Authorization: Bearer <token>) for project codeinit-bf520.
//   Tokens are verified here (RS256 signature against Google's public keys, issuer, audience, expiry).
// - CORS only allows the Code Init site origins.
// - Gemini uses the official Gemini API with the GEMINI_API_KEY secret (never sent to the browser).
//   Each account gets DAILY_LIMIT Gemini messages per day (stored in KV).
// - Grok uses the caller's own xAI key, saved per account: POST /grok-key stores it AES-GCM encrypted in KV
//   (key from the GROK_ENC_KEY secret, bound to the uid). It is never returned to any browser; only "…last4" is shown.

const FIREBASE_PROJECT = "codeinit-bf520";
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const ALLOWED_ORIGINS = new Set([
  "https://codeinit.site",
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
  grok: { default: "grok-4.7", allowed: ["grok-4.7"] },
};
const MAX_MESSAGES = 40;
const MAX_CHARS = 8000;          // per message
const MAX_TOTAL_CHARS = 60000;   // whole conversation
const MAX_OUTPUT_TOKENS = 1024;   // default
const OUTPUT_TOKENS = [256, 512, 1024, 2048];

// ---------- helpers ----------
const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });

const cors = (origin, env) => {
  const extra = (env.EXTRA_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!origin || !(ALLOWED_ORIGINS.has(origin) || extra.includes(origin))) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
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
async function quota(env, uid) {
  const limit = Number(env.DAILY_LIMIT || 30);
  const key = `q:${today()}:${uid}`;
  const used = Number((await env.QUOTA.get(key)) || 0);
  return { key, used, limit, left: Math.max(0, limit - used) };
}
async function spend(env, q) {
  await env.QUOTA.put(q.key, String(q.used + 1), { expirationTtl: 60 * 60 * 48 });
}

// ---------- per-account Grok key (encrypted at rest) ----------
const GROK_KEY_RE = /^[A-Za-z0-9_\-]{20,200}$/;
const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function encKey(env) {
  if (!env.GROK_ENC_KEY) throw new Error("no-enc-key");
  const raw = fromB64(env.GROK_ENC_KEY);
  if (raw.length !== 32) throw new Error("bad-enc-key");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function saveGrokKey(env, uid, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(uid) }, await encKey(env), new TextEncoder().encode(key));
  await env.QUOTA.put(`gk:${uid}`, JSON.stringify({ v: 1, iv: toB64(iv), ct: toB64(ct), last4: key.slice(-4), at: Date.now() }));
}
export async function loadGrokKey(env, uid) {
  const raw = await env.QUOTA.get(`gk:${uid}`);
  if (!raw) return null;
  const rec = JSON.parse(raw);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(rec.iv), additionalData: new TextEncoder().encode(uid) }, await encKey(env), fromB64(rec.ct));
  return { key: new TextDecoder().decode(pt), last4: rec.last4 };
}
const grokInfo = async (env, uid) => {
  const raw = await env.QUOTA.get(`gk:${uid}`);
  if (!raw) return { hasKey: false };
  try { return { hasKey: true, last4: JSON.parse(raw).last4 }; } catch { return { hasKey: false }; }
};
// xAI's own error text, made safe to show (short, single line, no key echoed back).
const xaiError = (data, key) => String(data?.error?.message || data?.error || data?.message || "").replace(/\s+/g, " ").replace(key || "\u0000", "…").slice(0, 200);
const isBadKey = (status, msg) => status === 401 || status === 403 || /api key|credential|unauthori[sz]ed|permission/i.test(msg);

// Ask xAI whether the key works before saving it (no tokens used).
// xAI answers 400 "Incorrect API key provided" for wrong keys, so any 4xx means "do not save".
async function checkGrokKey(key, fetcher) {
  try {
    const res = await fetcher("https://api.x.ai/v1/models", { headers: { Authorization: `Bearer ${key}` } });
    if (res.ok) return { ok: true };
    if (res.status >= 400 && res.status < 500) {
      const msg = xaiError(await res.json().catch(() => ({})), key);
      return { ok: false, error: msg ? `xAI rejected this key: ${msg}` : "xAI rejected this key. Check it at console.x.ai." };
    }
    return { ok: true };   // xAI down (5xx): accept and let chat report problems
  } catch { return { ok: true }; }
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

async function callGrok(grokKey, { model, system, messages, temperature, maxTokens }, fetcher) {
  const msgs = system ? [{ role: "system", content: system }, ...messages] : messages;
  const res = await fetcher("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${grokKey}` },
    // max_completion_tokens replaces the deprecated max_tokens (it only counts visible output, not reasoning).
    body: JSON.stringify({ model, messages: msgs, max_completion_tokens: maxTokens, temperature }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = xaiError(data, grokKey);
    if (isBadKey(res.status, msg)) return { error: `Your saved Grok key was rejected by xAI${msg ? ` (${msg})` : ""}. Add a new key in Settings.`, status: 401, badKey: true };
    if (res.status === 429) return { error: `Grok limit reached on your xAI account${msg ? `: ${msg}` : ""}. Try again later.`, status: 429 };
    if (res.status >= 400 && res.status < 500) return { error: `Grok refused the request${msg ? `: ${msg}` : "."}`, status: 400 };
    return { error: "Grok (xAI) is having problems right now. Try again in a moment.", status: 502 };
  }
  const text = (data.choices?.[0]?.message?.content || "").trim();
  if (!text) return { error: "Grok returned an empty answer.", status: 502 };
  return { text, truncated: data.choices?.[0]?.finish_reason === "length", usage: data.usage ? { input: data.usage.prompt_tokens, output: data.usage.completion_tokens } : undefined };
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
export async function handle(request, env, fetcher = fetch) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  const ch = cors(origin, env);

  if (request.method === "OPTIONS") return ch ? new Response(null, { status: 204, headers: ch }) : new Response(null, { status: 403 });
  if (url.pathname === "/" && request.method === "GET") return json({ ok: true, service: "codeinit-genai" });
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
    const q = await quota(env, user.uid);
    return reply({
      providers: {
        gemini: { models: MODELS.gemini.allowed, default: MODELS.gemini.default, available: Boolean(env.GEMINI_API_KEY), dailyLimit: q.limit, left: q.left },
        grok: { models: MODELS.grok.allowed, default: MODELS.grok.default, ...(await grokInfo(env, user.uid)) },
      },
    });
  }

  if (url.pathname === "/grok-key") {
    if (request.method === "DELETE") { await env.QUOTA.delete(`gk:${user.uid}`); return reply({ hasKey: false }); }
    if (request.method !== "POST") return reply({ error: "Not found." }, 404);
    let b;
    try { b = await request.json(); } catch { return reply({ error: "Invalid JSON." }, 400); }
    const key = typeof b?.key === "string" ? b.key.trim() : "";
    if (!GROK_KEY_RE.test(key)) return reply({ error: "That doesn't look like an xAI API key." }, 400);
    const check = await checkGrokKey(key, fetcher);
    if (!check.ok) return reply({ error: check.error }, 400);
    try { await saveGrokKey(env, user.uid, key); } catch { return reply({ error: "Saving keys is not set up yet." }, 503); }
    return reply({ hasKey: true, last4: key.slice(-4) });
  }

  if (url.pathname.startsWith("/resume/")) return handleResume(request, env, url, user, reply, fetcher);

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
    if (q.left <= 0) return reply({ error: `You have used all ${q.limit} Gemini messages for today. Try again tomorrow, or use Grok with your own key.`, left: 0 }, 429);
    const out = await callGemini(env, input, fetcher);
    if (out.error) return reply({ error: out.error }, out.status);
    await spend(env, q);
    return reply({ provider: "gemini", model: input.model, text: out.text, truncated: out.truncated, usage: out.usage, left: q.left - 1 });
  }

  let saved = null;
  try { saved = await loadGrokKey(env, user.uid); } catch { saved = null; }
  if (!saved) return reply({ error: "Add your Grok (xAI) API key in Settings to use Grok.", needsKey: true }, 400);
  const out = await callGrok(saved.key, input, fetcher);
  if (out.badKey) {   // stop using a key xAI no longer accepts
    await env.QUOTA.delete(`gk:${user.uid}`);
    return reply({ error: out.error, needsKey: true }, 401);
  }
  if (out.error) return reply({ error: out.error }, out.status);
  return reply({ provider: "grok", model: input.model, text: out.text, truncated: out.truncated, usage: out.usage });
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (error) { console.error("genai", error && error.message); return json({ error: "Something went wrong." }, 500); }
  },
};
