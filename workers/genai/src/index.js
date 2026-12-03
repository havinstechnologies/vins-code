// Vins Code — Gen AI backend (Cloudflare Worker).
//
// The answers come from Vins Code's own AI backend, the Worker "vins-code-ai" (a pool of Groq keys, see
// workers/ai and ai.js), through the AI_BACKEND Service Binding.
//
//   POST /chat          { model?, system?, messages:[{role,content}], temperature?, maxTokens? }
//                       -> { model, text, truncated, usage, left, unlimited }
//   POST /voice/vision  same, plus image: { mimeType, data } (a screen snapshot) -> same
//   GET  /models        -> { ai: { models, default, available, vision, dailyLimit, left, unlimited } }
// model is a Vins Code model id ("pro", "fast", "code"); the pages read their names from Firestore content/ai.
// Which Groq model answers stays inside vins-code-ai.
//   /notebook/*         -> Jupyter notebooks, Gemini-compatible (see handleNotebook)
//   /resume/*           -> AI Resume Builder, Gemini-compatible (see handleResume)
//   /cli/*              -> Vins Code CLI (see cli.js)
// Older pages and CLI installs send provider "gemini" or "groq" and other model names: they get "pro".
//
// Security
// - Every request needs a Firebase ID token (Authorization: Bearer <token>) for project vins-code.
//   Tokens are verified here (RS256 signature against Google's public keys, issuer, audience, expiry).
// - CORS only allows the Vins Code site origins.
// - No API key lives here: the Groq keys stay in vins-code-ai. Each account gets DAILY_LIMIT chat messages,
//   NOTEBOOK_DAILY_LIMIT notebook requests and RESUME_DAILY_LIMIT resume requests per day (KV); "unlimited" turns a cap off.

import { handleCli } from "./cli.js";
import { chat, models, openStream, withImages } from "./ai.js";
import { notebookRequest, resumeRequest, toGemini, geminiStream } from "./gemini.js";

const FIREBASE_PROJECT = "vins-code";
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const ALLOWED_ORIGINS = new Set([
  "https://vins-code.havinstechnologies.workers.dev",
  // Vins Code Job Applier Chrome extension (ID pinned by the "key" in its manifest.json)
  "chrome-extension://lfbhifanemiohahpkeebdffjbiimgflo",
  "https://vins-code.havinstechnologies.workers.dev",
  "https://vins-code.web.app",
  "https://vins-code.firebaseapp.com",
]);
const PROVIDERS = new Set(["vinscode", "groq", "gemini"]);   // optional; the last two from older pages and CLI installs
const MODEL_RE = /^[\w.\/:-]{1,120}$/;
const MAX_MESSAGES = 40;
const MAX_CHARS = 8000;          // per message
const MAX_TOTAL_CHARS = 60000;   // whole conversation
const MAX_OUTPUT_TOKENS = 1024;  // default
const OUTPUT_TOKENS = [256, 512, 1024, 2048];
const CONNECTION_TAGS = new Set(["vardan", "veera", "abi"]);
const MAX_VISION_BASE64 = 1_600_000;

// ---------- helpers ----------
const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });

// Origins allowed to approve a terminal login (the website only, never an extension).
const CLI_SITE_ORIGINS = new Set(["https://vins-code.havinstechnologies.workers.dev", "https://vins-code.havinstechnologies.workers.dev", "https://vins-code.web.app", "https://vins-code.firebaseapp.com"]);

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
  if (body.provider !== undefined && !PROVIDERS.has(body.provider)) return "Unknown provider.";
  if (body.vinsCodeTag !== undefined
      && (typeof body.vinsCodeTag !== "string" || !CONNECTION_TAGS.has(body.vinsCodeTag))) {
    return "Unknown Vins Code connection tag. Use one of: vardan, veera, abi.";
  }
  if (body.model !== undefined && (typeof body.model !== "string" || !MODEL_RE.test(body.model))) return "Unknown model.";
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

export function validateVoiceVision(body) {
  const problem = validateChat(body);
  if (problem) return problem;
  const image = body.image;
  if (!image || typeof image !== "object") return "A screen snapshot is required.";
  if (!["image/jpeg", "image/png"].includes(image.mimeType)) return "Use a JPEG or PNG screen snapshot.";
  if (typeof image.data !== "string" || !image.data || image.data.length > MAX_VISION_BASE64
      || !/^[A-Za-z0-9+/]+={0,2}$/.test(image.data)) return "Invalid or oversized screen snapshot.";
  return null;
}

