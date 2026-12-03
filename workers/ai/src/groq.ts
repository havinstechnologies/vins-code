// Vins Code AI backend: one pool of Groq API keys behind every AI feature on vins-code.havinstechnologies.workers.dev.
//
// The other Workers (vins-code-genai, vins-code-jobfinder) reach it through a Service Binding (env.AI_BACKEND)
// and call chat(), stream() and models() over RPC (see index.ts). It has no public URL, so the keys never
// leave this Worker and nothing outside Vins Code can spend them.
//
// Keys: the GROQ_API_KEYS secret holds one or more keys, separated by commas, spaces or new lines.
// Each request starts at the next key in turn. A key that Groq rate-limits (429) on a model rests on that
// model until Groq's retry-after; a key Groq rejects (401) rests for an hour. The request then moves to the
// next key, and when no key can take it, to the next Groq model behind the Vins Code model (MODELS).
// Groq's limits belong to the organisation, not the key: keys from different Groq accounts add capacity,
// keys from one account share it.

export interface Env {
  GROQ_API_KEYS?: string;
  /** Only for local tests against a stand-in server; production always talks to Groq. */
  GROQ_BASE_URL?: string;
}

export type Part = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export interface Message { role: "system" | "user" | "assistant"; content: string | Part[] }
export interface ChatRequest {
  /** A Vins Code model id (see MODELS); unknown ids get "pro", and messages with images always use "vision". */
  model?: string;
  system?: string;
  messages: Message[];
  temperature?: number;
  maxTokens?: number;
  /** JSON mode: the answer is one JSON object. */
  json?: boolean;
}
export interface Usage { input: number; output: number }
/** model is the Vins Code model id that answered (the Groq model behind it stays in this Worker). */
export interface ChatResult { text: string; model: string; truncated: boolean; usage: Usage | null }
export interface ChatError { error: string; status: number }
/** models: the Vins Code models learners can pick that work right now; vision: whether images can be read. */
export interface ModelList { connected: boolean; keys: number; default: string | null; models: string[]; vision: boolean }
type Fetcher = typeof fetch;

// Vins Code's models and the Groq models behind each, best first. The pages only ever see the ids
// (their names live in Firestore content/ai). Groq's live list decides which Groq models are tried;
// one Groq retires drops out, and a Vins Code model is offered while any of its Groq models works.
// Checked against Groq's live list on 2026-12-03, when it offered gpt-oss-120b, gpt-oss-20b and qwen3.8-27b (text + images).
export const MODELS: Record<string, string[]> = {
  pro: ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"],
  fast: ["openai/gpt-oss-20b", "qwen/qwen3.8-27b", "openai/gpt-oss-120b"],
  code: ["qwen/qwen3.8-27b", "openai/gpt-oss-120b", "openai/gpt-oss-20b"],
  // Not offered in pickers: structured answers for features, and anything with images. Any other Groq
  // model that lists image input is tried for images after these.
  json: ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"],
  vision: ["qwen/qwen3.8-27b"],
};
export const PICKABLE = ["pro", "fast", "code"];
export const DEFAULT_MODEL = "pro";

export const NOT_CONNECTED = "AI isn't connected yet.";
const BUSY = "The AI is busy right now. Try again in a minute.";
const FAILED = "The AI could not answer right now. Try again.";
const DEFAULT_BASE = "https://api.groq.com/openai/v1";
const TIMEOUT_MS = 60_000;
const MAX_ATTEMPTS = 12;
const KEY_REJECTED_MS = 60 * 60_000;
const MAX_MESSAGES = 60;
const MAX_TEXT = 400_000;
const MAX_IMAGES = 5;   // Groq takes at most 5 images per request

// ---------- keys ----------
export const keysOf = (env: Env) => [...new Set(String(env.GROQ_API_KEYS || "").split(/[\s,;]+/).filter(Boolean))];
const baseOf = (env: Env) => (env.GROQ_BASE_URL || DEFAULT_BASE).replace(/\/+$/, "");

