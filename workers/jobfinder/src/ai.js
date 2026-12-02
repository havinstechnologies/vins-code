// Cloudflare Workers AI (binding AI): the Job Finder Worker's AI when no official Gemini API key is set.
// Used by askJson (features.js) and the job-apply steps (jobs.js).
// Fastest Workers AI model on the Free plan that writes valid tasks (5-10 s). Free plan: 10k neurons a day,
// about 60 task-sized replies.
export const AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const AI_TRY_MS = 25000;

export const hasWorkersAi = (env) => typeof env.AI?.run === "function";

// One Workers AI chat request. Returns { content } or { error, status }.
export async function workersAiChat(env, messages, { temperature = 0.3, maxTokens = 1024 } = {}) {
  if (!hasWorkersAi(env)) return { error: "AI is not set up yet.", status: 503 };
  try {
    const res = await Promise.race([
      env.AI.run(AI_MODEL, { messages, temperature, max_tokens: maxTokens }),
      new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error("timeout"), { status: 504 })), AI_TRY_MS)),
    ]);
    const out = res?.response ?? res?.choices?.[0]?.message?.content;
    const content = typeof out === "string" ? out : out ? JSON.stringify(out) : "";
    if (!content.trim()) return { error: "The AI could not answer right now. Try again.", status: 502 };
    return { content };
  } catch (error) {
    if (error?.status === 429 || /rate|limit|neuron/i.test(String(error?.message))) return { error: "The AI is busy (rate limit). Try again in a minute.", status: 429 };
    return { error: "The AI could not answer right now. Try again.", status: 502 };
  }
}

// Pull the first {...} JSON object out of a model reply (tolerates stray text / code fences).
export function extractJson(text) {
  const m = String(text || "").replace(/^```(?:json)?/i, "").replace(/```$/, "").match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}
