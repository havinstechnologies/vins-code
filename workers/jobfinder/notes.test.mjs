// Tests for /notes/summary (notes.js). Run: node workers/jobfinder/notes.test.mjs
import assert from "node:assert/strict";
import { handle, _resetJwks } from "./src/index.js";
import { cleanSummary, noteText } from "./src/notes.js";

const SITE = "https://codeinit.site";
const SHA = "1d8344012338bf04a70d7af55efe7300a9dbce7a";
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

const NOTEBOOK = JSON.stringify({ cells: [
  { cell_type: "markdown", source: ["# Variables\n", "A variable is a name for a value."] },
  { cell_type: "code", source: ["x = 5\n", "print(x)"], outputs: [{ output_type: "stream", name: "stdout", text: ["5\n"] }] },
] });
const TELUGU = {
  overview: "ఈ నోట్ పైథాన్‌లో వేరియబుల్స్ గురించి నేర్పిస్తుంది. వేరియబుల్ అంటే ఒక విలువకు పెట్టిన పేరు.",
  points: ["`x = 5` అని రాస్తే x అనే వేరియబుల్‌లో 5 నిల్వ అవుతుంది.", "`print(x)` తో వేరియబుల్ విలువను చూపించవచ్చు."],
  terms: [{ term: "Variable", meaning: "ఒక విలువకు పెట్టిన పేరు" }],
};
const ENGLISH = { overview: "This note teaches variables in Python and how to print them.", points: ["A variable names a value, e.g. `x = 5`.", "Use `print(x)` to show it."], terms: [] };
let replies = [];
const proxyCalls = [];
const rawCalls = [];
const fetcher = async (url, init = {}) => {
  url = String(url);
  if (url.includes("googleapis.com/service_accounts")) return new Response(JSON.stringify({ keys: [jwk] }));
  if (url.startsWith("https://raw.githubusercontent.com/")) {
    rawCalls.push(url);
    return url.endsWith("/missing.ipynb") ? new Response("404", { status: 404 }) : new Response(NOTEBOOK);
  }
  if (url.startsWith("https://proxy.example/v1/chat/completions")) {
    proxyCalls.push(JSON.parse(init.body));
    const next = replies.length > 1 ? replies.shift() : replies[0];
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(next) } }] }));
  }
  throw new Error("unexpected " + url);
};
const kv = new Map();
const env = { WEB2API_URL: "https://proxy.example", WEB2API_KEY: "k", NOTES_DAILY_LIMIT: "2", QUOTA: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } };
const post = async (body, { auth = true, origin = SITE, sub } = {}) => {
  const headers = { "Content-Type": "application/json", Origin: origin };
  if (auth) headers.Authorization = `Bearer ${await idToken(sub)}`;
  const res = await handle(new Request("https://w.example/notes/summary", { method: "POST", headers, body: JSON.stringify(body) }), env, fetcher);
  return { status: res.status, body: await res.json() };
};
_resetJwks();
const note = { commit: SHA, path: "Day-1-identifier-variables.ipynb" };

// Notebook text keeps markdown, code and outputs
const text = noteText("a.ipynb", NOTEBOOK);
assert.ok(text.includes("# Variables") && text.includes("print(x)") && text.includes("Output:\n5"));

// Needs a signed-in user, an allowed origin, a real commit, a safe path and a known language
assert.equal((await post({ ...note, lang: "te" }, { auth: false })).status, 401);
assert.equal((await post({ ...note, lang: "te" }, { origin: "https://evil.example" })).status, 403);
assert.equal((await post({ ...note, lang: "fr" })).status, 400);
assert.equal((await post({ ...note, commit: "main", lang: "te" })).status, 400);
assert.equal((await post({ commit: SHA, path: "../secrets.ipynb", lang: "te" })).status, 400);
assert.equal((await post({ commit: SHA, path: "notes.txt", lang: "te" })).status, 400);
assert.equal(rawCalls.length, 0);