// The chat request for a validated /chat body. A model id the backend doesn't know (an old page's
// Gemini name) gets Vins Code's default model.
const chatRequest = (body, defaults = {}) => ({
  ...(body.model ? { model: body.model } : {}),
  ...(body.system ? { system: body.system } : {}),
  messages: body.messages,
  temperature: body.temperature ?? defaults.temperature ?? 0.8,
  maxTokens: body.maxTokens ?? MAX_OUTPUT_TOKENS,
});

// ---------- daily quota (KV) ----------
const today = () => new Date().toISOString().slice(0, 10);
// A daily limit set to "unlimited" (or 0) turns the cap off: nothing is counted or blocked.
function isUnlimited(raw) { return raw === undefined ? false : ["unlimited", "0", "none", "off"].includes(String(raw).trim().toLowerCase()); }
const UNLIMITED = Object.freeze({ unlimited: true, limit: null, left: null });
async function quota(env, uid, kind = "chat") {
  const raw = { chat: env.DAILY_LIMIT, notebook: env.NOTEBOOK_DAILY_LIMIT, resume: env.RESUME_DAILY_LIMIT }[kind];
  if (isUnlimited(raw)) return UNLIMITED;
  const limit = Number(raw || { chat: 100, notebook: 50, resume: 30 }[kind]);
  const key = `${{ chat: "q", notebook: "nb", resume: "rq" }[kind]}:${today()}:${uid}`;
  const used = Number((await env.QUOTA.get(key)) || 0);
  return { key, used, limit, left: Math.max(0, limit - used) };
}
async function spend(env, q) {
  if (q.unlimited) return;
  await env.QUOTA.put(q.key, String(q.used + 1), { expirationTtl: 60 * 60 * 48 });
}
const isOut = (q) => !q.unlimited && q.left <= 0;
const leftAfter = (q) => (q.unlimited ? null : q.left - 1);

// ---------- Jupyter notebooks and the AI Resume Builder (Gemini-compatible) ----------
//   GET  /notebook/quota, GET /resume/quota
//   POST /{notebook|resume}/v1beta/models/{model}:generateContent
//   POST /{notebook|resume}/v1beta/models/{model}:streamGenerateContent?alt=sse
// Notebook code runs in the learner's browser, so it can never hold a real key: the google-genai style helper
// is pointed here and api_key carries a public connection tag (notebook only). Errors use Gemini's
// { error: { message } } shape, which both clients read.
const GEMINI_ROUTE = /^\/(notebook|resume)\/v1beta\/models\/([\w.\-]+):(generateContent|streamGenerateContent)$/;
const MAX_BYTES = { notebook: 200_000, resume: 16 * 1024 * 1024 };   // resume PDF import sends page images

async function handleGemini(request, env, url, user, reply, kind) {
  if (request.method === "GET" && url.pathname === `/${kind}/quota`) {
    const [q, m] = await Promise.all([quota(env, user.uid, kind), models(env)]);
    return reply({ dailyLimit: q.limit, left: q.left, unlimited: Boolean(q.unlimited), models: m.models });
  }
  const m = url.pathname.match(GEMINI_ROUTE);
  if (!m || m[1] !== kind || request.method !== "POST") return reply({ error: { message: "Not found." } }, 404);
  if (Number(request.headers.get("Content-Length") || 0) > MAX_BYTES[kind]) return reply({ error: { message: "Request too large." } }, 413);
  const [, , model, method] = m;

  let input;
  try { input = JSON.parse(await request.text()); } catch { input = null; }
  if (kind === "notebook") {
    const tag = typeof input?.vinsCodeTag === "string" ? input.vinsCodeTag.trim().toLowerCase() : "";
    if (!CONNECTION_TAGS.has(tag)) return reply({ error: { message: "Unknown Vins Code connection tag. Use one of: vardan, veera, abi." } }, 400);
  }
  const req = kind === "notebook" ? notebookRequest(input) : resumeRequest(input);
  if (!req) return reply({ error: { message: "Invalid request." } }, 400);
  req.model ||= model;   // JSON and image requests already chose theirs; Gemini names get the default

  const q = await quota(env, user.uid, kind);
  if (isOut(q)) return reply({ error: { message: `You have used all ${q.limit} ${kind === "notebook" ? "notebook " : ""}AI requests for today. Try again tomorrow.` } }, 429);

  const leftHeader = kind === "notebook" ? "X-Notebook-Left" : "X-Resume-Left";
  const extra = { [leftHeader]: q.unlimited ? "unlimited" : String(q.left - 1), "Access-Control-Expose-Headers": leftHeader };
  const cors = Object.fromEntries(reply({}).headers);
  delete cors["content-type"];
  delete cors["cache-control"];
  if (method === "streamGenerateContent") {
    const s = await openStream(env, req);
    if (s.error) return reply({ error: { message: s.error } }, s.status);
    await spend(env, q);
    return geminiStream(s.events, { ...cors, ...extra });
  }
  const out = await chat(env, req);
  if (out.error) return reply({ error: { message: out.error } }, out.status);
  await spend(env, q);
  return json(toGemini(out), 200, { ...cors, ...extra });
}

