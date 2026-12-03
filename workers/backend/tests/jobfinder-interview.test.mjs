// Tests for /interview (interview.js). Run: node workers/backend/tests/jobfinder-interview.test.mjs
import assert from "node:assert/strict";
import { handle, _resetJwks } from "../src/jobfinder/index.js";
import { cleanSetup, cleanTurn, cleanReport } from "../src/jobfinder/interview.js";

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

const QUESTION = { feedback: null, question: { text: "Tell me what a Python list is and when you would use one.", topic: "Python lists" } };
const FEEDBACK = {
  feedback: { score: 7, verdict: "Good, clear answer.", strengths: ["Correct definition"], improve: ["Mention mutability"], ideal: "A list is an ordered, mutable collection, e.g. `[1, 2, 3]`." },
  question: { text: "How is a tuple different from a list?", topic: "Tuples" },
};
const REPORT = { verdict: "hire", summary: "You explained the basics well.", skills: [{ name: "Python basics", score: 7 }, { name: "Communication", score: 8 }], strengths: ["Clear"], focus: ["Depth"], next_steps: ["Practise", "Build", "Review"] };
const fetcher = async (url, init = {}) => {
  url = String(url);
  if (url.includes("googleapis.com/service_accounts")) return new Response(JSON.stringify({ keys: [jwk] }));
  throw new Error("unexpected " + url);
};
const kv = new Map();
const env = { INTERVIEW_DAILY_LIMIT: "4", QUOTA: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } };
const post = async (body, { auth = true, origin = SITE, sub } = {}) => {
  const headers = { "Content-Type": "application/json", Origin: origin };
  if (auth) headers.Authorization = `Bearer ${await idToken(sub)}`;
  const res = await handle(new Request("https://w.example/interview", { method: "POST", headers, body: JSON.stringify(body) }), env, fetcher);
  return { status: res.status, body: await res.json() };
};
_resetJwks();
const setup = { role: "Python Developer", level: "fresher", type: "technical", count: 3 };

// Validation helpers
assert.equal(cleanSetup({ ...setup, level: "senior" }), null);
assert.equal(cleanSetup({ ...setup, type: "trivia" }), null);
assert.equal(cleanSetup({ ...setup, role: "" }), null);
assert.equal(cleanSetup({ ...setup, count: 50 }).count, 30);
assert.equal(cleanSetup({ ...setup, count: 25 }).count, 25);
assert.equal(cleanSetup({ ...setup, count: 1 }).count, 3);
assert.equal(cleanTurn({ feedback: { score: 5, verdict: "ok" } }, { needFeedback: true, needQuestion: false }), null);   // no ideal answer
assert.equal(cleanTurn({ question: { text: "Hi?" } }, { needFeedback: false, needQuestion: true }), null);              // too short
assert.equal(cleanTurn({ feedback: { ...FEEDBACK.feedback, score: 42 } }, { needFeedback: true, needQuestion: false }).feedback.score, 10);
assert.equal(cleanReport({ ...REPORT, verdict: "Maybe" }), null);
assert.equal(cleanReport(REPORT).verdict, "Hire");

// Auth, origin and setup checks (no AI calls)
assert.equal((await post({ action: "turn", setup }, { auth: false })).status, 401);
assert.equal((await post({ action: "turn", setup }, { origin: "https://evil.example" })).status, 403);
assert.equal((await post({ action: "turn", setup: { ...setup, level: "x" } })).status, 400);
assert.equal((await post({ action: "nope", setup })).status, 400);

// The AI isn't connected: a turn or a report answers 503 and spends no quota
const notConnected = (r) => { assert.equal(r.status, 503, JSON.stringify(r.body)); assert.equal(r.body.error, "AI isn't connected yet."); };
notConnected(await post({ action: "turn", setup, history: [] }));
notConnected(await post({ action: "turn", setup, history: [], current: { q: QUESTION.question.text, a: "An ordered collection." } }));
notConnected(await post({ action: "report", setup, history: [{ q: "q1", a: "a1", score: 7 }, { q: "q2", a: "a2", score: 9 }] }));
assert.equal([...kv.keys()].filter((k) => k.startsWith("iq:")).length, 0);
assert.equal((await post({ action: "turn", setup, history: [{ q: "q1", a: "a1" }, { q: "q2", a: "a2" }, { q: "q3", a: "a3" }] })).status, 400);   // already finished
assert.equal((await post({ action: "history" })).body.items.length, 0);

// Daily limit, checked before the AI; history is free
env.INTERVIEW_DAILY_LIMIT = "0";
assert.equal((await post({ action: "turn", setup, history: [] })).status, 429);
assert.equal((await post({ action: "history" })).status, 200);

console.log("interview tests ok");
