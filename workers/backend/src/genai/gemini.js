// The notebook helper and the AI Resume Builder speak the Gemini API (generateContent and
// streamGenerateContent). These turn their requests into the AI backend's chat request, and its answers
// back into Gemini's response shape, so neither client needs to change. Any model name in the URL is
// accepted: a Vins Code model id ("pro", "fast", "code") is used, anything else gets the default.
import { withImages } from "./ai.js";

const NOTEBOOK_MAX_TEXT = 60000;
const RESUME_MAX_TEXT = 120000;
const RESUME_MAX_PARTS = 11;   // the editor's PDF import sends up to 10 page images and a prompt
const MAX_IMAGES = 5;          // the most Groq's vision models take in one request

const systemOf = (body) => {
  const s = body.systemInstruction;
  if (s === undefined) return "";
  if (typeof s === "string") return s;
  const parts = s?.parts;
  if (!Array.isArray(parts) || parts.some((p) => typeof p?.text !== "string")) return null;
  return parts.map((p) => p.text).join("\n");
};

// Notebook: text-only conversations. Returns the chat request, or null when the body isn't valid.
export function notebookRequest(body) {
  if (!body || typeof body !== "object" || !Array.isArray(body.contents) || !body.contents.length || body.contents.length > 40) return null;
  let total = 0;
  const messages = [];
  for (const turn of body.contents) {
    const parts = turn?.parts;
    if (!Array.isArray(parts) || !parts.length || parts.length > 20 || parts.some((p) => typeof p?.text !== "string")) return null;
    const content = parts.map((p) => p.text).join("");
    total += content.length;
    if (content.trim()) messages.push({ role: turn.role === "model" ? "assistant" : "user", content });
  }
  const system = systemOf(body);
  if (system === null || !messages.length) return null;
  if (total + system.length > NOTEBOOK_MAX_TEXT) return null;

  const cfg = body.generationConfig || {};
  const req = { messages, maxTokens: 2048 };
  if (system) req.system = system;
  if (Number.isInteger(cfg.maxOutputTokens) && cfg.maxOutputTokens >= 1 && cfg.maxOutputTokens <= 4096) req.maxTokens = cfg.maxOutputTokens;
  if (typeof cfg.temperature === "number" && cfg.temperature >= 0 && cfg.temperature <= 1.5) req.temperature = cfg.temperature;
  if (cfg.responseMimeType === "application/json") { req.model = "json"; req.json = true; }
  return req;
}

// Resume: one user turn of text and page images (PDF import). Pages after the 5th are left out.
export function resumeRequest(body) {
  if (!body || typeof body !== "object" || !Array.isArray(body.contents) || body.contents.length !== 1) return null;
  const parts = body.contents[0]?.parts;
  if (!Array.isArray(parts) || !parts.length || parts.length > RESUME_MAX_PARTS) return null;
  const texts = [], images = [];
  for (const p of parts) {
    if (typeof p?.text === "string") texts.push(p.text);
    else if (p?.inlineData && /^image\/(jpeg|png|webp)$/.test(p.inlineData.mimeType) && typeof p.inlineData.data === "string" && /^[A-Za-z0-9+/]+={0,2}$/.test(p.inlineData.data)) images.push(p.inlineData);
    else return null;
  }
  const system = systemOf(body);
  const text = texts.join("\n\n");
  if (system === null || (!text.trim() && !images.length) || text.length + system.length > RESUME_MAX_TEXT) return null;
  const json = body.generationConfig?.responseMimeType === "application/json";
  const req = {
    ...(images.length ? { model: "vision" } : json ? { model: "json" } : {}),
    messages: [{ role: "user", content: images.length ? withImages(text, images.slice(0, MAX_IMAGES)) : text }],
    maxTokens: 8192,
    temperature: 0.4,
  };
  if (json) req.json = true;
  if (system) req.system = system;
  return req;
}

const usageMetadata = (u) => (u ? { promptTokenCount: u.input, candidatesTokenCount: u.output, totalTokenCount: u.input + u.output } : undefined);
const candidate = (text, finishReason) => ({ content: { role: "model", parts: [{ text }] }, index: 0, ...(finishReason ? { finishReason } : {}) });

// { text, model, truncated, usage } -> a generateContent response.
export const toGemini = (out) => ({
  candidates: [candidate(out.text, out.truncated ? "MAX_TOKENS" : "STOP")],
  usageMetadata: usageMetadata(out.usage),
  modelVersion: out.model,
});

// The backend's events -> a streamGenerateContent (alt=sse) response.
export function geminiStream(events, headers) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const send = (o) => writer.write(enc.encode(`data: ${JSON.stringify(o)}\r\n\r\n`));
  const fail = (message, code = 502) => send({ error: { code, message, status: "UNAVAILABLE" } });
  (async () => {
    try {
      for await (const e of events) {
        if (e.t) await send({ candidates: [candidate(e.t)] });
        else if (e.done) await send({ candidates: [candidate("", e.truncated ? "MAX_TOKENS" : "STOP")], usageMetadata: usageMetadata(e.usage), modelVersion: e.model });
        else if (e.error) await fail(e.error, e.status);
      }
    } catch {
      await fail("The answer was cut off. Please try again.").catch(() => {});
    } finally {
      await writer.close().catch(() => {});
    }
  })();
  return new Response(readable, { status: 200, headers: { ...headers, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store" } });
}
