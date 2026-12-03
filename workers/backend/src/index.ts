// Vins Code backend (Cloudflare Worker "vins-code-backend"): the one Worker behind the site, the CLI and the
// Job Applier extension.
//
//   ai/         Vins Code's models on a pool of Groq keys (GROQ_API_KEYS secret), used in-process by the two below
//   genai/      /chat, /voice/vision, /models, /notebook/*, /resume/*, /cli/*
//   jobfinder/  /jobs/*, /tasks/generate, /notes/summary, /interview
//
// genai and jobfinder reach the AI through env.AI_BACKEND ({ chat, stream, models }), filled in here with the
// ai/ functions. Both keep their daily limits in the QUOTA KV namespace; their key prefixes don't overlap.
import { chat, stream, models, type ChatRequest, type Env as AIEnv } from "./ai/groq.ts";
import genai from "./genai/index.js";
import jobfinder from "./jobfinder/index.js";

const JOBFINDER_ROUTES = /^\/(?:jobs\/|tasks\/generate$|notes\/summary$|interview$)/;

export default {
  fetch(request: Request, env: AIEnv & Record<string, unknown>) {
    const path = new URL(request.url).pathname;
    if (path === "/" && request.method === "GET") {
      return Response.json({ ok: true, service: "vins-code-backend" }, { headers: { "Cache-Control": "no-store" } });
    }
    const AI_BACKEND = {
      chat: (req: ChatRequest) => chat(env, req),
      stream: (req: ChatRequest) => stream(env, req),
      models: () => models(env),
    };
    return (JOBFINDER_ROUTES.test(path) ? jobfinder : genai).fetch(request, { ...env, AI_BACKEND });
  },
};
