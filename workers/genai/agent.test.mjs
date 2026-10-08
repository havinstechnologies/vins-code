// Tests for the Agentic AI routes (agent.js). Run: node workers/genai/agent.test.mjs
// Fake Hugging Face / Wikipedia servers and a scripted fake chat model (no real AI calls).
import assert from "node:assert/strict";
import { AIMessage } from "@langchain/core/messages";
import { handle, _resetJwks } from "./src/index.js";
import { calculate, validateRun } from "./src/agent.js";

const ORIGIN = "https://codeinit.site";
const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1", alg: "RS256", use: "sig" };
const b64u = (buf) => Buffer.from(buf).toString("base64url");
const now = Math.floor(Date.now() / 1000);
async function token(sub = "alice") {
  const header = b64u(JSON.stringify({ alg: "RS256", kid: "k1", typ: "JWT" }));
  const payload = b64u(JSON.stringify({ iss: "https://securetoken.google.com/codeinit-bf520", aud: "codeinit-bf520", sub, iat: now, exp: now + 3600 }));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", kp.privateKey, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64u(sig)}`;
}

const calls = [];
const J = (o, status = 200) => new Response(JSON.stringify(o), { status });
const fetcher = async (url, init = {}) => {
  url = String(url); calls.push({ url, init });
  if (url.includes("googleapis.com/service_accounts")) return J({ keys: [jwk] });
  if (url.startsWith("https://huggingface.co/api/datasets?")) {
    return J([
      { id: "stanfordnlp/imdb", downloads: 900, likes: 1273, tags: ["task_categories:text-classification", "language:en", "license:other"], description: "\n Dataset Card for \"imdb\"\n Dataset Summary Large Movie Review Dataset." },
      { id: "secret/private", private: true },
    ]);
  }
  if (url === "https://huggingface.co/api/datasets/stanfordnlp/imdb") return J({ id: "stanfordnlp/imdb", downloads: 900, likes: 1273, cardData: { license: "other" }, tags: ["task_categories:text-classification", "size_categories:10K<n<100K"], description: "Large Movie Review Dataset. Binary sentiment." });
  if (url.startsWith("https://huggingface.co/api/datasets/nope/missing")) return J({ error: "not found" }, 404);
  if (url.startsWith("https://huggingface.co/api/datasets/gated/thing")) return J({}, 403);
  if (url.startsWith("https://datasets-server.huggingface.co/splits?dataset=stanfordnlp%2Fimdb")) return J({ splits: [{ config: "plain_text", split: "train" }, { config: "plain_text", split: "test" }] });
  if (url.startsWith("https://datasets-server.huggingface.co/first-rows?dataset=stanfordnlp%2Fimdb")) return J({ features: [{ name: "text", type: { dtype: "string", _type: "Value" } }, { name: "label", type: { names: ["neg", "pos"], _type: "ClassLabel" } }], rows: [{ row: { text: "I rented I AM CURIOUS " + "x".repeat(500), label: 0 } }, { row: { text: "Great film", label: 1 } }] });
  if (url.startsWith("https://datasets-server.huggingface.co/")) return J({ error: "no" }, 404);
  if (url.startsWith("https://en.wikipedia.org/w/api.php")) return J({ query: { search: [{ title: "Ada Lovelace", snippet: "English mathematician" }] } });
  if (url.startsWith("https://en.wikipedia.org/api/rest_v1/page/summary/")) return J({ extract: "Ada Lovelace was an English mathematician.", content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Ada_Lovelace" } } });
  throw new Error("unexpected fetch " + url);
};

// Scripted fake LangChain chat model: each run follows `script` (list of AIMessages), recording what it was sent.
let script = [];
const seen = { bound: null, messages: [], provider: null };
const makeModel = (env, provider) => {
  seen.provider = provider;
  const m = {
    bindTools(tools) { seen.bound = tools.map((t) => t.name); return m; },
    async invoke(messages) {
      seen.messages.push(messages.map((x) => x._getType?.() || x.getType?.()));
      seen.last = messages;
      const next = script.shift();
      if (next instanceof Error) throw next;
      return next || new AIMessage("done");
    },
  };
  return m;
};

const kv = new Map();
const env = { GEMINI_API_KEY: "g-key", GROQ_API_KEY: "q-key", AGENT_DAILY_LIMIT: "3",
  QUOTA: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } } };
