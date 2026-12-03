// Tests for the backend AI (the Groq key pool). Run: node workers/backend/tests/ai.test.mjs
// A stand-in for Groq's API decides each answer from the key and model it was sent.
import assert from "node:assert/strict";
import { chat, stream, models, keysOf, _reset, MODELS } from "../src/ai/groq.ts";

const K2 = MODELS.pro[1];   // the Groq model "pro" falls back to first
let LIVE = [...new Set(Object.values(MODELS).flat()), "whisper-large-v3"];
let calls = [];
let rules = () => null;   // (key, body) -> Response | null to override the default answer
const groq = async (url, init = {}) => {
  url = String(url);
  const key = String(init.headers?.Authorization || "").replace("Bearer ", "");
  if (url.endsWith("/models")) {
    if (key === "bad") return new Response("{}", { status: 401 });
    return Response.json({ data: LIVE.map((m) => (typeof m === "string" ? { id: m, active: true } : { active: true, ...m })) });
  }
  const body = JSON.parse(init.body);
  calls.push({ key, model: body.model, body });
  const custom = rules(key, body);
  if (custom) return custom;
  if (key === "bad") return new Response('{"error":{"message":"Invalid API Key"}}', { status: 401 });
  const text = body.response_format ? '{"ok":true}' : `answer from ${body.model}`;
  if (body.stream) {
    const lines = [...text.match(/.{1,4}/g).map((t) => ({ choices: [{ delta: { content: t } }] })),
      { choices: [{ delta: {}, finish_reason: "stop" }], x_groq: { usage: { prompt_tokens: 5, completion_tokens: 3 } } }];
    return new Response(lines.map((l) => `data: ${JSON.stringify(l)}\n\n`).join("") + "data: [DONE]\n\n", { headers: { "Content-Type": "text/event-stream" } });
  }
  return Response.json({ model: body.model, choices: [{ message: { content: text }, finish_reason: "stop" }], usage: { prompt_tokens: 5, completion_tokens: 3 } });
};
const ask = (req, env) => chat(env, { messages: [{ role: "user", content: "hi" }], ...req }, groq);
const fresh = () => { _reset(); calls = []; rules = () => null; };
const readAll = async (s) => (await new Response(s).text()).split("\n\n").filter(Boolean).map((l) => JSON.parse(l.slice(6)));

// Keys: commas, spaces and new lines all separate them; duplicates count once.
assert.deepEqual(keysOf({ GROQ_API_KEYS: " k1,k2\nk3  k1 ;k4 " }), ["k1", "k2", "k3", "k4"]);

// No keys: not connected.
fresh();
assert.deepEqual(await ask({}, {}), { error: "AI isn't connected yet.", status: 503 });
assert.equal((await models({}, groq)).connected, false);

// One answer from Vins Code's default model (pro: its best Groq model first); the system prompt goes first;
// gpt-oss hides its reasoning; the answer names the Vins Code model, never the Groq one.
fresh();
const env = { GROQ_API_KEYS: "k1,k2,k3" };
let out = await ask({ system: "be brief", temperature: 0.2, maxTokens: 256 }, env);
assert.equal(out.text, "answer from openai/gpt-oss-120b");
assert.equal(out.model, "pro");
assert.deepEqual(out.usage, { input: 5, output: 3 });
assert.equal(calls[0].body.messages[0].content, "be brief");
assert.equal(calls[0].body.max_completion_tokens, 256);
assert.equal(calls[0].body.include_reasoning, false);

// Round robin: each request starts at the next key.
fresh();
for (let i = 0; i < 4; i++) await ask({}, env);
assert.deepEqual(calls.map((c) => c.key), ["k1", "k2", "k3", "k1"]);