let turn = 0;
// "key" (rejected key) or "key model" (rate-limited on that model) -> resting until (ms).
const resting = new Map<string, number>();
const rests = (id: string, now = Date.now()) => {
  const until = resting.get(id);
  if (until === undefined) return false;
  if (until > now) return true;
  resting.delete(id);
  return false;
};
/** Keys that can try `model` now, starting at the next key in turn. */
function keysFor(keys: string[], model: string) {
  const start = turn++ % keys.length;
  return [...keys.slice(start), ...keys.slice(0, start)].filter((k) => !rests(k) && !rests(`${k} ${model}`));
}
// Groq's retry-after is in seconds; its rate-limit reset headers look like "2m59.56s" or "7.66s".
function waitMs(res: Response) {
  const after = Number(res.headers.get("retry-after"));
  if (after > 0) return Math.min(after * 1000, 24 * 3600_000);
  const reset = res.headers.get("x-ratelimit-reset-requests") || res.headers.get("x-ratelimit-reset-tokens") || "";
  const m = reset.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?$/);
  const ms = m ? ((Number(m[1] || 0) * 60 + Number(m[2] || 0)) * 60 + Number(m[3] || 0)) * 1000 : 0;
  return Math.min(Math.max(ms, 10_000), 24 * 3600_000);
}
export function _reset() { turn = 0; resting.clear(); live = { models: null, images: [], exp: 0 }; }

// ---------- Groq's live model list (cached 10 minutes) ----------
// models: every active model; images: the ones that take image input.
let live: { models: Set<string> | null; images: string[]; exp: number } = { models: null, images: [], exp: 0 };
async function liveModels(env: Env, fetcher: Fetcher): Promise<Set<string> | null> {
  if (live.models && Date.now() < live.exp) return live.models;
  for (const key of keysOf(env).filter((k) => !rests(k))) {
    try {
      const res = await fetcher(`${baseOf(env)}/models`, { headers: { Authorization: `Bearer ${key}` } });
      if (res.status === 401) { resting.set(key, Date.now() + KEY_REJECTED_MS); continue; }
      if (!res.ok) continue;
      const data: any = await res.json();
      const active = (data?.data || []).filter((m) => m?.active !== false);
      const images = active.filter((m) => Array.isArray(m.input_modalities) && m.input_modalities.includes("image")).map((m) => String(m.id));
      live = { models: new Set(active.map((m) => String(m.id))), images, exp: Date.now() + 10 * 60_000 };
      return live.models;
    } catch { /* try the next key */ }
  }
  return live.models;   // stale is better than nothing; null = not known
}

/** The Vins Code model for a request, and the Groq models to try for it now (minus what Groq doesn't offer). */
async function chainFor(env: Env, req: ChatRequest, fetcher: Fetcher) {
  const id = hasImages(req) ? "vision" : req.model && Object.hasOwn(MODELS, req.model) ? req.model : DEFAULT_MODEL;
  const offered = await liveModels(env, fetcher);
  const ids = id === "vision" ? [...new Set([...MODELS.vision, ...live.images])] : MODELS[id];
  return { id, models: offered ? ids.filter((m) => offered.has(m)) : ids };
}

export async function models(env: Env, fetcher: Fetcher = fetch): Promise<ModelList> {
  const keys = keysOf(env).length;
  if (!keys) return { connected: false, keys, default: null, models: [], vision: false };
  const offered = await liveModels(env, fetcher);
  const works = (id: string) => Boolean(offered) && (MODELS[id].some((m) => offered.has(m)) || (id === "vision" && live.images.length > 0));
  const pickable = PICKABLE.filter(works);
  return { connected: Boolean(offered), keys, default: pickable.includes(DEFAULT_MODEL) ? DEFAULT_MODEL : pickable[0] || null, models: pickable, vision: works("vision") };
}

// ---------- requests ----------
const hasImages = (req: ChatRequest) => req.messages.some((m) => Array.isArray(m.content) && m.content.some((p) => p.type === "image_url"));

