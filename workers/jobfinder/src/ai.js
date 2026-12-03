// The Job Finder Worker's AI: Vins Code's own backend, the Worker "vins-code-ai" (a pool of Groq keys, see
// workers/ai), reached over RPC through the AI_BACKEND Service Binding. Without the binding every AI request
// answers 503 "AI isn't connected yet." and no daily quota is spent.
export const NOT_CONNECTED = "AI isn't connected yet.";

async function ask(env, req) {
  if (!env.AI_BACKEND) return { error: NOT_CONNECTED, status: 503 };
  try { return await env.AI_BACKEND.chat(req); }
  catch (error) { console.error("ai", error?.message); return { error: "The AI could not answer right now. Try again.", status: 502 }; }
}

// askJson(env, fetcher, system, userText, { temperature, maxTokens }) -> { data } | { error, status }
// One JSON object for the system + user prompt (Job Finder features, tasks, note summaries, interview).
export async function askJson(env, _fetcher, system, userText, { temperature = 0.3, maxTokens = 2048 } = {}) {
  const out = await ask(env, { model: "json", json: true, system, messages: [{ role: "user", content: userText }], temperature, maxTokens });
  return out.error ? out : parseJsonReply(out.text);
}

// nextStep(env, { system, prompt, screenshot? }) -> { text } | { error, status }
// The next job-apply action as JSON text; the prompt is built in jobs.js. A screenshot (data: URL) goes to a vision model.
export async function nextStep(env, { system, prompt, screenshot }) {
  const content = screenshot ? [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: screenshot } }] : prompt;
  const out = await ask(env, { model: "json", json: true, system, messages: [{ role: "user", content }], temperature: 0.2, maxTokens: 1024 });
  return out.error ? out : { text: out.text };
}

export function parseJsonReply(text) {
  const cleaned = String(text).replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  // Be forgiving: pull the first {...} block if the model added stray text.
  const match = cleaned.match(/\{[\s\S]*\}/);
  try { return { data: JSON.parse(match ? match[0] : cleaned) }; }
  catch { return { error: "The AI reply couldn't be read. Try again.", status: 502 }; }
}
