// The Job Finder's AI calls through the AI backend (workers/backend/src/ai) with a stand-in for Groq. Run: node workers/backend/tests/jobfinder-ai.test.mjs
import assert from "node:assert/strict";
import { askJson, nextStep, parseJsonReply } from "../src/jobfinder/ai.js";
import { callStepModel } from "../src/jobfinder/jobs.js";
import * as backend from "../src/ai/groq.ts";

const sent = [];
let reply = '{"fit": 82}';
const groq = async (url, init = {}) => {
  if (String(url).endsWith("/models")) return Response.json({ data: [...backend.MODELS.chat, ...backend.MODELS.vision].map((id) => ({ id })) });
  const body = JSON.parse(init.body);
  sent.push(body);
  return Response.json({ choices: [{ message: { content: reply }, finish_reason: "stop" }] });
};
const aiEnv = { GROQ_API_KEYS: "k1" };
const env = { AI_BACKEND: { chat: (r) => backend.chat(aiEnv, r, groq) } };

// JSON features: JSON mode on the JSON model list, the reply parsed.
assert.deepEqual(await askJson(env, fetch, "You rate resumes.", "resume text", { maxTokens: 900 }), { data: { fit: 82 } });
assert.deepEqual(sent[0].response_format, { type: "json_object" });
assert.equal(sent[0].model, backend.MODELS.json[0]);
assert.equal(sent[0].max_completion_tokens, 900);
assert.match(sent[0].messages[0].content, /^You rate resumes\./);
reply = "Sure! ```json\n{\"fit\": 70}\n```";
assert.deepEqual(await askJson(env, fetch, "s", "u"), { data: { fit: 70 } }, "stray text around the JSON");
reply = "no json here";
assert.equal((await askJson(env, fetch, "s", "u")).status, 502);

// Not connected: 503 without calling out.
assert.deepEqual(await askJson({}, fetch, "s", "u"), { error: "AI isn't connected yet.", status: 503 });
assert.deepEqual(await nextStep({}, { system: "s", prompt: "p" }), { error: "AI isn't connected yet.", status: 503 });

// Job-apply step: the page prompt, and the screenshot to a vision model.
reply = '{"action":"scroll","direction":"down"}';
sent.length = 0;
const step = { goal: "apply", url: "https://www.linkedin.com/jobs", title: "Jobs", elements: [{ id: 1, tag: "button", text: "Next" }], history: [], screenshot: "data:image/png;base64,AAAA" };
assert.deepEqual(await callStepModel(env, step), { text: reply });
assert.equal(sent[0].model, backend.MODELS.vision[0]);
const parts = sent[0].messages.at(-1).content;
assert.match(parts[0].text, /GOAL:\napply/);
assert.deepEqual(parts[1], { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } });
await callStepModel(env, { ...step, screenshot: undefined });
assert.equal(typeof sent[1].messages.at(-1).content, "string");
assert.equal(sent[1].model, backend.MODELS.json[0]);

assert.deepEqual(parseJsonReply('{"a":1}'), { data: { a: 1 } });
console.log("ai tests ok");
