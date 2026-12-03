// Vins Code — Free LLM APIs backend (Cloudflare Worker "vins-code-freellm").
//
// Directory of the free LLM providers listed in https://github.com/open-free-llm-api/awesome-freellm-apis
// (data in providers.json). No AI is connected: the playground's chat answers 503 until the new backend is
// plugged in. The provider calls, their API key secrets and the Workers AI binding were removed on 2026-12-03.
//
//   GET  /providers  (login) -> providers + models, none enabled
//   POST /chat       (login) -> 503 "AI isn't connected yet."
//
// Security: Vins Code site origins only; Firebase login required.
import DATA from "./providers.json" with { type: "json" };

const FIREBASE_PROJECT = "vins-code";
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const ALLOWED_ORIGINS = new Set([
  "https://vins-code.havinstechnologies.workers.dev",
  "https://vins-code.havinstechnologies.workers.dev",
  "https://vins-code.web.app",
  "https://vins-code.firebaseapp.com",
]);
export const NOT_CONNECTED = "AI isn't connected yet.";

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
// secretName is the env var a learner's own key goes in (used in the page's code samples); the Worker reads no keys.
function publicProvider(p) {
  const { secret, ...rest } = p;
  return { ...rest, enabled: false, secretName: p.keyless ? null : secret };
}

export async function handle(request, env, fetcher = fetch) {
  const url = new URL(request.url);
  const ch = cors(request.headers.get("Origin"), env);
  if (request.method === "OPTIONS") return ch ? new Response(null, { status: 204, headers: ch }) : new Response(null, { status: 403 });
  if (url.pathname === "/" && request.method === "GET") return json({ ok: true, service: "vins-code-freellm", providers: DATA.providers.length });
  if (!ch) return json({ error: "Origin not allowed." }, 403);
  const reply = (b, s = 200) => json(b, s, ch);

  try {
    const auth = request.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) throw new Error("missing");
    await verifyFirebaseToken(auth.slice(7), fetcher);
  } catch { return reply({ error: "Please sign in again." }, 401); }

  if (url.pathname === "/providers" && request.method === "GET") {
    return reply({ source: DATA.source, updated: DATA.updated, providers: DATA.providers.map(publicProvider) });
  }
  if (url.pathname === "/chat" && request.method === "POST") return reply({ error: NOT_CONNECTED }, 503);
  return reply({ error: "Not found." }, 404);
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (e) { console.error("freellm", e?.message); return json({ error: "Something went wrong." }, 500); }
  },
};