// A rate-limited key rests on that model and the request moves to the next key at once.
fresh();
rules = (key) => (key === "k1" ? new Response("{}", { status: 429, headers: { "retry-after": "30" } }) : null);
out = await ask({}, env);
assert.equal(out.text, "answer from openai/gpt-oss-120b");
assert.deepEqual(calls.map((c) => c.key), ["k1", "k2"]);
calls = [];
for (let i = 0; i < 3; i++) await ask({}, env);
assert.ok(!calls.some((c) => c.key === "k1"), "k1 rests until retry-after");
// ...but only on that model: a request for another model may still use k1.
calls = [];
rules = () => null;
await ask({ model: "fast" }, env);
await ask({ model: "fast" }, env);
await ask({ model: "fast" }, env);
assert.ok(calls.some((c) => c.key === "k1"));

// Every key limited on the first Groq model: the next one behind "pro" answers.
fresh();
rules = (key, body) => (body.model === "openai/gpt-oss-120b" ? new Response("{}", { status: 429 }) : null);
out = await ask({}, env);
assert.equal(out.text, `answer from ${K2}`);
assert.equal(out.model, "pro");
assert.deepEqual(calls.map((c) => c.model), ["openai/gpt-oss-120b", "openai/gpt-oss-120b", "openai/gpt-oss-120b", K2]);

// Everything limited: "busy" with 429, and the attempt count is capped.
fresh();
rules = () => new Response("{}", { status: 429 });
assert.deepEqual(await ask({}, env), { error: "The AI is busy right now. Try again in a minute.", status: 429 });
assert.ok(calls.length <= 12);
calls = [];
assert.equal((await ask({}, env)).status, 429, "all resting: busy without calling Groq");
assert.equal(calls.length, 0);

// A rejected key rests for every model; the others carry on. Only its last 4 characters are ever logged.
fresh();
const warn = console.warn; const logged = []; console.warn = (...a) => logged.push(a.join(" "));
out = await ask({}, { GROQ_API_KEYS: "bad,k2" });
console.warn = warn;
assert.equal(out.text, "answer from openai/gpt-oss-120b");
assert.ok(logged.every((l) => !l.includes("bad") || l.endsWith(" bad")));   // "bad" is 3 characters: its tail is itself
calls = [];
await ask({}, { GROQ_API_KEYS: "bad,k2" });
assert.deepEqual(calls.map((c) => c.key), ["k2"]);
fresh();
assert.equal((await ask({}, { GROQ_API_KEYS: "bad" })).status, 503);

// Server trouble: one more key, then the next model.
fresh();
rules = (key, body) => (body.model === "openai/gpt-oss-120b" ? new Response("oops", { status: 500 }) : null);
out = await ask({}, env);
assert.equal(out.text, `answer from ${K2}`);
assert.equal(calls.length, 3);

// A Groq model that was retired drops out.
fresh();
rules = (key, body) => (body.model === "openai/gpt-oss-120b" ? new Response('{"error":{"message":"The model `openai/gpt-oss-120b` does not exist"}}', { status: 404 }) : null);
out = await ask({}, env);
assert.equal(out.text, `answer from ${K2}`);
calls = [];
await ask({}, env);
assert.equal(calls[0].model, K2, "retired model is no longer tried");
// Vins Code models pick their own Groq models; any other name (old Gemini names, raw Groq ids) gets "pro".
fresh();
out = await ask({ model: "code" }, env);
assert.deepEqual([out.model, out.text], ["code", `answer from ${MODELS.code[0]}`]);
out = await ask({ model: "fast" }, env);
assert.deepEqual([out.model, out.text], ["fast", "answer from openai/gpt-oss-20b"]);
for (const model of ["gemini-3.5-flash", "openai/gpt-oss-20b", "toString", "__proto__"]) {
  out = await ask({ model }, env);
  assert.equal(out.model, "pro", model);
}

// Bad requests are not retried on other keys.
fresh();
rules = () => new Response('{"error":{"message":"messages: bad"}}', { status: 400 });
assert.deepEqual(await ask({}, env), { error: "The AI couldn't read that request.", status: 400 });
assert.equal(calls.length, 1);

