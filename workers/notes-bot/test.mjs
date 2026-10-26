// node test.mjs — the whole conversation against fake Telegram + Firebase.
import assert from "node:assert/strict";
import worker, { onMessage, fileFromMessage, _resetSession } from "./src/index.js";

const kv = new Map();
const env = {
  TELEGRAM_BOT_TOKEN: "123:abc", WEBHOOK_SECRET: "hook-secret", NOTES_ADMIN_PASSWORD: "pw", ALLOWED_CHAT_IDS: "42, 7",
  FIREBASE_API_KEY: "key", FIREBASE_PROJECT: "codeinit-bf520", FIREBASE_BUCKET: "codeinit-bf520.firebasestorage.app",
  NOTES_ADMIN_EMAIL: "notesadmin@admin.codeinit.site", NOTES_URL: "https://codeinit.site/dashboard/notes/", NOTE_CATEGORY: "",
  STATE: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } },
};

let sent = [], calls = [], fail = {};
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
const fetcher = async (url, init = {}) => {
  url = String(url);
  calls.push({ url, init });
  if (url.includes("/sendMessage")) { sent.push(JSON.parse(init.body)); return json({ ok: true, result: {} }); }
  if (url.includes("/getFile")) return json({ ok: true, result: { file_path: "documents/file_1.pdf" } });
  if (url.startsWith("https://api.telegram.org/file/")) return new Response(new Uint8Array([37, 80, 68, 70, 1, 2, 3]));
  if (url.includes("accounts:signInWithPassword")) return fail.login ? json({ error: { message: "INVALID_LOGIN_CREDENTIALS" } }, 400) : json({ idToken: "id-token", expiresIn: "3600" });
  if (url.includes("firebasestorage.googleapis.com") && init.method === "POST") return fail.storage ? json({}, 403) : json({ name: "x", downloadTokens: "dl-token" });
  if (url.includes("firebasestorage.googleapis.com") && init.method === "DELETE") return new Response(null, { status: 204 });
  if (url.includes(":commit")) return fail.firestore ? json({}, 403) : json({ writeResults: [{}] });
  throw new Error("unexpected fetch " + url);
};

let passed = 0;
const t = async (name, fn) => { sent = []; calls = []; fail = {}; kv.clear(); _resetSession(); try { await fn(); passed++; console.log("PASS", name); } catch (e) { console.log("FAIL", name, "-", e.stack); process.exitCode = 1; } };
const chat = { id: 42 };
const send = (m) => onMessage(env, { chat, message_id: 9, ...m }, fetcher);
const lastText = () => sent.at(-1).text;
const pdf = { document: { file_id: "F1", file_name: "Week 1 Notes.pdf", mime_type: "application/pdf", file_size: 7 } };

await t("full flow: file -> title -> description -> done, note published", async () => {
  await send(pdf);
  assert.match(lastText(), /Got \*Week 1 Notes.pdf\*[\s\S]*title/);
  await send({ text: "Python Basics" });
  assert.match(lastText(), /description/);
  await send({ text: "Variables, loops and functions." });
  assert.match(sent.at(-2).text, /Uploading/);
  assert.match(lastText(), /Done!.*Python Basics.*uploaded successfully/s);
  const up = calls.find((c) => c.url.includes("firebasestorage") && c.init.method === "POST");
  assert.match(decodeURIComponent(up.url), /name=notes\/[A-Za-z0-9]{20}\/\d+-Week_1_Notes\.pdf$/);
  assert.equal(up.init.headers.Authorization, "Firebase id-token");
  assert.equal(up.init.headers["Content-Type"], "application/pdf");
  const commit = JSON.parse(calls.find((c) => c.url.includes(":commit")).init.body).writes[0];
  assert.match(commit.update.name, /^projects\/codeinit-bf520\/databases\/default\/documents\/notes\/[A-Za-z0-9]{20}$/);
  const f = commit.update.fields;
  assert.equal(f.title.stringValue, "Python Basics");
  assert.equal(f.body.stringValue, "Variables, loops and functions.");
  assert.equal(f.published.booleanValue, true);
  assert.equal(f.author.stringValue, "notesadmin@admin.codeinit.site");
  const file = f.files.arrayValue.values[0].mapValue.fields;
  assert.equal(file.name.stringValue, "Week 1 Notes.pdf");
  assert.match(file.url.stringValue, /\?alt=media&token=dl-token$/);
  assert.equal(file.size.integerValue, "7");
  assert.deepEqual(Object.keys(f).sort(), ["author", "body", "category", "files", "links", "pinned", "published", "title"]);
  assert.deepEqual(commit.updateTransforms.map((x) => x.fieldPath), ["createdAt", "updatedAt"]);
  assert.equal(kv.size, 0, "conversation cleared");
});

