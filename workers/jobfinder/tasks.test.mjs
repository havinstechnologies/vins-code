// Tests for /tasks/generate (tasks.js). Run: node workers/jobfinder/tasks.test.mjs
import assert from "node:assert/strict";
import { handle, _resetJwks } from "./src/index.js";
import { cleanTask } from "./src/tasks.js";

const SITE = "https://codeinit.site";
const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1", alg: "RS256", use: "sig" };
const b64u = (buf) => Buffer.from(buf).toString("base64url");
const now = Math.floor(Date.now() / 1000);
async function idToken(sub = "alice") {
  const h = b64u(JSON.stringify({ alg: "RS256", kid: "k1", typ: "JWT" }));
  const p = b64u(JSON.stringify({ iss: "https://securetoken.google.com/codeinit-bf520", aud: "codeinit-bf520", sub, iat: now, exp: now + 3600 }));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", kp.privateKey, new TextEncoder().encode(`${h}.${p}`));
  return `${h}.${p}.${b64u(sig)}`;
}

const GOOD = { title: "Sum the even numbers", brief: "Print `Total: 6`.", starter: "nums = [1, 2, 3, 4]\n# TODO: add the even numbers\n", solution: "nums = [1, 2, 3, 4]\nprint(f\"Total: {sum(n for n in nums if n % 2 == 0)}\")", hints: ["a", "b", "c", "d"] };
let replies = [];
const proxyCalls = [];
const fetcher = async (url, init = {}) => {
  url = String(url);
  if (url.includes("googleapis.com/service_accounts")) return new Response(JSON.stringify({ keys: [jwk] }));
  if (url.startsWith("https://proxy.example/v1/chat/completions")) {
    proxyCalls.push(JSON.parse(init.body));
    const next = replies.length > 1 ? replies.shift() : replies[0];
    return new Response(JSON.stringify({ choices: [{ message: { content: "```json\n" + JSON.stringify(next) + "\n```" } }] }));
  }
  throw new Error("unexpected " + url);
};
const kv = new Map();
const env = { WEB2API_URL: "https://proxy.example", WEB2API_KEY: "k", TASKS_DAILY_LIMIT: "2", QUOTA: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } };
const post = async (body, { auth = true, origin = SITE } = {}) => {
  const headers = { "Content-Type": "application/json", Origin: origin };
  if (auth) headers.Authorization = `Bearer ${await idToken()}`;
  const res = await handle(new Request("https://w.example/tasks/generate", { method: "POST", headers, body: JSON.stringify(body) }), env, fetcher);
  return { status: res.status, body: await res.json() };
};
_resetJwks();

// Needs a signed-in user and an allowed origin
assert.equal((await post({ topic: "Loops" }, { auth: false })).status, 401);
assert.equal((await post({ topic: "Loops" }, { origin: "https://evil.example" })).status, 403);
assert.equal((await post({})).status, 400);

// A good task comes back cleaned, with hints capped at 3 and the request echoed
replies = [GOOD];
let r = await post({ topic: "Loops", subtopic: "for loops", kind: "write", level: "medium", avoid: ["Old task"] });
assert.equal(r.status, 200);
assert.equal(r.body.task.title, GOOD.title);
assert.equal(r.body.task.hints.length, 3);
assert.equal(r.body.task.kind, "write");
assert.equal(r.body.left, 1);
const sent = proxyCalls.at(-1).messages.at(-1).content;
assert.ok(sent.includes("for loops") && sent.includes("Old task") && sent.includes("Medium"));

// Two requests at once on the proxy, each with a different model
const models = proxyCalls.slice(-2).map((c) => c.model);
assert.equal(new Set(models).size, 2, `expected 2 different models, got ${models}`);

// A rule-breaking reply (input()) from one model is skipped; a good reply from another model wins
replies = [{ ...GOOD, solution: "n = int(input())\nprint(n)" }, GOOD];
r = await post({ topic: "Loops" });
assert.equal(r.status, 200);
assert.equal(r.body.task.solution, GOOD.solution);

// Daily limit
replies = [GOOD];
r = await post({ topic: "Loops" });
assert.equal(r.status, 429);

