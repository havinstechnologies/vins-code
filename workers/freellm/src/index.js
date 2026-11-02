// Code Init — Free LLM APIs backend (Cloudflare Worker "freellm-codeinti").
//
// Directory + live playground for the free LLM providers listed in
// https://github.com/open-free-llm-api/awesome-freellm-apis (data in providers.json).
//
//   GET  /providers  (login) -> providers + models, each marked enabled / needs key
//   POST /chat       (login) -> { provider, model, messages, max_tokens?, temperature? }
//                               forwards one OpenAI-compatible chat request, returns the raw
//                               provider response + HTTP status + latency (for learning)
//
// Security: Code Init site origins only; Firebase login required. Access window: each account gets
// SESSION_HOURS (4) of API access per day, starting at its first request; after that it is revoked
// automatically until the next day (UTC). A request cap (DAILY_LIMIT) also applies. Both kept in KV.
// Provider API keys are Cloudflare secrets named <PROVIDER>_API_KEY (e.g. GROQ_API_KEY) and never
// reach the browser. Requests only go to the base URLs in providers.json (no user-supplied URLs).
import DATA from "./providers.json" with { type: "json" };

const FIREBASE_PROJECT = "codeinit-bf520";
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const ALLOWED_ORIGINS = new Set([
  "https://codeinit.site",
  "https://codeinit.cloudgcp08.workers.dev",
  "https://codeinit-bf520.web.app",
  "https://codeinit-bf520.firebaseapp.com",
]);
const MODEL_RE = /^[\w.:\/@+-]{1,120}$/;
const MAX_MESSAGES = 20, MAX_CHARS = 8000, MAX_TOKENS = 1024, TIMEOUT_MS = 45000;

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });

const cors = (origin, env) => {
  const extra = (env.EXTRA_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!origin || !(ALLOWED_ORIGINS.has(origin) || extra.includes(origin))) return null;
  return { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" };
};

// ---------- Firebase ID token verification ----------
const b64urlToBytes = (s) => Uint8Array.from(atob((s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const b64urlJson = (s) => JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));
let jwksCache = { keys: null, exp: 0 };
export const _resetJwks = () => { jwksCache = { keys: null, exp: 0 }; };
async function getJwks(fetcher) {
  if (jwksCache.keys && Date.now() < jwksCache.exp) return jwksCache.keys;
  const res = await fetcher(JWKS_URL);
  if (!res.ok) throw new Error("jwks");
  const data = await res.json();
  jwksCache = { keys: data.keys || [], exp: Date.now() + 3600 * 1000 };
  return jwksCache.keys;
}
export async function verifyFirebaseToken(token, fetcher = fetch) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("malformed");
  const header = b64urlJson(parts[0]), p = b64urlJson(parts[1]);
  const t = Math.floor(Date.now() / 1000);
  if (header.alg !== "RS256" || !header.kid) throw new Error("alg");
  if (p.aud !== FIREBASE_PROJECT || p.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT}`) throw new Error("aud");
  if (typeof p.sub !== "string" || !p.sub || !(p.exp > t - 30) || !(p.iat <= t + 300)) throw new Error("claims");
  const jwk = (await getJwks(fetcher)).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("kid");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlToBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`)))) throw new Error("signature");
  return { uid: p.sub };
}

// ---------- providers ----------
export const providerById = (id) => DATA.providers.find((p) => p.id === id);
export const isEnabled = (p, env) => (p.binding ? Boolean(env.AI) : p.keyless || Boolean(env[p.secret]));
function publicProvider(p, env) {
  const { secret, ...rest } = p;
  return { ...rest, enabled: isEnabled(p, env), secretName: p.keyless ? null : secret };
}

const today = () => new Date().toISOString().slice(0, 10);
const nextMidnightUtc = () => { const d = new Date(); d.setUTCHours(24, 0, 0, 0); return d.getTime(); };