const req = (path, { method = "GET", body, tok, origin = ORIGIN } = {}) => new Request(`https://w.example${path}`, {
  method, body: body === undefined ? undefined : JSON.stringify(body),
  headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}), ...(tok ? { Authorization: `Bearer ${tok}` } : {}) },
});
const run = async (r) => { const res = await handle(r, env, fetcher, { makeModel }); let data = null; try { data = await res.json(); } catch {} return { status: res.status, data, res }; };

let passed = 0;
const t = async (name, fn) => { _resetJwks(); script = []; seen.messages = []; try { await fn(); passed++; console.log("PASS", name); } catch (e) { console.log("FAIL", name, "-", e.message); process.exitCode = 1; } };

// calculator
await t("calc: precedence, power, functions", async () => { assert.equal(calculate("2+3*4"), 14); assert.equal(calculate("(2+3)*4"), 20); assert.equal(calculate("2^3^2"), 512); assert.equal(calculate("sqrt(16)+abs(-2)"), 6); assert.equal(calculate("-3+5"), 2); assert.equal(calculate("1250*0.18+42"), 267); assert.equal(calculate("10%3"), 1); });
await t("calc: rejects code / junk", async () => { for (const x of ["alert(1)", "constructor", "2;3", "process.exit()", "1/0", "", "(1+2"]) assert.throws(() => calculate(x), x); });

// access
await t("agent: needs sign-in", async () => assert.equal((await run(req("/agent/info"))).status, 401));
await t("agent: other site denied", async () => assert.equal((await run(req("/agent/info", { tok: await token(), origin: "https://evil.example" }))).status, 403));
await t("info: models, tools, quota; no keys leaked", async () => {
  const r = await run(req("/agent/info", { tok: await token() }));
  assert.equal(r.status, 200); assert.deepEqual(r.data.providers.map((p) => p.id), ["gemini", "groq"]); assert.equal(r.data.default, "groq");
  assert.equal(r.data.tools.length, 5); assert.equal(r.data.left, 3); assert.ok(!/g-key|q-key/.test(JSON.stringify(r.data)));
});
await t("info: only Gemini when no Groq key", async () => {
  const k = env.GROQ_API_KEY; delete env.GROQ_API_KEY;
  const r = await run(req("/agent/info", { tok: await token() })); env.GROQ_API_KEY = k;
  assert.deepEqual(r.data.providers.map((p) => p.id), ["gemini"]); assert.equal(r.data.default, "gemini");
});

// Hugging Face
await t("hf search: public only, tidy summary", async () => {
  const r = await run(req("/agent/hf/search?q=imdb", { tok: await token() }));
  assert.equal(r.status, 200); assert.equal(r.data.results.length, 1); assert.equal(r.data.results[0].id, "stanfordnlp/imdb");
  assert.match(r.data.results[0].summary, /^Dataset Summary Large Movie Review Dataset/); assert.ok(r.data.results[0].tags.includes("language:en"));
  assert.ok(!r.data.results[0].tags.some((x) => x.startsWith("license:")));
});
await t("hf search: query clipped, limit capped", async () => {
  calls.length = 0; await run(req(`/agent/hf/search?q=${"a".repeat(300)}&limit=999`, { tok: await token() }));
  const u = new URL(calls.find((c) => c.url.includes("/api/datasets?")).url);
  assert.equal(u.searchParams.get("search").length, 100); assert.equal(u.searchParams.get("limit"), "20");
});
await t("hf preview: card, splits, columns, clipped rows", async () => {
  const r = await run(req("/agent/hf/preview?dataset=stanfordnlp/imdb", { tok: await token() }));
  assert.equal(r.status, 200); assert.equal(r.data.license, "other"); assert.equal(r.data.splits.length, 2); assert.deepEqual(r.data.preview, { config: "plain_text", split: "train" });
  assert.deepEqual(r.data.columns, [{ name: "text", type: "string" }, { name: "label", type: "label (neg, pos)" }]);
  assert.equal(r.data.rows.length, 2); assert.ok(r.data.rows[0].text.length <= 241);
});
await t("hf preview: bad id rejected before any request", async () => {
  calls.length = 0;
  for (const id of ["../../etc", "a b", "https://evil.example/x", "x/y/z"]) assert.equal((await run(req(`/agent/hf/preview?dataset=${encodeURIComponent(id)}`, { tok: await token() }))).status, 400, id);
  assert.ok(!calls.some((c) => c.url.includes("huggingface")));
});
await t("hf preview: missing -> 404, gated -> 403 with clear text", async () => {
  const a = await run(req("/agent/hf/preview?dataset=nope/missing", { tok: await token() })); assert.equal(a.status, 404); assert.match(a.data.error, /not found/);
  const b = await run(req("/agent/hf/preview?dataset=gated/thing", { tok: await token() })); assert.equal(b.status, 403); assert.match(b.data.error, /private or gated/);
});
await t("hf: optional HF_TOKEN sent only to Hugging Face", async () => {
  env.HF_TOKEN = "hf-secret"; calls.length = 0;
  const r = await run(req("/agent/hf/search?q=x", { tok: await token() })); delete env.HF_TOKEN;
  assert.equal(calls.find((c) => c.url.includes("huggingface.co/api")).init.headers.Authorization, "Bearer hf-secret");
  assert.ok(!JSON.stringify(r.data).includes("hf-secret"));
});

