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
// - Grok uses the caller's own xAI key from the X-Grok-Key header. It is forwarded once and never stored or logged.

const FIREBASE_PROJECT = "codeinit-bf520";
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const ALLOWED_ORIGINS = new Set([
  "https://codeinit.cloudgcp08.workers.dev",
  "https://codeinit-bf520.web.app",
  "https://codeinit-bf520.firebaseapp.com",
]);
const MODELS = {
  gemini: { default: "gemini-3.5-flash-lite", allowed: ["gemini-3.5-flash-lite", "gemini-3.8-flash"] },
  grok: { default: "grok-4.7", allowed: ["grok-4.7"] },
};
const MAX_MESSAGES = 40;
const MAX_CHARS = 8000;          // per message
const MAX_TOTAL_CHARS = 60000;   // whole conversation
const MAX_OUTPUT_TOKENS = 1024;

// ---------- helpers ----------
const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });

const cors = (origin, env) => {
  const extra = (env.EXTRA_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!origin || !(ALLOWED_ORIGINS.has(origin) || extra.includes(origin))) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Grok-Key",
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

// ---------- providers ----------
async function callGemini(env, { model, system, messages }, fetcher) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const body = {
    contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
    generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS, temperature: 0.8 },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const res = await fetcher(url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { error: res.status === 429 ? "Gemini is busy or the free quota is used up. Try again later." : "Gemini could not answer right now.", status: res.status === 429 ? 429 : 502 };
  const cand = data.candidates?.[0];
  const text = (cand?.content?.parts || []).map((p) => p.text || "").join("").trim();
  if (!text) return { error: cand?.finishReason === "SAFETY" ? "Gemini declined to answer that." : "Gemini returned an empty answer.", status: 502 };
  return { text, usage: data.usageMetadata ? { input: data.usageMetadata.promptTokenCount, output: data.usageMetadata.candidatesTokenCount } : undefined };
}

async function callGrok(grokKey, { model, system, messages }, fetcher) {
  const msgs = system ? [{ role: "system", content: system }, ...messages] : messages;
  const res = await fetcher("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${grokKey}` },
    body: JSON.stringify({ model, messages: msgs, max_tokens: MAX_OUTPUT_TOKENS, temperature: 0.8 }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 403) return { error: "Your Grok API key was rejected. Check it in Settings.", status: 401 };
  if (res.status === 429) return { error: "Grok rate limit reached on your xAI account. Try again later.", status: 429 };
  if (!res.ok) return { error: "Grok could not answer right now.", status: 502 };
  const text = (data.choices?.[0]?.message?.content || "").trim();
  if (!text) return { error: "Grok returned an empty answer.", status: 502 };
  return { text, usage: data.usage ? { input: data.usage.prompt_tokens, output: data.usage.completion_tokens } : undefined };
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
        grok: { models: MODELS.grok.allowed, default: MODELS.grok.default, needsKey: true },
      },
    });
  }

  if (url.pathname !== "/chat" || request.method !== "POST") return reply({ error: "Not found." }, 404);
  if (Number(request.headers.get("Content-Length") || 0) > 200000) return reply({ error: "Request too large." }, 413);

  let body;
  try { body = await request.json(); } catch { return reply({ error: "Invalid JSON." }, 400); }
  const problem = validateChat(body);
  if (problem) return reply({ error: problem }, 400);
  const input = { model: body.model ?? MODELS[body.provider].default, system: body.system, messages: body.messages };

  if (body.provider === "gemini") {
    if (!env.GEMINI_API_KEY) return reply({ error: "Gemini is not set up yet. Ask the admin to add the Gemini API key." }, 503);
    const q = await quota(env, user.uid);
    if (q.left <= 0) return reply({ error: `You have used all ${q.limit} Gemini messages for today. Try again tomorrow, or use Grok with your own key.`, left: 0 }, 429);
    const out = await callGemini(env, input, fetcher);
    if (out.error) return reply({ error: out.error }, out.status);
    await spend(env, q);
    return reply({ provider: "gemini", model: input.model, text: out.text, usage: out.usage, left: q.left - 1 });
  }

  const grokKey = (request.headers.get("X-Grok-Key") || "").trim();
  if (!/^[A-Za-z0-9_\-]{20,200}$/.test(grokKey)) return reply({ error: "Add your Grok (xAI) API key in Settings to use Grok." }, 400);
  const out = await callGrok(grokKey, input, fetcher);
  if (out.error) return reply({ error: out.error }, out.status);
  return reply({ provider: "grok", model: input.model, text: out.text, usage: out.usage });
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (error) { console.error("genai", error && error.message); return json({ error: "Something went wrong." }, 500); }
  },
};