// 4-hour window per account per day. Returns { active, started, endsAt, msLeft, expired }.
// `start` = true opens the window on the first request of the day.
export async function accessWindow(env, uid, { start = false, now = Date.now() } = {}) {
  const hours = Number(env.SESSION_HOURS || 4);
  const key = `fw:${today()}:${uid}`;
  let started = Number((await env.QUOTA.get(key)) || 0);
  if (!started && start) { started = now; await env.QUOTA.put(key, String(started), { expirationTtl: 60 * 60 * 48 }); }
  if (!started) return { active: false, started: null, endsAt: null, msLeft: hours * 3600000, expired: false, hours, resetsAt: nextMidnightUtc() };
  const endsAt = started + hours * 3600000;
  const msLeft = Math.max(0, endsAt - now);
  return { active: msLeft > 0, started, endsAt, msLeft, expired: msLeft <= 0, hours, resetsAt: nextMidnightUtc() };
}
async function quota(env, uid) {
  const limit = Number(env.DAILY_LIMIT || 50);
  const key = `fq:${today()}:${uid}`;
  const used = Number((await env.QUOTA.get(key)) || 0);
  return { key, used, limit, left: Math.max(0, limit - used) };
}

export function validateChat(b) {
  if (!b || typeof b !== "object") return "Invalid request.";
  if (!providerById(b.provider)) return "Unknown provider.";
  if (typeof b.model !== "string" || !MODEL_RE.test(b.model)) return "Enter a valid model id.";
  if (!Array.isArray(b.messages) || !b.messages.length || b.messages.length > MAX_MESSAGES) return `Send 1 to ${MAX_MESSAGES} messages.`;
  for (const m of b.messages) {
    if (!m || !["system", "user", "assistant"].includes(m.role) || typeof m.content !== "string" || !m.content.trim()) return "Each message needs a role (system/user/assistant) and text.";
    if (m.content.length > MAX_CHARS) return `Each message can be at most ${MAX_CHARS} characters.`;
  }
  if (b.max_tokens !== undefined && !(Number.isInteger(b.max_tokens) && b.max_tokens >= 1 && b.max_tokens <= MAX_TOKENS)) return `max_tokens must be 1–${MAX_TOKENS}.`;
  if (b.temperature !== undefined && !(typeof b.temperature === "number" && b.temperature >= 0 && b.temperature <= 2)) return "temperature must be 0–2.";
  // Optional: the learner's own provider key for this request (printable ASCII, no spaces/newlines).
  if (b.apiKey !== undefined && !(typeof b.apiKey === "string" && b.apiKey.length <= 400 && /^[\x21-\x7E]+$/.test(b.apiKey))) return "That API key doesn't look right.";
  return null;
}

// Strip anything that could echo a key back (some providers include request headers in errors).
// `extra` holds a learner's own key for this request, which must also never be reflected back.
const scrub = (text, env, extra = []) => {
  let s = String(text);
  for (const p of DATA.providers) if (p.secret && env[p.secret]) s = s.split(env[p.secret]).join("[hidden]");
  for (const k of extra) if (k) s = s.split(k).join("[hidden]");
  return s;
};

