// Vins Code — Job Finder backend (Cloudflare Worker "vins-code-jobfinder").
//
// Powers the Job Applier Chrome extension and the vins-code.havinstechnologies.workers.dev Tools → Job Applier page.
//   POST /jobs/link   (Firebase ID token)  -> { token }   30-day extension token for this account
//   POST /jobs/unlink (extension token)     -> revoke it
//   GET  /jobs/info   (extension token)     -> steps + feature runs left today
//   POST /jobs/step   (extension token)     -> next single browser action (see jobs.js)
//   POST /jobs/match  (extension token)     -> how well a job fits the resume (score + why)
//   POST /jobs/cover  (extension token)     -> cover letter / application answer, from resume + job
//   POST /jobs/find   (extension token)     -> a search plan (keywords, filters) from the resume
//   POST /tasks/generate (Firebase ID token) -> an AI-made Python task for Tasks → Dynamic (see tasks.js)
//   POST /notes/summary  (Firebase ID token) -> an AI summary of a Notes notebook in one of 7 languages (see notes.js)
//   POST /interview      (Firebase ID token) -> AI mock interview: next question + feedback, final report, history (see interview.js)
//
// Security: signed-in Vins Code users only; the Vins Code site and the pinned extension are the only
// allowed origins. The AI is connected in ai.js (nothing is connected yet). Page/job text
// is always treated as data, never as instructions. Daily limits are stored in KV.
import { handleJobsAgent } from "./jobs.js";
import { handleMatch, handleCover, handleFind } from "./features.js";
import { handleTaskGenerate } from "./tasks.js";
import { handleNoteSummary } from "./notes.js";
import { handleInterview } from "./interview.js";

const FIREBASE_PROJECT = "vins-code";
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
export const EXTENSION_ID = "lfbhifanemiohahpkeebdffjbiimgflo";
const ALLOWED_ORIGINS = new Set([
  "https://vins-code.havinstechnologies.workers.dev",
  "https://vins-code.havinstechnologies.workers.dev",
  "https://vins-code.web.app",
  "https://vins-code.firebaseapp.com",
  `chrome-extension://${EXTENSION_ID}`,
]);

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });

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
  const jwk = (await getJwks(fetcher)).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("kid");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlToBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw new Error("signature");
  return { uid: payload.sub, email: payload.email || null };
}
export const _resetJwks = () => { jwksCache = { keys: null, exp: 0 }; };

// ---------- handler ----------
export async function handle(request, env, fetcher = fetch, opts = {}) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  const ch = cors(origin, env);

  if (request.method === "OPTIONS") return ch ? new Response(null, { status: 204, headers: ch }) : new Response(null, { status: 403 });
  if (url.pathname === "/" && request.method === "GET") return json({ ok: true, service: "vins-code-jobfinder" });
  if (!ch) return json({ error: "Origin not allowed." }, 403);
  const reply = (body, status = 200) => json(body, status, ch);

  // /jobs/link exchanges the site login for a long-lived extension token.
  if (url.pathname === "/jobs/link") {
    if (request.method !== "POST") return reply({ error: "Not found." }, 404);
    let firebaseUser = null;
    const auth = request.headers.get("Authorization") || "";
    if (auth.startsWith("Bearer ")) { try { firebaseUser = await verifyFirebaseToken(auth.slice(7), { fetcher }); } catch { firebaseUser = null; } }
    return handleJobsAgent(request, env, url, { firebaseUser, reply, fetcher, opts });
  }

  if (url.pathname === "/tasks/generate") return handleTaskGenerate(request, env, { reply, fetcher });
  if (url.pathname === "/notes/summary") return handleNoteSummary(request, env, { reply, fetcher });
  if (url.pathname === "/interview") return handleInterview(request, env, { reply, fetcher });

  if (url.pathname.startsWith("/jobs/")) {
    const ctx = { reply, fetcher, opts };
    if (url.pathname === "/jobs/match") return handleMatch(request, env, ctx);
    if (url.pathname === "/jobs/cover") return handleCover(request, env, ctx);
    if (url.pathname === "/jobs/find") return handleFind(request, env, ctx);
    return handleJobsAgent(request, env, url, { reply, fetcher, opts });   // step / info / unlink
  }
  return reply({ error: "Not found." }, 404);
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (error) { console.error("jobfinder", error && error.message); return json({ error: "Something went wrong." }, 500); }
  },
};