await t("photos and JPG/PNG documents are accepted; other files are not", async () => {
  assert.deepEqual(fileFromMessage({ message_id: 3, photo: [{ file_id: "s", file_size: 1 }, { file_id: "big", file_size: 9 }] }), { id: "big", name: "photo-3.jpg", type: "image/jpeg", size: 9 });
  assert.equal(fileFromMessage({ document: { file_id: "p", file_name: "a.PNG" } }).type, "image/png");
  assert.equal(fileFromMessage({ document: { file_id: "j", file_name: "scan", mime_type: "image/jpeg" } }).type, "image/jpeg");
  await send({ document: { file_id: "z", file_name: "notes.docx" } });
  assert.match(lastText(), /PDF.*PNG.*JPG/);
  assert.equal(kv.size, 0);
});

await t("/skip leaves the description empty", async () => {
  await send(pdf); await send({ text: "Title only" }); await send({ text: "/skip" });
  const f = JSON.parse(calls.find((c) => c.url.includes(":commit")).init.body).writes[0].update.fields;
  assert.equal(f.body.stringValue, "");
  assert.match(lastText(), /uploaded successfully/);
});

await t("/cancel stops the note; text without a file asks for one", async () => {
  await send(pdf); await send({ text: "/cancel" });
  assert.match(lastText(), /Cancelled/);
  await send({ text: "hello" });
  assert.match(lastText(), /Send me a \*PDF\*/);
  assert.ok(!calls.some((c) => c.url.includes("firebasestorage")));
});

await t("files over 20 MB are refused", async () => {
  await send({ document: { file_id: "F", file_name: "big.pdf", file_size: 21 * 1024 * 1024 } });
  assert.match(lastText(), /20 MB/);
  assert.equal(kv.size, 0);
});

await t("unknown chats are refused and told their chat id", async () => {
  await onMessage(env, { chat: { id: 999 }, message_id: 1, ...pdf }, fetcher);
  assert.match(lastText(), /only accepts[\s\S]*999/);
  assert.equal(kv.size, 0);
});

await t("a failed save removes the uploaded file and says so", async () => {
  fail.firestore = true;
  await send(pdf); await send({ text: "T" }); await send({ text: "D" });
  assert.match(lastText(), /Upload failed: Firestore refused/);
  assert.ok(calls.some((c) => c.url.includes("firebasestorage") && c.init.method === "DELETE"));
  fail = { login: true }; _resetSession(); sent = [];
  await send(pdf); await send({ text: "T" }); await send({ text: "D" });
  assert.match(lastText(), /could not sign in/);
});

await t("webhook: needs the secret header, answers at once and works in the background", async () => {
  const waits = [];
  const ctx = { waitUntil: (p) => waits.push(p) };
  const req = (secret) => new Request("https://bot.example/telegram", { method: "POST", headers: secret ? { "X-Telegram-Bot-Api-Secret-Token": secret } : {}, body: JSON.stringify({ update_id: 1, message: { chat, message_id: 1, text: "/start" } }) });
  assert.equal((await worker.fetch(req(), env, ctx)).status, 403);
  assert.equal((await worker.fetch(req("wrong"), env, ctx)).status, 403);
  assert.equal(waits.length, 0);
  const realFetch = globalThis.fetch; globalThis.fetch = fetcher;
  try {
    assert.equal((await worker.fetch(req("hook-secret"), env, ctx)).status, 200);
    await Promise.all(waits);
  } finally { globalThis.fetch = realFetch; }
  assert.match(lastText(), /Code Init Notes/);
});

console.log(`\n${passed} passed`);