async function callProvider(p, body, env, fetcher) {
  const userKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  const req = { model: body.model, messages: body.messages, max_tokens: body.max_tokens ?? 512, ...(body.temperature !== undefined ? { temperature: body.temperature } : {}) };
  const started = Date.now();
  if (p.binding) {   // Cloudflare Workers AI, free on this account, no key
    try {
      const out = await env.AI.run(body.model, { messages: body.messages, max_tokens: req.max_tokens, ...(req.temperature !== undefined ? { temperature: req.temperature } : {}) });
      // Some Workers AI models answer in OpenAI shape ({choices:[...]}), older ones as {response:"..."}.
      if (out && Array.isArray(out.choices)) return { status: 200, ms: Date.now() - started, response: out, request: req };
      const text = typeof out?.response === "string" ? out.response : JSON.stringify(out?.response ?? out);
      const response = { object: "chat.completion", model: body.model, choices: [{ index: 0, message: { role: "assistant", content: text }, finish_reason: "stop" }], usage: out?.usage };
      return { status: 200, ms: Date.now() - started, response, request: req };
    } catch (e) {
      return { status: 400, ms: Date.now() - started, response: { error: { message: scrub(e?.message || "Workers AI error", env) } }, request: req };
    }
  }
  const headers = { "Content-Type": "application/json" };
  // A server secret (set by the admin) is preferred; otherwise the learner's own key for this request.
  const key = env[p.secret] || userKey;
  if (key) headers.Authorization = `Bearer ${key}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetcher(`${p.baseUrl.replace(/\/+$/, "")}/chat/completions`, { method: "POST", headers, body: JSON.stringify(req), signal: ctrl.signal });
    const raw = await res.text();
    let response;
    try { response = JSON.parse(scrub(raw, env, [userKey])); } catch { response = { raw: scrub(raw, env, [userKey]).slice(0, 4000) }; }
    return { status: res.status, ms: Date.now() - started, response, request: req };
  } catch (e) {
    return { status: 504, ms: Date.now() - started, response: { error: { message: e?.name === "AbortError" ? `No answer after ${TIMEOUT_MS / 1000}s.` : "Could not reach the provider." } }, request: req };
  } finally { clearTimeout(timer); }
}

export async function handle(request, env, fetcher = fetch) {
  const url = new URL(request.url);
  const ch = cors(request.headers.get("Origin"), env);
  if (request.method === "OPTIONS") return ch ? new Response(null, { status: 204, headers: ch }) : new Response(null, { status: 403 });
  if (url.pathname === "/" && request.method === "GET") return json({ ok: true, service: "freellm-codeinti", providers: DATA.providers.length });
  if (!ch) return json({ error: "Origin not allowed." }, 403);
  const reply = (b, s = 200) => json(b, s, ch);

  let user;
  try {
    const auth = request.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) throw new Error("missing");
    user = await verifyFirebaseToken(auth.slice(7), fetcher);
  } catch { return reply({ error: "Please sign in again." }, 401); }

  if (url.pathname === "/providers" && request.method === "GET") {
    const [q, w] = await Promise.all([quota(env, user.uid), accessWindow(env, user.uid)]);
    return reply({ source: DATA.source, updated: DATA.updated, providers: DATA.providers.map((p) => publicProvider(p, env)), dailyLimit: q.limit, left: q.left, window: w });
  }
  if (url.pathname !== "/chat" || request.method !== "POST") return reply({ error: "Not found." }, 404);
  if (Number(request.headers.get("Content-Length") || 0) > 200000) return reply({ error: "Request too large." }, 413);
  let body;
  try { body = await request.json(); } catch { return reply({ error: "Invalid JSON." }, 400); }
  const problem = validateChat(body);
  if (problem) return reply({ error: problem }, 400);
  const p = providerById(body.provider);
  const userKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  // The provider works if it's keyless/has a server secret, or the learner supplied their own key.
  if (!isEnabled(p, env) && !(userKey && !p.binding)) return reply({ error: `${p.name} needs an API key. Add your own free key to use it — there's a link to get one on the provider card.`, needsKey: true }, 400);
  const before = await accessWindow(env, user.uid);
  if (before.expired) return reply({ error: `Your ${before.hours} hours of API access for today are over. It resets at midnight UTC.`, window: before, expired: true }, 403);
  const q = await quota(env, user.uid);
  if (q.left <= 0) return reply({ error: `You have used all ${q.limit} requests for today. Try again tomorrow.`, left: 0 }, 429);
  const w = await accessWindow(env, user.uid, { start: true });   // first request of the day opens the 4-hour window
  const out = await callProvider(p, body, env, fetcher);
  await env.QUOTA.put(q.key, String(q.used + 1), { expirationTtl: 60 * 60 * 48 });
  return reply({ provider: p.id, endpoint: p.binding ? "Cloudflare Workers AI (binding)" : `${p.baseUrl}/chat/completions`, ...out, left: q.left - 1, window: w });
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (e) { console.error("freellm", e?.message); return json({ error: "Something went wrong." }, 500); }
  },
};
