// Vins Code AI backend (Worker "vins-code-ai"): Vins Code's models on a pool of Groq keys (groq.ts), offered
// to the other Workers over RPC. Callers name a Vins Code model ("pro", "fast", "code"; "json" and "vision"
// for features); which Groq model answers stays in here.
//
//   env.AI_BACKEND.chat(req)    -> { text, model, truncated, usage } | { error, status }
//   env.AI_BACKEND.stream(req)  -> server-sent events: {"t":...} pieces, then {"done":true,...} or {"error":...}
//   env.AI_BACKEND.models()     -> { connected, keys, default, models: ["pro", "fast", "code"], vision }
//
// Callers bind it in their wrangler.json: "services": [{ "binding": "AI_BACKEND", "service": "vins-code-ai" }].
// It has no public URL (workers_dev off, no routes), and fetch() answers 404 in case one is ever added.
import { WorkerEntrypoint } from "cloudflare:workers";
import { chat, stream, models, type ChatRequest, type Env } from "./groq.ts";

export default class AIBackend extends WorkerEntrypoint<Env> {
  async fetch() {
    return new Response("Not found.", { status: 404 });
  }
  chat(req: ChatRequest) {
    return chat(this.env, req);
  }
  stream(req: ChatRequest) {
    return stream(this.env, req);
  }
  models() {
    return models(this.env);
  }
}