// A reply in the wrong language is rejected; the Telugu one wins and is cleaned
replies = [ENGLISH, TELUGU];
let r = await post({ ...note, lang: "te" });
assert.equal(r.status, 200, JSON.stringify(r.body));
assert.equal(r.body.summary.overview, TELUGU.overview);
assert.equal(r.body.cached, false);
assert.equal(r.body.left, 1);
assert.equal(rawCalls.at(-1), `https://raw.githubusercontent.com/CloudTechDevOps/FDE-Python-practice/${SHA}/Day-1-identifier-variables.ipynb`);
const sent = proxyCalls.at(-1).messages.at(-1).content;
assert.ok(sent.includes("Telugu") && sent.includes("print(x)"));

// The same note and language again comes from the cache: no GitHub or AI call, no quota used, any user
const calls = proxyCalls.length, raws = rawCalls.length;
r = await post({ ...note, lang: "te" }, { sub: "bob" });
assert.equal(r.status, 200);
assert.equal(r.body.cached, true);
assert.equal(proxyCalls.length, calls);
assert.equal(rawCalls.length, raws);

// A later commit where the note didn't change reuses the summary (one GitHub read, no AI call)
const NEW_SHA = "2".repeat(40);
r = await post({ commit: NEW_SHA, path: note.path, lang: "te" }, { sub: "bob" });
assert.equal(r.status, 200);
assert.equal(r.body.cached, true);
assert.equal(proxyCalls.length, calls);
assert.equal(rawCalls.length, raws + 1);

// Preload: saved summaries for several languages in one request, never calling the AI or using quota
r = await post({ ...note, langs: ["te", "hi", "ur", "xx"], cachedOnly: true }, { sub: "dave" });
assert.equal(r.status, 200);
assert.deepEqual(Object.keys(r.body.summaries), ["te"]);
assert.equal(proxyCalls.length, calls);
assert.equal((await post({ ...note, langs: ["xx"], cachedOnly: true })).status, 400);

// English works; a note that is gone is a 404
replies = [ENGLISH];
assert.equal((await post({ ...note, lang: "en" })).status, 200);
assert.equal((await post({ commit: SHA, path: "other.ipynb", lang: "hi" })).status, 429);   // alice used her 2
assert.equal((await post({ commit: SHA, path: "missing.ipynb", lang: "hi" })).status, 404);

// Quota is per user
replies = [ENGLISH];
assert.equal((await post({ commit: SHA, path: "missing.ipynb", lang: "en" }, { sub: "carol" })).status, 404);

// cleanSummary checks the script of each language
assert.equal(cleanSummary(TELUGU, "hi"), null);
assert.ok(cleanSummary(TELUGU, "te"));
assert.equal(cleanSummary({ overview: "x", points: [] }, "en"), null);
// ...and rejects a reply with another script's letters mixed in (a Devanagari letter in an Urdu word)
const URDU = { overview: "یہ نوٹ پائتھون میں متغیرات کے بارے میں سکھاتا ہے اور بتاتا ہے کہ نام کیسے رکھے جاتے ہیں۔", points: ["پائتھون ایک آسان زبان ہے۔", "`x = 5` لکھنے سے متغیر بنتا ہے۔"], terms: [] };
assert.ok(cleanSummary(URDU, "ur"));
assert.equal(cleanSummary({ ...URDU, overview: URDU.overview.replace("پائتھون", "پائथن") }, "ur"), null);
const ODIA = { overview: "ଏହି ନୋଟ୍ ପାଇଥନ୍ ରେ ଭେରିଏବଲ୍ ବିଷୟରେ ଶିଖାଏ। ଏହା ନାମକରଣ ନିୟମ ମଧ୍ୟ ବୁଝାଏ।", points: ["ପାଇଥନ୍ ଏକ ସହଜ ଭାଷା।", "`x = 5` ଲେଖିଲେ ଭେରିଏବଲ୍ ତିଆରି ହୁଏ।"], terms: [] };
assert.ok(cleanSummary(ODIA, "or"), "the danda (।) is shared punctuation, not a Hindi letter");
assert.ok(cleanSummary({ ...ENGLISH, points: [...ENGLISH.points, "`print()` shows the value."] }, "en"));

console.log("all notes ok");