export function validate(req: ChatRequest): string | null {
  if (!req || typeof req !== "object" || !Array.isArray(req.messages) || !req.messages.length) return "Send at least one message.";
  if (req.messages.length > MAX_MESSAGES) return "This conversation is too long.";
  let text = (req.system || "").length, images = 0;
  for (const m of req.messages) {
    if (!m || !["system", "user", "assistant"].includes(m.role)) return "Each message needs a role.";
    if (typeof m.content === "string") { text += m.content.length; continue; }
    if (!Array.isArray(m.content) || !m.content.length) return "Each message needs text.";
    for (const p of m.content) {
      if (p?.type === "text" && typeof p.text === "string") text += p.text.length;
      else if (p?.type === "image_url" && /^data:image\/(jpeg|png|webp);base64,/.test(p.image_url?.url || "")) images++;
      else return "Unsupported message part.";
    }
  }
  if (text > MAX_TEXT) return "This request is too long.";
  if (images > MAX_IMAGES) return `Send at most ${MAX_IMAGES} images.`;
  return null;
}

function groqBody(model: string, req: ChatRequest, { stream = false, json = Boolean(req.json) } = {}) {
  const system = [req.system, json ? "Reply with one JSON object only." : ""].filter(Boolean).join("\n\n");
  const body: Record<string, unknown> = {
    model,
    messages: system ? [{ role: "system", content: system }, ...req.messages] : req.messages,
    temperature: req.temperature ?? 0.7,
    max_completion_tokens: req.maxTokens ?? 1024,
  };
  if (stream) body.stream = true;
  if (json) body.response_format = { type: "json_object" };
  // Reasoning models think first: keep it short and leave the thinking out of the answer.
  if (model.startsWith("openai/gpt-oss")) { body.reasoning_effort = "low"; body.include_reasoning = false; }
  else if (model.startsWith("qwen/qwen3")) body.reasoning_effort = "none";
  return body;
}

const stripThinking = (text: string) => text.replace(/^\s*<think>[\s\S]*?<\/think>\s*/, "");
const usageOf = (u: any): Usage | null => (u ? { input: Number(u.prompt_tokens) || 0, output: Number(u.completion_tokens) || 0 } : null);

type Outcome =
  | { ok: Response; model: string }
  | ChatError;

/**
 * Sends the request to the first model and key that take it. `use` reads a successful response and returns
 * the result, or null when the answer was empty (then the next model is tried).
 */
async function attempt<T>(env: Env, req: ChatRequest, fetcher: Fetcher, stream: boolean, use: (res: Response, id: string) => Promise<T | null>): Promise<T | ChatError> {
  const problem = validate(req);
  if (problem) return { error: problem, status: 400 };
  const keys = keysOf(env);
  if (!keys.length) return { error: NOT_CONNECTED, status: 503 };
  const { id, models: chain } = await chainFor(env, req, fetcher);   // may find out a key is rejected
  if (keys.every((k) => rests(k))) return { error: "The AI is unavailable right now. Try again later.", status: 503 };
  if (!chain.length) return { error: id === "vision" ? "Screen and image reading isn't available right now." : "This AI model isn't available right now.", status: 503 };

  let tries = 0, limited = false, last: ChatError = { error: FAILED, status: 502 };
  for (const model of chain) {
    let json = Boolean(req.json), failures = 0;
    const queue = keysFor(keys, model);
    if (!queue.length) limited = true;   // every key is resting on this model
    for (let i = 0; i < queue.length; i++) {
      const key = queue[i];
      if (++tries > MAX_ATTEMPTS) return limited ? { error: BUSY, status: 429 } : last;
      const out = await send(env, key, model, groqBody(model, req, { stream, json }), fetcher);
      if ("ok" in out) {
        const result = await use(out.ok, id).catch(() => null);
        if (result) return result;
        last = { error: "The AI returned an empty answer. Try again.", status: 502 };
        break;   // next model
      }
      const { status, error } = out;
      if (status === 401) { resting.set(key, Date.now() + KEY_REJECTED_MS); console.warn("groq key rejected", key.slice(-4)); continue; }
      if (status === 429) { limited = true; continue; }   // send() set the rest
      if (status === 403) { resting.set(`${key} ${model}`, Date.now() + KEY_REJECTED_MS); continue; }
      if (status === 404) { live.models?.delete(model); break; }   // Groq retired it
      if (status === 413) break;   // over this model's request size limit: a bigger model may take it
      if (status === 400 && /json_validate_failed/.test(error) && json) { json = false; i--; continue; }   // same key, plain text
      if (status === 400) return { error: "The AI couldn't read that request.", status: 400 };
      last = { error: FAILED, status: 502 };
      if (++failures >= 2) break;   // Groq trouble with this model: try the next one
    }
  }
  return limited ? { error: BUSY, status: 429 } : last;
}