// JSON mode: asks for a JSON object; if Groq can't validate the JSON, the same key retries as plain text.
fresh();
out = await ask({ model: "json", json: true }, env);
assert.equal(out.text, '{"ok":true}');
assert.deepEqual(calls[0].body.response_format, { type: "json_object" });
assert.match(calls[0].body.messages[0].content, /JSON object/);
fresh();
rules = (key, body) => (body.response_format ? new Response('{"error":{"code":"json_validate_failed"}}', { status: 400 }) : null);
out = await ask({ model: "json", json: true }, { GROQ_API_KEYS: "k1" });
assert.equal(out.text, "answer from openai/gpt-oss-120b");
assert.deepEqual(calls.map((c) => [c.key, Boolean(c.body.response_format)]), [["k1", true], ["k1", false]]);

// Images go to a vision model, whatever model was asked for; more than 5 images is refused.
fresh();
const image = { type: "image_url", image_url: { url: "data:image/jpeg;base64,AAAA" } };
out = await chat(env, { model: "fast", messages: [{ role: "user", content: [{ type: "text", text: "what is this" }, image] }] }, groq);
assert.deepEqual([out.model, out.text], ["vision", `answer from ${MODELS.vision[0]}`]);
assert.equal((await chat(env, { messages: [{ role: "user", content: Array(6).fill(image) }] }, groq)).status, 400);
assert.equal((await chat(env, { messages: [{ role: "user", content: [{ type: "image_url", image_url: { url: "https://x/y.png" } }] }] }, groq)).status, 400, "only inline images");

// Empty answers move on to the next model; leftover <think> blocks are removed.
fresh();
rules = (key, body) => body.model === "openai/gpt-oss-120b" ? Response.json({ choices: [{ message: { content: "" }, finish_reason: "length" }] })
  : body.model === K2 ? Response.json({ choices: [{ message: { content: "<think>hmm</think>\nHello" }, finish_reason: "length" }] }) : null;
out = await ask({}, env);
assert.equal(out.text, "Hello");
assert.equal(out.truncated, true);

// models(): the Vins Code models that have a working Groq model; no Groq ids.
fresh();
let list = await models(env, groq);
assert.deepEqual(list, { connected: true, keys: 3, default: "pro", models: ["pro", "fast", "code"], vision: true });
fresh();
LIVE = ["openai/gpt-oss-20b"];
assert.deepEqual(await models(env, groq), { connected: true, keys: 3, default: "pro", models: ["pro", "fast", "code"], vision: false });
fresh();
LIVE = ["whisper-large-v3"];
assert.deepEqual(await models(env, groq), { connected: true, keys: 3, default: null, models: [], vision: false });
assert.equal((await ask({}, env)).status, 503);
// A Groq model outside the list that takes images is used for images.
fresh();
LIVE = ["openai/gpt-oss-20b", { id: "acme/seeing-model", input_modalities: ["text", "image"] }];
assert.equal((await models(env, groq)).vision, true);
await chat(env, { messages: [{ role: "user", content: [{ type: "text", text: "look" }, { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } }] }] }, groq);
assert.equal(calls.at(-1).model, "acme/seeing-model");
LIVE = [...new Set(Object.values(MODELS).flat())];

// Streaming: pieces, then done with the model and usage.
fresh();
let events = await readAll(await stream(env, { messages: [{ role: "user", content: "hi" }] }, groq));
assert.equal(events.filter((e) => e.t).map((e) => e.t).join(""), "answer from openai/gpt-oss-120b");
assert.deepEqual(events.at(-1), { done: true, model: "pro", truncated: false, usage: { input: 5, output: 3 } });
assert.equal(calls[0].body.stream, true);
// ...with the same failover before the first piece.
fresh();
rules = (key, body) => (body.model === "openai/gpt-oss-120b" ? new Response("{}", { status: 429 }) : null);
events = await readAll(await stream(env, { messages: [{ role: "user", content: "hi" }] }, groq));
assert.equal(events.filter((e) => e.t).map((e) => e.t).join(""), `answer from ${K2}`);
// ...and a single error event when nothing can answer.
fresh();
events = await readAll(await stream({}, { messages: [{ role: "user", content: "hi" }] }, groq));
assert.deepEqual(events, [{ error: "AI isn't connected yet.", status: 503 }]);

console.log("vins-code-backend ai: all tests passed");