// With two proxy Workers bound, both get two requests at once: the two main models, in a different order
{
  const seen = [];
  const binding = (name) => ({ fetch: async (req) => { const b = await req.json(); seen.push(`${name}:${b.model}`); await new Promise((r) => setTimeout(r, 20)); return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(GOOD) } }] })); } });
  const env2 = { ...env, WEB2API_URL: undefined, WEB2API: binding("a"), WEB2API2: binding("b"), TASKS_DAILY_LIMIT: "5" };
  kv.clear();
  const res = await handle(new Request("https://w.example/tasks/generate", { method: "POST", headers: { "Content-Type": "application/json", Origin: SITE, Authorization: `Bearer ${await idToken()}` }, body: JSON.stringify({ topic: "Loops" }) }), env2, fetcher);
  assert.equal(res.status, 200);
  assert.equal(seen.length, 4);
  assert.deepEqual(seen.sort(), ["a:gemini-3.5-flash", "a:gemini-3.6-flash", "b:gemini-3.5-flash", "b:gemini-3.6-flash"]);
}

// A backend that keeps failing is retried with the next model, while the other backend is still asked
{
  const seen = [];
  let failsLeft = 5;
  const binding = (name, broken) => ({ fetch: async (req) => {
    const b = await req.json(); seen.push(`${name}:${b.model}`);
    if (broken || failsLeft-- > 0) return new Response(JSON.stringify({ error: { message: "upstream error: HTTP 405" } }), { status: 502 });
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(GOOD) } }] }));
  } });
  const env2 = { ...env, WEB2API_URL: undefined, WEB2API: binding("a", false), WEB2API2: binding("b", true), TASKS_DAILY_LIMIT: "5" };
  kv.clear();
  const res = await handle(new Request("https://w.example/tasks/generate", { method: "POST", headers: { "Content-Type": "application/json", Origin: SITE, Authorization: `Bearer ${await idToken()}` }, body: JSON.stringify({ topic: "Loops" }) }), env2, fetcher);
  assert.equal(res.status, 200);
  assert.ok(seen.length > 4 && seen.length <= 12, `retried: ${seen.length}`);
}

// Every request fails -> it stops after 12 tries with a clear error
{
  let calls = 0;
  const binding = { fetch: async () => { calls++; return new Response("{}", { status: 502 }); } };
  const env2 = { ...env, WEB2API_URL: undefined, WEB2API: binding, WEB2API2: binding, TASKS_DAILY_LIMIT: "5" };
  kv.clear();
  const res = await handle(new Request("https://w.example/tasks/generate", { method: "POST", headers: { "Content-Type": "application/json", Origin: SITE, Authorization: `Bearer ${await idToken()}` }, body: JSON.stringify({ topic: "Loops" }) }), env2, fetcher);
  assert.equal(res.status, 502);
  assert.match((await res.json()).error, /could not answer/);
  assert.equal(calls, 12);
  assert.equal([...kv.keys()].length, 0);
}

// Every proxy request fails (Gemini web blocking Cloudflare) -> Workers AI answers instead
{
  const binding = { fetch: async () => new Response(JSON.stringify({ error: { message: "upstream error: HTTP 405" } }), { status: 502 }) };
  let aiCalls = 0;
  const AI = { run: async (model, input) => { aiCalls++; assert.match(model, /^@cf\//); assert.equal(input.messages.length, 2); return { response: JSON.stringify(GOOD) }; } };
  const env2 = { ...env, WEB2API_URL: undefined, WEB2API: binding, WEB2API2: binding, AI, TASKS_DAILY_LIMIT: "5" };
  kv.clear();
  const res = await handle(new Request("https://w.example/tasks/generate", { method: "POST", headers: { "Content-Type": "application/json", Origin: SITE, Authorization: `Bearer ${await idToken()}` }, body: JSON.stringify({ topic: "Loops" }) }), env2, fetcher);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).task.solution, GOOD.solution);
  assert.equal(aiCalls, 1);
}

// All replies break the rules -> a clear error, and no quota is spent
replies = [{ ...GOOD, solution: "import random\nprint(random.random())" }];
kv.clear();
r = await post({ topic: "Loops" });
assert.equal(r.status, 502);
assert.match(r.body.error, /didn't follow the rules/);
assert.equal([...kv.keys()].length, 0);

// cleanTask
assert.equal(cleanTask({ ...GOOD, solution: "import random\nprint(random.random())" }, "write"), null);
assert.equal(cleanTask({ ...GOOD, starter: GOOD.solution }, "fix"), null);
assert.equal(cleanTask({ ...GOOD, solution: "x = 1" }, "write"), null);
assert.equal(cleanTask({ ...GOOD, solution: "```python\nprint(1)\n```" }, "write").solution, "print(1)");
console.log("ok - tasks.test.mjs");
