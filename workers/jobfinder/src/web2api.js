// Shared gemini-web2api client for the Job Finder Worker.
// web2api is flaky and sometimes hangs, so we run TWO independent proxy Workers (bindings WEB2API,
// WEB2API2) and hit both at once with a short timeout. First valid reply wins; a stuck backend is
// aborted quickly. This is far more reliable and faster than hammering one proxy with many models.
const MODELS = ["gemini-3.6-flash", "gemini-3.5-flash", "gemini-flash-lite", "gemini-auto"];
const URL1 = "https://web2api.internal/v1/chat/completions";
const PER_TRY_MS = 14000;

function backends(env, fetcher) {
  const list = [];
  if (env.WEB2API) list.push((init) => env.WEB2API.fetch(new Request(URL1, init)));
  if (env.WEB2API2) list.push((init) => env.WEB2API2.fetch(new Request(URL1, init)));
  if (!list.length && env.WEB2API_URL) {
    const u = env.WEB2API_URL.replace(/\/+$/, "") + "/v1/chat/completions";
    list.push((init) => fetcher(u, init));
  }
  return list;
}

// Returns { content } on success, or { error, status }.
export async function web2apiChat(env, fetcher, messages, { temperature = 0.3, maxTokens = 1024 } = {}) {
  const bes = backends(env, fetcher);
  if (!bes.length || !env.WEB2API_KEY) return { error: "AI is not set up yet.", status: 503 };
  const models = env.WEB2API_MODEL ? [env.WEB2API_MODEL, ...MODELS.filter((m) => m !== env.WEB2API_MODEL)] : MODELS;

  const attempt = (send, model) => askOne(env, send, model, messages, { temperature, maxTokens, timeoutMs: PER_TRY_MS });

  // Up to 2 rounds. Each round fires one request per backend (different model each), in parallel.
  let rateLimited = false;
  for (let round = 0; round < 2; round++) {
    const batch = bes.map((send, i) => attempt(send, models[(round * bes.length + i) % models.length]));
    try { return { content: await Promise.any(batch) }; }
    catch (agg) { if ((agg.errors || []).some((e) => e.status === 429)) rateLimited = true; }
  }
  return rateLimited ? { error: "The AI is busy (rate limit). Try again in a minute.", status: 429 }
    : { error: "The AI could not answer right now. Try again.", status: 502 };
}

// One request to one backend with one model. Resolves with the reply text; rejects on error, empty reply or timeout.
async function askOne(env, send, model, messages, { temperature, maxTokens, timeoutMs }) {
  const init = { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.WEB2API_KEY}` },
    body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens, stream: false }) };
  // Hard cap: the service-binding fetch can ignore AbortSignal, so race it against a timer.
  const res = await Promise.race([
    send(init),
    new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error("timeout"), { status: 504 })), timeoutMs)),
  ]);
  if (!res.ok) throw Object.assign(new Error("upstream"), { status: res.status });
  const content = (await res.json().catch(() => ({})))?.choices?.[0]?.message?.content;
  if (!content || !content.trim()) throw new Error("empty");
  return content;
}

// Fires every model on every backend at once. Resolves { value, model } with the first reply that accept(content)
// turns into a value (accept returns null to reject a reply), or { error, status } when none succeed.
export async function web2apiRace(env, fetcher, messages, accept, { temperature = 0.3, maxTokens = 1024, timeoutMs = 30000 } = {}) {
  const bes = backends(env, fetcher);
  if (!bes.length || !env.WEB2API_KEY) return { error: "AI is not set up yet.", status: 503 };
  const tries = bes.flatMap((send) => MODELS.map(async (model) => {
    const value = accept(await askOne(env, send, model, messages, { temperature, maxTokens, timeoutMs }));
    if (value == null) throw new Error("rejected");
    return { value, model };
  }));
  try { return await Promise.any(tries); }
  catch (agg) {
    const errors = agg.errors || [];
    if (errors.some((e) => e.status === 429)) return { error: "The AI is busy (rate limit). Try again in a minute.", status: 429 };
    if (errors.some((e) => e.message === "rejected")) return { error: "The AI made a task that didn't follow the rules. Try again.", status: 502 };
    return { error: "The AI could not answer right now. Try again.", status: 502 };
  }
}

// Pull the first {...} JSON object out of a model reply (tolerates stray text / code fences).
export function extractJson(text) {
  const m = String(text || "").replace(/^```(?:json)?/i, "").replace(/```$/, "").match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}
