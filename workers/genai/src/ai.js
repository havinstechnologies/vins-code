// The Gen AI Worker's AI: Vins Code's own backend, the Worker "vins-code-ai" (a pool of Groq keys, see
// workers/ai), reached over RPC through the AI_BACKEND Service Binding. Without the binding every AI route
// answers 503 "AI isn't connected yet."
export const NOT_CONNECTED = "AI isn't connected yet.";
const FAILED = { error: "The AI could not answer right now. Try again.", status: 502 };
const NONE = { connected: false, keys: 0, default: null, models: [], vision: false };

// chat(env, { model?, system?, messages, temperature?, maxTokens?, json? })
//   -> { text, model, truncated, usage: { input, output } | null } | { error, status }
// model: a Vins Code model id: "pro" (default), "fast", "code", or "json" / "vision" for features.
// messages: [{ role, content }] where content is text, or [{ type: "text", text }, { type: "image_url", image_url: { url: "data:..." } }]
export async function chat(env, req) {
  if (!env.AI_BACKEND) return { error: NOT_CONNECTED, status: 503 };
  try { return await env.AI_BACKEND.chat(req); }
  catch (error) { console.error("ai chat", error?.message); return FAILED; }
}

// -> { connected, keys, default, models: [Vins Code model ids that work now], vision: boolean }
export async function models(env) {
  if (!env.AI_BACKEND) return NONE;
  try { return await env.AI_BACKEND.models(); }
  catch (error) { console.error("ai models", error?.message); return NONE; }
}

// The answer piece by piece. Resolves when the first event arrives:
//   { error, status }  the AI failed before writing anything (so the route can answer with a normal error), or
//   { events }         an async iterator of { t } pieces, ending with { done, model, truncated, usage } or { error, status }.
export async function openStream(env, req) {
  if (!env.AI_BACKEND) return { error: NOT_CONNECTED, status: 503 };
  let body;
  try { body = await env.AI_BACKEND.stream(req); }
  catch (error) { console.error("ai stream", error?.message); return FAILED; }
  const events = readEvents(body);
  const first = await events.next().catch(() => ({ done: true }));
  if (first.done) return FAILED;
  if (first.value.error) { events.return(); return { error: first.value.error, status: first.value.status || 502 }; }
  return { events: (async function* () { yield first.value; yield* events; })() };
}

async function* readEvents(body) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      buf += done ? dec.decode() : dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n\n")) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 2);
        if (line.startsWith("data: ")) yield JSON.parse(line.slice(6));
      }
      if (done) return;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

// Message content with an inline image: [{ type: "text", text }, { type: "image_url", image_url: { url } }].
export const withImages = (text, images) => [
  ...(text ? [{ type: "text", text }] : []),
  ...images.map(({ mimeType, data }) => ({ type: "image_url", image_url: { url: `data:${mimeType};base64,${data}` } })),
];
