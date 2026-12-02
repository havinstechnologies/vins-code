// The Job Finder Worker's AI: the one place a model gets connected.
// Nothing is connected right now (the Gemini API and Workers AI were removed on 2026-12-03), so every AI
// request answers 503 "AI isn't connected yet." and no daily quota is spent. Plug the new backend in here.
export const NOT_CONNECTED = "AI isn't connected yet.";

// askJson(env, fetcher, system, userText, { temperature, maxTokens }) -> { data } | { error, status }
// One JSON object for the system + user prompt (Job Finder features, tasks, note summaries, interview).
export async function askJson() {
  return { error: NOT_CONNECTED, status: 503 };
}

// nextStep(env, step, fetcher) -> { text } | { error, status }
// The next job-apply action as JSON text; prompts are in jobs.js (SYSTEM, buildPrompt).
export async function nextStep() {
  return { error: NOT_CONNECTED, status: 503 };
}