// Turns the backend's events into the CLI's event stream (same events; "done" also names the provider).
function cliEventStream(events, headers) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const send = (o) => writer.write(enc.encode(`data: ${JSON.stringify(o)}\n\n`));
  (async () => {
    try {
      for await (const e of events) await send(e.done ? { done: true, provider: "vinscode", model: e.model, truncated: e.truncated } : e);
    } catch {
      await send({ error: "The answer was cut off. Please try again.", status: 502 }).catch(() => {});
    } finally {
      await writer.close().catch(() => {});
    }
  })();
  return new Response(readable, { status: 200, headers: { ...headers, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}

// ---------- handler ----------
export async function handle(request, env, fetcher = fetch) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  const ch = cors(origin, env);

  if (request.method === "OPTIONS") return ch ? new Response(null, { status: 204, headers: ch }) : new Response(null, { status: 403 });
  if (url.pathname === "/" && request.method === "GET") return json({ ok: true, service: "vins-code-genai" });

  // Vins Code CLI: terminals send no Origin and use their own token; /cli/approve needs the site login.
  if (url.pathname.startsWith("/cli/")) {
    const headers = ch || {};
    const cliRequest = (body) => chatRequest(body, { temperature: 0.7 });
    return handleCli(request, env, url, {
      reply: (body, status = 200) => json(body, status, headers),
      cliReply: (body, status = 200) => json(body, status, headers),
      siteOrigin: Boolean(ch) && CLI_SITE_ORIGINS.has(origin),
      verifyFirebase: async (header) => {
        try { return header?.startsWith("Bearer ") ? await verifyFirebaseToken(header.slice(7), { fetcher }) : null; } catch { return null; }
      },
      providers: async () => {
        const m = await models(env);
        return { vinscode: { available: m.models.length > 0, default: m.default, models: m.models } };
      },
      validate: validateChat,
      chat: async (_env, body) => {
        const out = await chat(env, cliRequest(body));
        return out.error ? out : { provider: "vinscode", model: out.model, text: out.text, truncated: out.truncated };
      },
      // Same as chat, but the answer arrives piece by piece. Returns a Response or { error, status }.
      chatStream: async (_env, body) => {
        const s = await openStream(env, cliRequest(body));
        return s.error ? s : cliEventStream(s.events, headers);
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
    const [q, m] = await Promise.all([quota(env, user.uid), models(env)]);
    return reply({ ai: { models: m.models, default: m.default, available: m.models.length > 0, vision: m.vision, dailyLimit: q.limit, left: q.left, unlimited: Boolean(q.unlimited) } });
  }
  if (url.pathname.startsWith("/notebook/")) return handleGemini(request, env, url, user, reply, "notebook");
  if (url.pathname.startsWith("/resume/")) return handleGemini(request, env, url, user, reply, "resume");

  const vision = url.pathname === "/voice/vision";
  if (!(vision || url.pathname === "/chat") || request.method !== "POST") return reply({ error: "Not found." }, 404);
  if (Number(request.headers.get("Content-Length") || 0) > (vision ? 2_000_000 : 200_000)) return reply({ error: vision ? "Screen request too large." : "Request too large." }, 413);
  let body;
  try { body = await request.json(); } catch { return reply({ error: "Invalid JSON." }, 400); }
  const problem = vision ? validateVoiceVision(body) : validateChat(body);
  if (problem) return reply({ error: problem }, 400);

  const q = await quota(env, user.uid);
  if (isOut(q)) return reply({ error: `You have used all ${q.limit} AI messages for today. Try again tomorrow.`, left: 0 }, 429);
  const req = chatRequest(body, { temperature: vision ? 0.4 : 0.8 });
  if (vision) {
    // The screen snapshot goes with the latest message; only vision models take it.
    const last = req.messages.length - 1;
    req.messages = req.messages.map((m, i) => (i === last ? { role: "user", content: withImages(m.content, [body.image]) } : m));
    delete req.model;
  }
  const out = await chat(env, req);
  if (out.error) return reply({ error: out.error }, out.status);
  await spend(env, q);
  return reply({ model: out.model, text: out.text, truncated: out.truncated, usage: out.usage, left: leftAfter(q), unlimited: Boolean(q.unlimited) });
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (error) { console.error("genai", error && error.message); return json({ error: "Something went wrong." }, 500); }
  },
};
