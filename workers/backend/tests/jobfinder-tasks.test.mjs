// Tests for /tasks/generate (tasks.js). Run: node workers/backend/tests/jobfinder-tasks.test.mjs
import assert from "node:assert/strict";
import { handle, _resetJwks } from "../src/jobfinder/index.js";
import { cleanTask } from "../src/jobfinder/tasks.js";

const SITE = "https://vins-code.havinstechnologies.workers.dev";
const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1", alg: "RS256", use: "sig" };
const b64u = (buf) => Buffer.from(buf).toString("base64url");
const now = Math.floor(Date.now() / 1000);
async function idToken(sub = "alice") {
  const h = b64u(JSON.stringify({ alg: "RS256", kid: "k1", typ: "JWT" }));
  const p = b64u(JSON.stringify({ iss: "https://securetoken.google.com/vins-code", aud: "vins-code", sub, iat: now, exp: now + 3600 }));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", kp.privateKey, new TextEncoder().encode(`${h}.${p}`));
  return `${h}.${p}.${b64u(sig)}`;
}

const GOOD = { title: "Sum the even numbers", brief: "Print `Total: 6`.", starter: "nums = [1, 2, 3, 4]\n# TODO: add the even numbers\n", solution: "nums = [1, 2, 3, 4]\nprint(f\"Total: {sum(n for n in nums if n % 2 == 0)}\")", hints: ["a", "b", "c", "d"] };
const fetcher = async (url) => {
  url = String(url);
  if (url.includes("googleapis.com/service_accounts")) return new Response(JSON.stringify({ keys: [jwk] }));
  throw new Error("unexpected " + url);
};
const kv = new Map();
const env = { TASKS_DAILY_LIMIT: "2", QUOTA: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } };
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

// The AI isn't connected: a clear 503, and no quota is spent
let r = await post({ topic: "Loops", subtopic: "for loops", kind: "write", level: "medium", avoid: ["Old task"] });
assert.equal(r.status, 503);
assert.equal(r.body.error, "AI isn't connected yet.");
assert.equal([...kv.keys()].length, 0);

// Daily limit, checked before the AI
env.TASKS_DAILY_LIMIT = "0";
assert.equal((await post({ topic: "Loops" })).status, 429);
env.TASKS_DAILY_LIMIT = "2";

// cleanTask: hints capped at 3; rule-breaking replies (input(), randomness, no output) are rejected
assert.equal(cleanTask(GOOD, "write").hints.length, 3);
assert.equal(cleanTask({ ...GOOD, solution: "n = int(input())\nprint(n)" }, "write"), null);
// cleanTask
assert.equal(cleanTask({ ...GOOD, solution: "import random\nprint(random.random())" }, "write"), null);
assert.equal(cleanTask({ ...GOOD, starter: GOOD.solution }, "fix"), null);
assert.equal(cleanTask({ ...GOOD, solution: "x = 1" }, "write"), null);
assert.equal(cleanTask({ ...GOOD, solution: "```python\nprint(1)\n```" }, "write").solution, "print(1)");
console.log("ok - tasks.test.mjs");