async function send(env: Env, key: string, model: string, body: unknown, fetcher: Fetcher): Promise<Outcome> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetcher(`${baseOf(env)}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    // The timeout covers the wait for Groq to start answering; a stream that has started runs to the end.
    if (res.ok) return { ok: res, model };
    const text = await res.text().catch(() => "");
    if (res.status === 429) resting.set(`${key} ${model}`, Date.now() + waitMs(res));
    const modelGone = res.status === 404 || (res.status === 400 && /model.*(not exist|decommission|not found|not supported)/i.test(text));
    if (res.status >= 400 && res.status < 500 && res.status !== 429) console.warn("groq", res.status, model, text.slice(0, 300));
    return { error: modelGone ? "model" : text.slice(0, 500), status: modelGone ? 404 : res.status };
  } catch {
    return { error: "network", status: 502 };
  } finally {
    clearTimeout(timer);
  }
}

/** One answer, all at once. */
export async function chat(env: Env, req: ChatRequest, fetcher: Fetcher = fetch): Promise<ChatResult | ChatError> {
  return attempt(env, req, fetcher, false, async (res, id) => {
    const data: any = await res.json();
    const choice = data?.choices?.[0];
    const text = stripThinking(String(choice?.message?.content ?? "")).trim();
    if (!text) return null;
    return { text, model: id, truncated: choice?.finish_reason === "length", usage: usageOf(data.usage) };
  });
}

// ---------- streaming ----------
// stream() always returns a byte stream of server-sent events:
//   data: {"t":"next piece of text"}   ...   data: {"done":true,"model":"pro","truncated":false,"usage":{...}}
// or a single data: {"error":"...","status":429} when the AI failed before writing anything (or part-way).
const enc = new TextEncoder();
const event = (o: unknown) => enc.encode(`data: ${JSON.stringify(o)}\n\n`);

export async function forEachSseData(body: ReadableStream<Uint8Array>, onData: (data: string) => unknown) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    buf += done ? dec.decode() : dec.decode(value, { stream: true });
    let i;
    while ((i = buf.search(/\r?\n/)) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(buf[i] === "\r" ? i + 2 : i + 1);
      if (line.startsWith("data:")) await onData(line.slice(5).trim());
    }
    if (done) break;
  }
  if (buf.startsWith("data:")) await onData(buf.slice(5).trim());
}

export async function stream(env: Env, req: ChatRequest, fetcher: Fetcher = fetch): Promise<ReadableStream<Uint8Array>> {
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const opened = await attempt(env, req, fetcher, true, async (res, id) => ({ res, model: id }));
  (async () => {
    try {
      if ("error" in opened) { await writer.write(event(opened)); return; }
      let any = false, truncated = false, usage: Usage | null = null;
      await forEachSseData(opened.res.body!, async (data) => {
        if (data === "[DONE]") return;
        let j: any;
        try { j = JSON.parse(data); } catch { return; }
        if (j.error) throw new Error(String(j.error.message || "stream error"));
        const choice = j.choices?.[0];
        const piece = choice?.delta?.content;
        if (piece) { any = true; await writer.write(event({ t: piece })); }
        if (choice?.finish_reason === "length") truncated = true;
        usage = usageOf(j.x_groq?.usage || j.usage) || usage;
      });
      await writer.write(event(any ? { done: true, model: opened.model, truncated, usage } : { error: "The AI returned an empty answer. Try again.", status: 502 }));
    } catch {
      await writer.write(event({ error: "The answer was cut off. Please try again.", status: 502 })).catch(() => {});
    } finally {
      await writer.close().catch(() => {});
    }
  })();
  return readable;
}