// agent loop
await t("run: tool call -> result -> answer, with trace", async () => {
  script = [
    new AIMessage({ content: "I'll calculate.", tool_calls: [{ id: "c1", name: "calculator", args: { expression: "1250*0.18+42" } }] }),
    new AIMessage("The total is **267**."),
  ];
  const r = await run(req("/agent/run", { method: "POST", body: { input: "18% of 1250 plus 42?" }, tok: await token("run1") }));
  assert.equal(r.status, 200); assert.equal(r.data.answer, "The total is **267**."); assert.equal(r.data.provider, "groq");
  assert.deepEqual(r.data.steps.map((s) => s.type), ["thought", "tool"]);
  assert.deepEqual(r.data.steps[1], { ...r.data.steps[1], name: "calculator", output: "267", ok: true });
  assert.deepEqual(seen.messages[1], ["system", "human", "ai", "tool"]);   // tool result went back to the model
  assert.equal(r.data.left, 2);
});
await t("run: parallel tool calls (Wikipedia + datetime)", async () => {
  script = [new AIMessage({ content: "", tool_calls: [{ id: "a", name: "wikipedia", args: { query: "Ada Lovelace" } }, { id: "b", name: "current_datetime", args: { timezone: "Asia/Kolkata" } }] }), new AIMessage("Answer")];
  const r = await run(req("/agent/run", { method: "POST", body: { input: "Who was Ada Lovelace and what's the time in India?" }, tok: await token("run2") }));
  assert.equal(r.status, 200); assert.equal(r.data.steps.length, 2); assert.match(r.data.steps[0].output, /English mathematician/); assert.match(r.data.steps[1].output, /Asia\/Kolkata/);
});
await t("run: HF tools work inside the agent", async () => {
  script = [new AIMessage({ content: "", tool_calls: [{ id: "a", name: "hf_search_datasets", args: { query: "movie reviews" } }] }), new AIMessage({ content: "", tool_calls: [{ id: "b", name: "hf_dataset_preview", args: { dataset: "stanfordnlp/imdb" } }] }), new AIMessage("Use stanfordnlp/imdb.")];
  const r = await run(req("/agent/run", { method: "POST", body: { input: "Find a sentiment dataset" }, tok: await token("run3") }));
  assert.equal(r.data.steps.length, 2); assert.match(r.data.steps[0].output, /stanfordnlp\/imdb/); assert.match(r.data.steps[1].output, /plain_text/);
});
await t("run: tool error is reported to the model, run continues", async () => {
  script = [new AIMessage({ content: "", tool_calls: [{ id: "a", name: "calculator", args: { expression: "alert(1)" } }] }), new AIMessage("Sorry, I couldn't calculate that.")];
  const r = await run(req("/agent/run", { method: "POST", body: { input: "x" }, tok: await token("run4") }));
  assert.equal(r.status, 200); assert.equal(r.data.steps[0].ok, false); assert.match(r.data.steps[0].output, /^Error:/);
});
await t("run: only chosen tools are bound and callable", async () => {
  script = [new AIMessage({ content: "", tool_calls: [{ id: "a", name: "wikipedia", args: { query: "x" } }] }), new AIMessage("ok")];
  const r = await run(req("/agent/run", { method: "POST", body: { input: "x", tools: ["calculator"] }, tok: await token("run5") }));
  assert.deepEqual(seen.bound, ["calculator"]); assert.equal(r.data.steps[0].ok, false); assert.match(r.data.steps[0].output, /not available/);
  assert.ok(!calls.some((c) => c.url.includes("wikipedia") && c.init === undefined));
});
await t("run: stops after max steps", async () => {
  script = Array.from({ length: 10 }, (_, i) => new AIMessage({ content: "", tool_calls: [{ id: `c${i}`, name: "calculator", args: { expression: "1+1" } }] }));
  const r = await run(req("/agent/run", { method: "POST", body: { input: "loop" }, tok: await token("run6") }));
  assert.equal(r.status, 200); assert.match(r.data.answer, /maximum number of steps/); assert.equal(r.data.rounds, 7);
});
await t("run: memory = earlier turns sent to the model", async () => {
  script = [new AIMessage("Your name is Veera.")];
  await run(req("/agent/run", { method: "POST", body: { input: "What's my name?", history: [{ role: "user", content: "I'm Veera" }, { role: "assistant", content: "Hi Veera" }] }, tok: await token("run7") }));
  assert.deepEqual(seen.messages[0], ["system", "human", "ai", "human"]);
});
await t("run: provider choice respected", async () => {
  script = [new AIMessage("hi")];
  const r = await run(req("/agent/run", { method: "POST", body: { input: "hi", provider: "gemini" }, tok: await token("run8") }));
  assert.equal(seen.provider, "gemini"); assert.equal(r.data.model, "Gemini 3.5 Flash");
});
await t("run: model rate limit -> 429, not counted", async () => {
  script = [new Error("429 Too Many Requests: quota exceeded")];
  const tok = await token("run9");
  const r = await run(req("/agent/run", { method: "POST", body: { input: "hi" }, tok }));
  assert.equal(r.status, 429); assert.equal((await run(req("/agent/info", { tok }))).data.left, 3);
});
await t("run: daily limit", async () => {
  const tok = await token("run10");
  for (let i = 0; i < 3; i++) { script = [new AIMessage("ok")]; assert.equal((await run(req("/agent/run", { method: "POST", body: { input: "hi" }, tok }))).status, 200); }
  const r = await run(req("/agent/run", { method: "POST", body: { input: "hi" }, tok })); assert.equal(r.status, 429); assert.match(r.data.error, /all 3 agent runs/);
});
await t("run: validation", async () => {
  assert.ok(validateRun({}, env)); assert.ok(validateRun({ input: "x".repeat(2001) }, env)); assert.ok(validateRun({ input: "x", provider: "openai" }, env));
  assert.ok(validateRun({ input: "x", tools: ["shell"] }, env)); assert.ok(validateRun({ input: "x", history: [{ role: "system", content: "x" }] }, env));
  assert.equal(validateRun({ input: "hi", tools: ["calculator"], provider: "gemini", history: [] }, env), null);
  const k = env.GROQ_API_KEY; delete env.GROQ_API_KEY; assert.match(validateRun({ input: "x", provider: "groq" }, env), /not set up/); env.GROQ_API_KEY = k;
});
await t("hf ask: previews the dataset with HF tools only", async () => {
  script = [new AIMessage({ content: "", tool_calls: [{ id: "a", name: "hf_dataset_preview", args: { dataset: "stanfordnlp/imdb" } }] }), new AIMessage("It has text and label columns.")];
  const r = await run(req("/agent/hf/ask", { method: "POST", body: { dataset: "stanfordnlp/imdb", question: "What columns?" }, tok: await token("ask1") }));
  assert.equal(r.status, 200); assert.equal(r.data.answer, "It has text and label columns."); assert.deepEqual(seen.bound, ["hf_dataset_preview", "hf_search_datasets", "calculator"]);
});
await t("hf ask: bad dataset id / empty question rejected", async () => {
  assert.equal((await run(req("/agent/hf/ask", { method: "POST", body: { dataset: "../x", question: "q" }, tok: await token() }))).status, 400);
  assert.equal((await run(req("/agent/hf/ask", { method: "POST", body: { dataset: "a/b", question: " " }, tok: await token() }))).status, 400);
});
await t("unknown agent route -> 404", async () => assert.equal((await run(req("/agent/shell", { method: "POST", body: {}, tok: await token() }))).status, 404));

console.log(`\n${passed} passed`);
