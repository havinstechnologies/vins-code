// Code Init — Agentic AI backend (part of the codeinit-genai Worker).
//
//   GET  /agent/info                       -> agent models available + today's remaining runs
//   GET  /agent/hf/search?q=&limit=        -> Hugging Face dataset search (official Hub API)
//   GET  /agent/hf/preview?dataset=        -> dataset card summary, splits, columns, first rows
//   POST /agent/hf/ask  { dataset, question, provider? }   -> AI answer about one dataset
//   POST /agent/run     { input, history?, tools?, provider? } -> LangChain tool-calling agent with a step trace
//
// Same rules as the rest of the Worker (checked in index.js before we get here): signed-in Code Init
// users only, Code Init site origins only. Model keys (GEMINI_API_KEY, GROQ_API_KEY) and the optional
// HF_TOKEN are Worker secrets and never reach the browser. AGENT_DAILY_LIMIT runs per account per day.
import { tool } from "@langchain/core/tools";
import { AIMessage, HumanMessage, SystemMessage, ToolMessage } from "@langchain/core/messages";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ChatGroq } from "@langchain/groq";
import { z } from "zod";

export const AGENT_MODELS = {
  gemini: { model: "gemini-3.5-flash", label: "Gemini 3.5 Flash" },
  groq: { model: "openai/gpt-oss-20b", label: "GPT-OSS 20B (Groq)" },
};
const MAX_STEPS = 6;              // tool rounds per run
const MAX_INPUT = 2000;           // characters in the user's message
const MAX_HISTORY = 10;           // earlier turns kept as memory
const MAX_TOOL_OUTPUT = 3000;     // characters of each tool result given to the model
const HF_API = "https://huggingface.co/api";
const HF_ROWS = "https://datasets-server.huggingface.co";
const DATASET_RE = /^[A-Za-z0-9][\w.-]{0,95}(\/[A-Za-z0-9][\w.-]{0,95})?$/;

const today = () => new Date().toISOString().slice(0, 10);
const clip = (s, n) => { s = String(s ?? ""); return s.length > n ? `${s.slice(0, n)}…` : s; };

export async function agentQuota(env, uid) {
  const limit = Number(env.AGENT_DAILY_LIMIT || 30);
  const key = `aq:${today()}:${uid}`;
  const used = Number((await env.QUOTA.get(key)) || 0);
  return { key, used, limit, left: Math.max(0, limit - used) };
}
const spendAgent = (env, q) => env.QUOTA.put(q.key, String(q.used + 1), { expirationTtl: 60 * 60 * 48 });

