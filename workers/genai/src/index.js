// Code Init — Gen AI backend (Cloudflare Worker).
//
// No AI is connected (see ai.js): the chat, voice, notebook and resume routes answer 503 until the new
// backend is plugged in. The Gemini and Groq calls and their API key secrets were removed on 2026-12-03.
//
//   POST /chat, POST /voice/vision           -> 503 { error }
//   /notebook/*, /resume/*                    -> 503 { error: { message } }   (the shape their clients read)
//   GET  /models                              -> { providers: {} }   nothing connected
//   /cli/*                                    -> Code Init CLI login (see cli.js)
//
// Security
// - Every request needs a Firebase ID token (Authorization: Bearer <token>) for project codeinit-bf520.
//   Tokens are verified here (RS256 signature against Google's public keys, issuer, audience, expiry).
// - CORS only allows the Code Init site origins.

import { handleCli } from "./cli.js";
import { NOT_CONNECTED } from "./ai.js";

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

// ---------- handler ----------
export async function handle(request, env, fetcher = fetch) {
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
    });
  }

  if (!ch) return json({ error: "Origin not allowed." }, 403);

  const reply = (body, status = 200) => json(body, status, ch);

  try {
    const auth = request.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) throw new Error("missing");
    await verifyFirebaseToken(auth.slice(7), { fetcher });
  } catch {
    return reply({ error: "Please sign in again." }, 401);
  }

  if (url.pathname === "/models" && request.method === "GET") return reply({ providers: {} });
  if (url.pathname.startsWith("/notebook/") || url.pathname.startsWith("/resume/")) return reply({ error: { message: NOT_CONNECTED } }, 503);
  if ((url.pathname === "/chat" || url.pathname === "/voice/vision") && request.method === "POST") return reply({ error: NOT_CONNECTED }, 503);
  return reply({ error: "Not found." }, 404);
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (error) { console.error("genai", error && error.message); return json({ error: "Something went wrong." }, 500); }
  },
};
