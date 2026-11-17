// Shared gemini-web2api client for the Job Finder Worker.
// web2api is flaky and sometimes hangs, so we run TWO independent proxy Workers (bindings WEB2API,
// WEB2API2) and hit both at once with a short timeout. First valid reply wins; a stuck backend is
// aborted quickly. This is far more reliable and faster than hammering one proxy with many models.
// Gemini web also blocks Cloudflare's addresses on and off (HTTP 405), and then every proxy request in a call fails
// together, so Cloudflare Workers AI (binding AI) joins the race as the backup: see startAi in web2apiRace.
const MODELS = ["gemini-3.6-flash", "gemini-3.5-flash", "gemini-flash-lite", "gemini-auto"];
const URL1 = "https://web2api.internal/v1/chat/completions";
// Fastest Workers AI model on the Free plan that writes valid tasks (5-10 s). Free plan: 10k neurons a day,
// about 60 task-sized replies; after that the backup fails and the proxies are all that's left.
const AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const AI_HEDGE_MS = 12000;   // no proxy reply by then -> start the backup anyway
const AI_TRY_MS = 25000;
const AI_TRIES = 2;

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

// Returns { content } on success, or { error, status }. Uses the same retrying race as web2apiRace; a reply without
// a JSON object in it counts as a failure and is asked again.
export async function web2apiChat(env, fetcher, messages, { temperature = 0.3, maxTokens = 1024 } = {}) {
  const r = await web2apiRace(env, fetcher, messages, (text) => (extractJson(text) ? text : null), { temperature, maxTokens, timeoutMs: 30000 });
  if (!r.error) return { content: r.value };
  return r.status === 502 ? { error: "The AI could not answer right now. Try again.", status: 502 } : r;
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

// One Workers AI request. Resolves with the reply text; rejects on error, empty reply or timeout.
async function askWorkersAi(env, messages, { temperature, maxTokens }) {
  const res = await Promise.race([
    env.AI.run(AI_MODEL, { messages, temperature, max_tokens: maxTokens }),
    new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error("timeout"), { status: 504 })), AI_TRY_MS)),
  ]);
  const out = res?.response ?? res?.choices?.[0]?.message?.content;
  const content = typeof out === "string" ? out : out ? JSON.stringify(out) : "";
  if (!content.trim()) throw new Error("empty");
  return content;
}

// Keeps RACE_WIDTH requests in flight on every backend (each with a different model). When one fails or its reply
// is rejected, another starts on the same backend with the next model, until a reply is accepted, maxTries requests
// were made or the timeoutMs budget runs out. web2api fails roughly one request in three (HTTP 502 after ~10 s), and
// more often when a backend gets many requests at once, so retrying beats firing everything in one burst.
// Resolves { value, model } with the first reply that accept(content) turns into a value (accept returns null to
// reject a reply), or { error, status } when none succeed.
const RACE_WIDTH = 2;
const RACE_TRY_MS = 20000;
// Indexes into MODELS for a backend's 1st, 2nd, ... request: both start with the two main models, in a different
// order (the light models fail more often), then the light ones, then the main ones again.
const MODEL_ORDER = [[0, 1, 2, 3, 0, 1], [1, 0, 3, 2, 1, 0]];
export async function web2apiRace(env, fetcher, messages, accept, { temperature = 0.3, maxTokens = 1024, timeoutMs = 30000, maxTries = 12 } = {}) {
  const bes = backends(env, fetcher);
  const hasAi = typeof env.AI?.run === "function";
  if ((!bes.length || !env.WEB2API_KEY) && !hasAi) return { error: "AI is not set up yet.", status: 503 };
  const deadline = Date.now() + timeoutMs;
  const errors = [];
  const used = bes.map(() => 0);   // requests made per backend
  let tries = 0, running = 0, done = false, hedge;
  let webOut = !bes.length || !env.WEB2API_KEY;   // no proxy request is running or will start
  let ai = hasAi ? "idle" : "done";               // idle | running | done
  return new Promise((resolve) => {
    const finish = (result) => { if (!done) { done = true; clearTimeout(hedge); resolve(result); } };
    const giveUp = () => { if (webOut && ai === "done") finish(failure(errors)); };
    // The backup starts at the first proxy failure, after AI_HEDGE_MS, or when the proxies give up, whichever is first.
    // A retry only starts before the deadline.
    const startAi = async () => {
      if (done || ai !== "idle") return;
      ai = "running";
      for (let i = 0; i < AI_TRIES && !done && (i === 0 || Date.now() < deadline); i++) {
        try {
          const value = accept(await askWorkersAi(env, messages, { temperature, maxTokens }));
          if (value == null) throw new Error("rejected");
          return finish({ value, model: AI_MODEL });
        } catch (err) { errors.push(err); }
      }
      ai = "done";
      giveUp();
    };
    const launch = (send, b) => {
      if (done) return;
      const left = deadline - Date.now();
      if (tries >= maxTries || left < 2000) { if (!running) { webOut = true; startAi(); giveUp(); } return; }
      const order = MODEL_ORDER[b % MODEL_ORDER.length];
      const model = MODELS[order[used[b]++ % order.length]];
      tries++;
      running++;
      askOne(env, send, model, messages, { temperature, maxTokens, timeoutMs: Math.min(RACE_TRY_MS, left) })
        .then((text) => {
          const value = accept(text);
          if (value == null) throw new Error("rejected");
          finish({ value, model });
        })
        .catch((err) => { errors.push(err); startAi(); })
        .finally(() => {
          running--;
          // A busy backend gets a short pause before the next try.
          if (errors.at(-1)?.status === 429) setTimeout(() => launch(send, b), 1500); else launch(send, b);
        });
    };
    if (hasAi) hedge = setTimeout(startAi, AI_HEDGE_MS);
    if (webOut) startAi();
    else bes.forEach((send, b) => { for (let i = 0; i < RACE_WIDTH; i++) launch(send, b); });
  });
}

function failure(errors) {
  if (errors.some((e) => e.status === 429)) return { error: "The AI is busy (rate limit). Try again in a minute.", status: 429 };
  if (errors.some((e) => e.message === "rejected")) return { error: "The AI made a task that didn't follow the rules. Try again.", status: 502 };
  return { error: "The AI could not answer right now. Try again.", status: 502 };
}

// Pull the first {...} JSON object out of a model reply (tolerates stray text / code fences).
export function extractJson(text) {
  const m = String(text || "").replace(/^```(?:json)?/i, "").replace(/```$/, "").match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}