// ---------- safe calculator (no eval) ----------
const FUNCS = { sqrt: Math.sqrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, log: Math.log10, ln: Math.log, sin: Math.sin, cos: Math.cos, tan: Math.tan };
export function calculate(expr) {
  const src = String(expr).replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/");
  if (!src || src.length > 200 || !/^[0-9+\-*/^%().,a-z]+$/i.test(src)) throw new Error("Only numbers, + - * / ^ % ( ) and sqrt, abs, round, floor, ceil, log, ln, sin, cos, tan are allowed.");
  let i = 0;
  const peek = () => src[i];
  const expect = (c) => { if (src[i] !== c) throw new Error(`Expected "${c}"`); i++; };
  const number = () => {
    const m = /^(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?/i.exec(src.slice(i));
    if (!m) throw new Error("Expected a number");
    i += m[0].length; return Number(m[0]);
  };
  const primary = () => {
    if (peek() === "(") { i++; const v = add(); expect(")"); return v; }
    const name = /^[a-z]+/i.exec(src.slice(i))?.[0];
    if (name) {
      i += name.length;
      if (name === "pi") return Math.PI;
      if (name === "e") return Math.E;
      const f = FUNCS[name.toLowerCase()];
      if (!f) throw new Error(`Unknown function "${name}"`);
      expect("("); const v = add(); expect(")"); return f(v);
    }
    return number();
  };
  const unary = () => { if (peek() === "-") { i++; return -unary(); } if (peek() === "+") { i++; return unary(); } return power(); };
  const power = () => { const b = primary(); if (peek() === "^") { i++; return b ** unary(); } return b; };
  const mul = () => {
    let v = unary();
    while (["*", "/", "%"].includes(peek())) { const op = src[i++]; const r = unary(); v = op === "*" ? v * r : op === "/" ? v / r : v % r; }
    return v;
  };
  const add = () => {
    let v = mul();
    while (peek() === "+" || peek() === "-") { const op = src[i++]; const r = mul(); v = op === "+" ? v + r : v - r; }
    return v;
  };
  const v = add();
  if (i !== src.length) throw new Error(`Unexpected "${src[i]}"`);
  if (!Number.isFinite(v)) throw new Error("The result is not a finite number.");
  return Number(v.toPrecision(12));
}

// ---------- Hugging Face (official Hub + dataset viewer APIs) ----------
const hfHeaders = (env) => (env.HF_TOKEN ? { Authorization: `Bearer ${env.HF_TOKEN}` } : {});
class HFError extends Error { constructor(message, status = 502) { super(message); this.status = status; } }

async function hfJson(url, env, fetcher) {
  let res;
  try { res = await fetcher(url, { headers: { Accept: "application/json", ...hfHeaders(env) } }); }
  catch { throw new HFError("Hugging Face could not be reached. Try again in a moment."); }
  if (res.status === 404) throw new HFError("That dataset was not found on Hugging Face.", 404);
  if (res.status === 401 || res.status === 403) throw new HFError("That dataset is private or gated, so it can't be previewed here.", 403);
  if (res.status === 429) throw new HFError("Hugging Face is rate limiting requests. Try again in a minute.", 429);
  if (!res.ok) throw new HFError("Hugging Face could not answer right now.");
  return res.json();
}

const cardSummary = (text) => clip(String(text || "")
  .replace(/^---[\s\S]*?---/, "").replace(/<[^>]+>/g, " ").replace(/[#*`>|]/g, " ")
  .replace(/Dataset Card for\s*"?[^"\n]*"?/i, "").replace(/\s+/g, " ").trim(), 600);

export async function hfSearch(env, fetcher, q, limit = 12) {
  q = String(q || "").trim().slice(0, 100);
  const n = Math.min(Math.max(Number(limit) || 12, 1), 20);
  const url = `${HF_API}/datasets?${new URLSearchParams({ ...(q ? { search: q } : {}), limit: String(n), sort: "downloads", direction: "-1", full: "false" })}`;
  const data = await hfJson(url, env, fetcher);
  return (Array.isArray(data) ? data : []).filter((d) => !d.private && !d.disabled).map((d) => ({
    id: d.id, downloads: d.downloads ?? 0, likes: d.likes ?? 0, gated: Boolean(d.gated),
    tags: (d.tags || []).filter((t) => /^(task_categories|language|size_categories|modality):/.test(t)).slice(0, 6),
    summary: cardSummary(d.description).slice(0, 220),
  }));
}

export async function hfPreview(env, fetcher, dataset) {
  dataset = String(dataset || "").trim();
  if (!DATASET_RE.test(dataset)) throw new HFError("Use a dataset id like \"stanfordnlp/imdb\".", 400);
  const enc = encodeURIComponent(dataset);
  const [info, splits] = await Promise.all([
    hfJson(`${HF_API}/datasets/${dataset.split("/").map(encodeURIComponent).join("/")}`, env, fetcher),
    hfJson(`${HF_ROWS}/splits?dataset=${enc}`, env, fetcher).catch((e) => ({ error: e.message, splits: [] })),
  ]);
  const list = (splits.splits || []).slice(0, 12).map((s) => ({ config: s.config, split: s.split }));
  let rows = [], columns = [], rowsNote = "";
  const first = list.find((s) => s.split === "train") || list[0];
  if (first) {
    try {
      const fr = await hfJson(`${HF_ROWS}/first-rows?dataset=${enc}&config=${encodeURIComponent(first.config)}&split=${encodeURIComponent(first.split)}`, env, fetcher);
      columns = (fr.features || []).slice(0, 20).map((f) => ({ name: f.name, type: f.type?._type === "ClassLabel" ? `label (${(f.type.names || []).slice(0, 8).join(", ")})` : f.type?.dtype || f.type?._type || "value" }));
      rows = (fr.rows || []).slice(0, 8).map((r) => Object.fromEntries(Object.entries(r.row || {}).slice(0, 20).map(([k, v]) => [k, clip(typeof v === "string" ? v : JSON.stringify(v), 240)])));
    } catch (e) { rowsNote = e.message; }
  } else rowsNote = splits.error || "The dataset viewer has no preview for this dataset.";
  return {
    id: info.id || dataset, downloads: info.downloads ?? 0, likes: info.likes ?? 0, gated: Boolean(info.gated),
    license: (info.cardData?.license && String(info.cardData.license)) || (info.tags || []).find((t) => t.startsWith("license:"))?.slice(8) || null,
    tags: (info.tags || []).filter((t) => /^(task_categories|language|size_categories|modality):/.test(t)).slice(0, 10),
    summary: cardSummary(info.description || info.cardData?.pretty_name), splits: list, preview: first || null, columns, rows, rowsNote,
    url: `https://huggingface.co/datasets/${dataset}`,
  };
}

// ---------- tools the agent can use ----------
async function wikipedia(fetcher, query) {
  const headers = { "User-Agent": "CodeInitAgent/1.0 (https://codeinit.site)" };
  const s = await (await fetcher(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", list: "search", srsearch: query, srlimit: "3", format: "json" })}`, { headers })).json();
  const hits = s?.query?.search || [];
  if (!hits.length) return "No Wikipedia article found.";
  const page = await (await fetcher(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hits[0].title.replace(/ /g, "_"))}`, { headers })).json().catch(() => ({}));
  return JSON.stringify({ title: hits[0].title, summary: clip(page.extract || hits[0].snippet?.replace(/<[^>]+>/g, ""), 1500), other_results: hits.slice(1).map((h) => h.title), url: page.content_urls?.desktop?.page });
}

export const TOOL_INFO = [
  { id: "calculator", label: "🧮 Calculator", about: "Exact maths" },
  { id: "current_datetime", label: "🕒 Date & time", about: "Today's date and time in any timezone" },
  { id: "wikipedia", label: "📚 Wikipedia", about: "Look up facts" },
  { id: "hf_search_datasets", label: "🤗 HF dataset search", about: "Find datasets on Hugging Face" },
  { id: "hf_dataset_preview", label: "🤗 HF dataset preview", about: "Columns and sample rows of a dataset" },
];

export function buildTools(env, fetcher) {
  return {
    calculator: tool(async ({ expression }) => String(calculate(expression)), {
      name: "calculator", description: "Evaluate a maths expression exactly, e.g. \"(1250*0.18)+42\" or \"sqrt(2)^3\". Use it for any arithmetic.",
      schema: z.object({ expression: z.string().describe("The maths expression") }),
    }),
    current_datetime: tool(async ({ timezone }) => {
      const tz = timezone || "UTC";
      try { return new Date().toLocaleString("en-GB", { timeZone: tz, dateStyle: "full", timeStyle: "long" }) + ` (${tz})`; }
      catch { return `Unknown timezone "${tz}". Use an IANA name like "Asia/Kolkata".`; }
    }, {
      name: "current_datetime", description: "Get the current date and time. Optional IANA timezone, e.g. \"Asia/Kolkata\".",
      schema: z.object({ timezone: z.string().optional().describe("IANA timezone name") }),
    }),
    wikipedia: tool(async ({ query }) => wikipedia(fetcher, query), {
      name: "wikipedia", description: "Search English Wikipedia and return the best article's summary. Use for facts about people, places, history, science.",
      schema: z.object({ query: z.string().describe("What to look up") }),
    }),
    hf_search_datasets: tool(async ({ query }) => JSON.stringify((await hfSearch(env, fetcher, query, 6)).map(({ id, downloads, likes, tags, summary }) => ({ id, downloads, likes, tags, summary: summary.slice(0, 140) }))), {
      name: "hf_search_datasets", description: "Search Hugging Face Hub datasets by keyword (most downloaded first). Returns dataset ids you can preview.",
      schema: z.object({ query: z.string().describe("Keywords, e.g. \"sentiment movie reviews\"") }),
    }),
    hf_dataset_preview: tool(async ({ dataset }) => {
      const p = await hfPreview(env, fetcher, dataset);
      return JSON.stringify({ id: p.id, license: p.license, tags: p.tags, summary: p.summary, splits: p.splits, columns: p.columns, sample_rows: p.rows.slice(0, 3), note: p.rowsNote || undefined });
    }, {
      name: "hf_dataset_preview", description: "Show a Hugging Face dataset's description, splits, columns and a few sample rows. Needs the full id, e.g. \"stanfordnlp/imdb\".",
      schema: z.object({ dataset: z.string().describe("Dataset id, e.g. \"stanfordnlp/imdb\"") }),
    }),
  };
}

// ---------- models (LangChain chat models, keys from Worker secrets) ----------
export function availableProviders(env) {
  return Object.keys(AGENT_MODELS).filter((p) => (p === "gemini" ? env.GEMINI_API_KEY : env.GROQ_API_KEY));
}
function defaultMakeModel(env, provider) {
  if (provider === "groq") return new ChatGroq({ apiKey: env.GROQ_API_KEY, model: AGENT_MODELS.groq.model, temperature: 0.2, maxTokens: 2048, maxRetries: 1 });
  return new ChatGoogleGenerativeAI({ apiKey: env.GEMINI_API_KEY, model: AGENT_MODELS.gemini.model, temperature: 0.2, maxOutputTokens: 2048, maxRetries: 1 });
}
const textOf = (content) => (typeof content === "string" ? content : Array.isArray(content) ? content.filter((p) => p?.type === "text" || typeof p === "string").map((p) => p.text ?? p).join("") : "").trim();

const SYSTEM = `You are Code Init's learning agent. You solve the user's request step by step and use tools when they help:
- calculator for any arithmetic (never do maths in your head),
- current_datetime for today's date or time,
- wikipedia for facts,
- hf_search_datasets and hf_dataset_preview for Hugging Face datasets.
Call a tool only when it is needed, then answer clearly and briefly in Markdown. If a tool fails, say so and continue with what you know.`;

// The ReAct-style loop: model -> tool calls -> tool results -> model ... -> final answer.
export async function runAgent(env, { input, history = [], tools: enabled, provider }, { fetcher = fetch, makeModel = defaultMakeModel } = {}) {
  const all = buildTools(env, fetcher);
  const chosen = (Array.isArray(enabled) && enabled.length ? enabled : Object.keys(all)).filter((n) => all[n]);
  const tools = chosen.map((n) => all[n]);
  const model = tools.length ? makeModel(env, provider).bindTools(tools) : makeModel(env, provider);
  const messages = [new SystemMessage(SYSTEM),
    ...history.slice(-MAX_HISTORY).map((m) => (m.role === "assistant" ? new AIMessage(m.content) : new HumanMessage(m.content))),
    new HumanMessage(input)];
  const steps = [];
  const t0 = Date.now();
  for (let round = 0; round <= MAX_STEPS; round++) {
    const ai = await model.invoke(messages);
    messages.push(ai);
    const calls = ai.tool_calls || [];
    const thought = textOf(ai.content);
    if (!calls.length || round === MAX_STEPS) {
      const answer = thought || (round === MAX_STEPS ? "I stopped after the maximum number of steps. Try a simpler request." : "");
      if (!answer) throw Object.assign(new Error("The agent returned an empty answer."), { status: 502 });
      return { answer, steps, rounds: round + 1, ms: Date.now() - t0, tools: chosen };
    }
    if (thought) steps.push({ type: "thought", text: clip(thought, 600) });
    const results = await Promise.all(calls.map(async (c) => {
      const started = Date.now();
      let output, ok = true;
      const fn = all[c.name];
      if (!fn || !chosen.includes(c.name)) { output = `Tool "${c.name}" is not available.`; ok = false; }
      else {
        try { output = String(await fn.invoke(c.args ?? {})); }
        catch (e) { output = `Error: ${clip(e?.message || e, 300)}`; ok = false; }
      }
      return { c, output: clip(output, MAX_TOOL_OUTPUT), ok, ms: Date.now() - started };
    }));
    for (const r of results) {
      steps.push({ type: "tool", name: r.c.name, input: r.c.args ?? {}, output: clip(r.output, 1200), ok: r.ok, ms: r.ms });
      messages.push(new ToolMessage({ content: r.output, tool_call_id: r.c.id || `${r.c.name}-${round}`, name: r.c.name }));
    }
  }
  throw new Error("unreachable");
}

// ---------- validation ----------
export function validateRun(body, env) {
  if (!body || typeof body !== "object") return "Invalid request.";
  if (typeof body.input !== "string" || !body.input.trim()) return "Type what you want the agent to do.";
  if (body.input.length > MAX_INPUT) return `Keep the request under ${MAX_INPUT} characters.`;
  if (body.provider !== undefined && !AGENT_MODELS[body.provider]) return "Unknown model.";
  if (body.provider && !availableProviders(env).includes(body.provider)) return `${AGENT_MODELS[body.provider].label} is not set up yet.`;
  if (body.tools !== undefined && (!Array.isArray(body.tools) || body.tools.length > 10 || body.tools.some((t) => !TOOL_INFO.some((x) => x.id === t)))) return "Unknown tool.";
  if (body.history !== undefined) {
    if (!Array.isArray(body.history) || body.history.length > 40) return "Too much history. Start a new chat.";
    for (const m of body.history) if (!m || !["user", "assistant"].includes(m.role) || typeof m.content !== "string" || m.content.length > 8000) return "Invalid history.";
  }
  return null;
}

const friendlyModelError = (e) => {
  const msg = String(e?.message || "");
  if (/429|quota|rate.?limit|resource.?exhausted/i.test(msg)) return { error: "The AI is busy right now (rate limit). Try again in a minute or switch model.", status: 429 };
  if (/503|overloaded|high demand|unavailable/i.test(msg)) return { error: "The AI is very busy right now. Try again in a moment.", status: 503 };
  return { error: "The agent could not finish. Try again or rephrase.", status: 502 };
};

// ---------- routes ----------
export async function handleAgent(request, env, url, user, reply, fetcher = fetch, opts = {}) {
  const path = url.pathname;
  try {
    if (path === "/agent/info" && request.method === "GET") {
      const q = await agentQuota(env, user.uid);
      const providers = availableProviders(env);
      return reply({ providers: providers.map((p) => ({ id: p, label: AGENT_MODELS[p].label })), default: providers.includes("groq") ? "groq" : providers[0] || null, tools: TOOL_INFO, dailyLimit: q.limit, left: q.left, hfToken: Boolean(env.HF_TOKEN) });
    }
    if (path === "/agent/hf/search" && request.method === "GET") return reply({ results: await hfSearch(env, fetcher, url.searchParams.get("q"), url.searchParams.get("limit")) });
    if (path === "/agent/hf/preview" && request.method === "GET") return reply(await hfPreview(env, fetcher, url.searchParams.get("dataset")));

    if (request.method !== "POST" || (path !== "/agent/run" && path !== "/agent/hf/ask")) return reply({ error: "Not found." }, 404);
    if (Number(request.headers.get("Content-Length") || 0) > 120000) return reply({ error: "Request too large." }, 413);
    let body;
    try { body = await request.json(); } catch { return reply({ error: "Invalid JSON." }, 400); }
    if (!availableProviders(env).length) return reply({ error: "The agent is not set up yet." }, 503);

    let runBody;
    if (path === "/agent/hf/ask") {
      if (typeof body?.question !== "string" || !body.question.trim() || body.question.length > 1000) return reply({ error: "Ask a question about the dataset (up to 1000 characters)." }, 400);
      if (typeof body?.dataset !== "string" || !DATASET_RE.test(body.dataset)) return reply({ error: "Use a dataset id like \"stanfordnlp/imdb\"." }, 400);
      runBody = { provider: body.provider, tools: ["hf_dataset_preview", "hf_search_datasets", "calculator"],
        input: `About the Hugging Face dataset "${body.dataset}": ${body.question}\n(Preview the dataset with hf_dataset_preview before answering.)` };
    } else runBody = body;

    const problem = validateRun(runBody, env);
    if (problem) return reply({ error: problem }, 400);
    const provider = runBody.provider || (availableProviders(env).includes("groq") ? "groq" : availableProviders(env)[0]);
    const q = await agentQuota(env, user.uid);
    if (q.left <= 0) return reply({ error: `You have used all ${q.limit} agent runs for today. Try again tomorrow.`, left: 0 }, 429);
    let out;
    try { out = await runAgent(env, { ...runBody, provider }, { fetcher, makeModel: opts.makeModel }); }
    catch (e) { console.error("agent", e?.message); const f = friendlyModelError(e); return reply({ error: f.error }, f.status); }
    await spendAgent(env, q);
    return reply({ provider, model: AGENT_MODELS[provider].label, ...out, left: q.left - 1 });
  } catch (e) {
    if (e instanceof HFError) return reply({ error: e.message }, e.status);
    throw e;
  }
}
