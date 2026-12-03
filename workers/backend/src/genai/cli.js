// Vins Code CLI: sign in from a terminal and chat with Vins Code's AI.
//
// Device login (like `gh auth login`), no password ever typed in the terminal:
//   POST /cli/start                       -> { device_code, user_code, verification_uri, interval, expires_in }
//   POST /cli/approve  (site login, vins-code.havinstechnologies.workers.dev)  { user_code }  -> the browser approves the terminal
//   POST /cli/poll     { device_code }    -> { status: "pending" | "approved" (+ token, email) | "expired" }
// Then, with the CLI token (Authorization: Bearer cit_...):
//   GET  /cli/me                          -> { email, providers }
//   POST /cli/chat     { provider?, model?, messages[], system? } -> { text, model, provider }
//                      with stream: true -> text/event-stream: {"t":"..."} pieces, then {"done":true,...} or {"error":...}
//   POST /cli/logout                      -> revokes this token
// Tokens are random, stored only as SHA-256 hashes in KV, and expire after TOKEN_DAYS.

const TOKEN_DAYS = 90;
const DEVICE_TTL = 600;           // seconds a login code stays valid
const POLL_INTERVAL = 3;
const CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXZ";   // no vowels/lookalikes: no accidental words, easy to read aloud

const sha256 = async (value) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))]
  .map((b) => b.toString(16).padStart(2, "0")).join("");
const randomHex = (bytes) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
function userCode() {
  const pick = crypto.getRandomValues(new Uint8Array(8));
  const chars = [...pick].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4)}`;
}
export const normalizeUserCode = (v) => {
  const c = String(v || "").toUpperCase().replace(/[^A-Z]/g, "");
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : null;
};
const TOKEN_RE = /^cit_[0-9a-f]{64}$/;

// Best-effort, per-isolate limit on new login codes per IP (each code costs KV writes).
const START_LIMIT = 8, START_WINDOW_MS = 10 * 60 * 1000;
const starts = new Map();
function tooManyStarts(ip) {
  const now = Date.now();
  const list = (starts.get(ip) || []).filter((t) => now - t < START_WINDOW_MS);
  if (list.length >= START_LIMIT) { starts.set(ip, list); return true; }
  list.push(now);
  starts.set(ip, list);
  if (starts.size > 5000) starts.clear();
  return false;
}

async function readJson(request) {
  if (Number(request.headers.get("Content-Length") || 0) > 200000) return { error: "Request too large." };
  try { return { body: await request.json() }; } catch { return { error: "Invalid JSON." }; }
}

export async function userFromCliToken(env, header) {
  const raw = String(header || "").replace(/^Bearer\s+/i, "");
  if (!TOKEN_RE.test(raw)) return null;
  const key = `ct:${await sha256(raw)}`;
  const rec = await env.QUOTA.get(key);
  if (!rec) return null;
  try { return { ...JSON.parse(rec), tokenKey: key }; } catch { return null; }
}

/**
 * deps: { reply, cliReply, verifyFirebase(header) -> user|null, providers(env) -> info,
 *         chat(env, body) -> { text, model, provider } | { error, status },
 *         chatStream(env, body) -> Response (event stream) | { error, status }, validate(body) -> error|null, siteOrigin: bool }
 */
export async function handleCli(request, env, url, deps) {
  const path = url.pathname;
  const out = deps.cliReply;

  // ----- device login -----
  if (path === "/cli/start" && request.method === "POST") {
    if (tooManyStarts(request.headers.get("CF-Connecting-IP") || "unknown")) return out({ error: "Too many login attempts. Wait a few minutes." }, 429);
    const device = randomHex(32);
    const code = userCode();
    const deviceKey = `cd:${await sha256(device)}`;
    await env.QUOTA.put(deviceKey, JSON.stringify({ code, status: "pending", at: Date.now() }), { expirationTtl: DEVICE_TTL });
    await env.QUOTA.put(`cu:${code}`, deviceKey, { expirationTtl: DEVICE_TTL });
    const site = env.CLI_SITE || "https://vins-code.havinstechnologies.workers.dev";
    return out({
      device_code: device, user_code: code, interval: POLL_INTERVAL, expires_in: DEVICE_TTL,
      verification_uri: `${site}/dashboard/cli/`,
      verification_uri_complete: `${site}/dashboard/cli/?code=${encodeURIComponent(code)}`,
    });
  }

  if (path === "/cli/approve" && request.method === "POST") {
    if (!deps.siteOrigin) return deps.reply({ error: "Approve from vins-code.havinstechnologies.workers.dev." }, 403);
    const user = await deps.verifyFirebase(request.headers.get("Authorization"));
    if (!user) return deps.reply({ error: "Please sign in again." }, 401);
    const { body, error } = await readJson(request);
    if (error) return deps.reply({ error }, 400);
    const code = normalizeUserCode(body?.user_code);
    if (!code) return deps.reply({ error: "Enter the 8-letter code shown in your terminal." }, 400);
    const deviceKey = await env.QUOTA.get(`cu:${code}`);
    const rec = deviceKey && JSON.parse((await env.QUOTA.get(deviceKey)) || "null");
    if (!rec || rec.status !== "pending") return deps.reply({ error: "That code is not valid or has expired. Run `vinscode login` again." }, 404);
    const token = `cit_${randomHex(32)}`;
    const email = typeof user.email === "string" ? user.email : null;
    await env.QUOTA.put(`ct:${await sha256(token)}`, JSON.stringify({ uid: user.uid, email, at: Date.now() }), { expirationTtl: TOKEN_DAYS * 86400 });
    // Hand the token over to the waiting terminal exactly once (it is deleted on the next poll).
    await env.QUOTA.put(deviceKey, JSON.stringify({ ...rec, status: "approved", token, email }), { expirationTtl: DEVICE_TTL });
    await env.QUOTA.delete(`cu:${code}`);
    return deps.reply({ ok: true, email });
  }

  if (path === "/cli/poll" && request.method === "POST") {
    const { body, error } = await readJson(request);
    if (error) return out({ error }, 400);
    if (typeof body?.device_code !== "string" || !/^[0-9a-f]{64}$/.test(body.device_code)) return out({ error: "Invalid device code." }, 400);
    const deviceKey = `cd:${await sha256(body.device_code)}`;
    const rec = JSON.parse((await env.QUOTA.get(deviceKey)) || "null");
    if (!rec) return out({ status: "expired" });
    if (rec.status !== "approved") return out({ status: "pending", interval: POLL_INTERVAL });
    await env.QUOTA.delete(deviceKey);
    return out({ status: "approved", token: rec.token, email: rec.email });
  }

  // ----- token routes -----
  const account = await userFromCliToken(env, request.headers.get("Authorization"));
  if (!account) return out({ error: "Not signed in. Run `vinscode login`.", needsLogin: true }, 401);

  if (path === "/cli/me" && request.method === "GET") return out({ email: account.email, providers: await deps.providers(env) });

  if (path === "/cli/logout" && request.method === "POST") {
    await env.QUOTA.delete(account.tokenKey);
    return out({ ok: true });
  }

  if (path === "/cli/chat" && request.method === "POST") {
    const { body, error } = await readJson(request);
    if (error) return out({ error }, 400);
    const chatBody = { provider: body?.provider || "groq", model: body?.model, messages: body?.messages, system: body?.system };
    if (chatBody.model === undefined) delete chatBody.model;
    if (chatBody.system === undefined) delete chatBody.system;
    const problem = deps.validate(chatBody);
    if (problem) return out({ error: problem }, 400);
    if (body?.stream === true && deps.chatStream) {
      const streamed = await deps.chatStream(env, chatBody, account);
      return streamed instanceof Response ? streamed : out({ error: streamed.error }, streamed.status || 502);
    }
    const result = await deps.chat(env, chatBody, account);
    if (result.error) return out({ error: result.error }, result.status || 502);
    return out(result);
  }

  return out({ error: "Not found." }, 404);
}
