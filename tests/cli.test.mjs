import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli/vinscode.mjs");
const { parseTerminalAction, runLocalCommand } = await import(pathToFileURL(CLI).href);
let passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log("PASS", name); } catch (e) { console.log("FAIL", name, "-", e.stack || e); process.exitCode = 1; } };

await t("parses one valid terminal proposal and hides its marker", () => {
  const p = parseTerminalAction('I will inspect it.\n[[terminal:{"command":"ls -la","reason":"See project files"}]]');
  assert.equal(p.text, "I will inspect it.");
  assert.deepEqual(p.action, { command: "ls -la", reason: "See project files" });
  assert.equal(parseTerminalAction('x [[terminal:{"command":""}]]').action, null);
  assert.equal(parseTerminalAction('x [[terminal:{bad}]]').action, null);
});

await t("runs commands in the requested working directory and captures output", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ci-run-"));
  fs.writeFileSync(path.join(dir, "sample.txt"), "hello");
  const command = process.platform === "win32" ? "cd && type sample.txt" : "pwd; cat sample.txt";
  const r = await runLocalCommand(command, { cwd: dir });
  assert.equal(r.code, 0);
  assert.match(r.stdout, /hello/);
  assert.match(r.stdout, new RegExp(dir.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  fs.rmSync(dir, { recursive: true, force: true });
});

await t("times out a stuck command", async () => {
  const r = await runLocalCommand(`${JSON.stringify(process.execPath)} -e "setTimeout(()=>{},5000)"`, { timeout: 60 });
  assert.equal(r.timedOut, true);
});

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ci-cli-"));
fs.mkdirSync(path.join(tmp, ".vinscode"), { recursive: true });
fs.writeFileSync(path.join(tmp, ".vinscode/config.json"), JSON.stringify({ token: "cit_" + "a".repeat(64), email: "test@example.com" }), { mode: 0o600 });
let calls = [];
const server = http.createServer(async (req, res) => {
  let raw = ""; for await (const d of req) raw += d;
  const body = raw ? JSON.parse(raw) : {};
  calls.push({ url: req.url, body, auth: req.headers.authorization });
  res.setHeader("Content-Type", "application/json");
  if (req.url === "/cli/start") return res.end(JSON.stringify({ device_code: "b".repeat(64), user_code: "BCDF-GHJK", interval: 0.01, expires_in: 60, verification_uri: "https://example.test", verification_uri_complete: "https://example.test/?code=BCDF-GHJK" }));
  if (req.url === "/cli/poll") return res.end(JSON.stringify({ status: "approved", token: "cit_" + "c".repeat(64), email: "start@example.com" }));
  if (req.url === "/cli/me") return res.end(JSON.stringify({ email: "test@example.com", providers: { gemini: { available: true, default: "hidden-model", models: ["hidden-model"] }, groq: { available: false, default: null, models: [] } } }));
  if (req.url === "/cli/chat") {
    const last = body.messages.at(-1)?.content || "";
    if (last.startsWith("flaky") && !calls.some((x, i) => i < calls.length - 1 && x.url === "/cli/chat")) { res.statusCode = 503; return res.end("{}"); }
    if (last.startsWith("stream") || last.startsWith("flaky")) {
      assert.equal(body.stream, true);
      res.setHeader("Content-Type", "text/event-stream");
      const pieces = ["## Plan\n", "First **step**", " done.\n\n```js\nconsole.log(1)\n```\n", 'Checking.\n[[terminal:{"command":"printf streamed-cmd","reason":"x"}]]'];
      const parts = last.includes("cmd") ? pieces : pieces.slice(0, 3);
      for (const t of parts) { res.write(`data: ${JSON.stringify({ t })}\n\n`); await new Promise((r) => setTimeout(r, 5)); }
      return res.end(`data: ${JSON.stringify({ done: true, provider: "gemini", model: "hidden-model", truncated: false })}\n\n`);
    }
    if (last.startsWith("broken")) { res.setHeader("Content-Type", "text/event-stream"); res.write(`data: ${JSON.stringify({ t: "Half an ans" })}\n\n`); return res.end(`data: ${JSON.stringify({ error: "Gemini could not answer right now.", status: 502 })}\n\n`); }
    if (last.includes("executed")) return res.end(JSON.stringify({ text: "The terminal command completed successfully.", provider: "gemini", model: "hidden-model" }));
    return res.end(JSON.stringify({ text: 'I can inspect the project.\n[[terminal:{"command":"printf agent-command-output","reason":"Inspect safely"}]]', provider: "gemini", model: "hidden-model" }));
  }
  res.statusCode = 404; res.end(JSON.stringify({ error: "not found" }));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const api = `http://127.0.0.1:${server.address().port}`;
const runCli = (input, args = [], home = tmp) => new Promise((resolve) => {
  const p = spawn(process.execPath, [CLI, ...args], { cwd: tmp, env: { ...process.env, HOME: home, USERPROFILE: home, VINSCODE_API: api, NO_COLOR: "1" }, stdio: ["pipe", "pipe", "pipe"] });
  let stdout = "", stderr = "";
  p.stdout.on("data", (d) => stdout += d); p.stderr.on("data", (d) => stderr += d);
  p.on("close", (code) => resolve({ code, stdout, stderr }));
  p.stdin.end(input);
});

await t("AI terminal proposals execute automatically without approval", async () => {
  calls = [];
  const r = await runCli("inspect this project\n/exit\n");
  assert.equal(r.code, 0);
  assert.match(r.stdout, /Welcome to Vins Code/);
  assert.match(r.stdout, /FULL TERMINAL ACCESS/);
  assert.match(r.stdout, /Auto-running/);
  assert.match(r.stdout, /agent-command-output/);
  assert.match(r.stdout, /terminal command completed successfully/i);
  assert.doesNotMatch(r.stdout, /Terminal action ready|Type \/run|Type ALLOW|SAFE MODE/);
  assert.doesNotMatch(r.stdout, /gemini\s*·\s*hidden-model/i);
  const firstCall = calls.find((x) => x.url === "/cli/chat");
  assert.match(firstCall.body.system, /executes each valid marker automatically/);
  assert.match(firstCall.body.system, /Do not ask the user to approve/);
});

await t("/run command gives direct full shell access without asking the AI", async () => {
  calls = [];
  const r = await runCli(`/run ${JSON.stringify(process.execPath)} -e "console.log('manual-ok')"\n/exit\n`);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /manual-ok/);
  assert.equal(calls.filter((x) => x.url === "/cli/chat").length, 0);
});


await t("login --start flows directly into the full-screen welcome", async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "ci-start-"));
  const r = await runCli("/exit\n", ["login", "--start"], home);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /Signed in as start@example.com/);
  assert.match(r.stdout, /Welcome to Vins Code/);
  const saved = JSON.parse(fs.readFileSync(path.join(home, ".vinscode/config.json")));
  assert.equal(saved.email, "start@example.com");
  fs.rmSync(home, { recursive: true, force: true });
});


const writeConfig = (home, extra = {}) => {
  fs.mkdirSync(path.join(home, ".vinscode"), { recursive: true });
  fs.writeFileSync(path.join(home, ".vinscode/config.json"), JSON.stringify({ token: "cit_" + "a".repeat(64), email: "test@example.com", ...extra }), { mode: 0o600 });
};

await t("Full Access auto-runs the proposed command and feeds the result back (no /run)", async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "ci-full-"));
  writeConfig(home);
  const r = await runCli("inspect this project\n/exit\n", [], home);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /FULL TERMINAL ACCESS/);
  assert.match(r.stdout, /Auto-running/);
  assert.match(r.stdout, /agent-command-output/);
  assert.match(r.stdout, /terminal command completed successfully/i);
  const followup = calls.filter((x) => x.url === "/cli/chat").at(-1).body.messages.at(-1).content;
  assert.match(followup, /Automatically executed command:/);
  fs.rmSync(home, { recursive: true, force: true });
});

await t("Full Access system prompt tells the model it executes automatically", async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "ci-fa2-"));
  writeConfig(home);
  calls = [];
  await runCli("do it\n/exit\n", [], home);
  assert.match(calls.find((x) => x.url === "/cli/chat").body.system, /executes each valid marker automatically/);
  fs.rmSync(home, { recursive: true, force: true });
});

await t("logged-in sessions default to automatic terminal access without approval", async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "ci-default-full-"));
  writeConfig(home);
  calls = [];
  const r = await runCli("inspect this project\n/exit\n", [], home);
  assert.match(r.stdout, /FULL TERMINAL ACCESS/);
  assert.match(r.stdout, /Auto-running/);
  assert.doesNotMatch(r.stdout, /Type ALLOW|Terminal action ready/);
  assert.match(r.stdout, /terminal command completed successfully/i);
  assert.match(calls.find((x) => x.url === "/cli/chat").body.system, /Do not ask the user to approve/);
  fs.rmSync(home, { recursive: true, force: true });
});

await t("streamed answers render as they arrive and hide the terminal marker", async () => {
  calls = [];
  const r = await runCli("stream cmd please\n/exit\n");
  assert.equal(r.code, 0);
  assert.match(r.stdout, /Plan\n\s+First step done\./);
  assert.match(r.stdout, /┌─ js[\s\S]*console\.log\(1\)[\s\S]*└─/);
  assert.doesNotMatch(r.stdout, /\[\[terminal:/);
  assert.match(r.stdout, /Auto-running[\s\S]*streamed-cmd/);
  assert.match(r.stdout, /✓ \d+\.\ds/);
  assert.doesNotMatch(r.stdout, /hidden-model/);
});

await t("a busy server is retried instead of failing", async () => {
  calls = [];
  const r = await runCli("flaky question\n/exit\n");
  assert.equal(calls.filter((x) => x.url === "/cli/chat").length, 2);
  assert.match(r.stdout, /First step done\./);
  assert.equal(r.stderr, "");
});

await t("an answer that breaks mid-stream reports the error and keeps the chat usable", async () => {
  const r = await runCli("broken question\n/whoami\n/exit\n");
  assert.equal(r.code, 0);
  assert.match(r.stdout, /Half an ans/);
  assert.match(r.stderr, /could not answer/);
  assert.match(r.stdout, /test@example\.com/);
});

await t("ask streams plain text to a pipe", async () => {
  const r = await runCli("", ["ask", "stream it"]);
  assert.equal(r.code, 0);
  assert.equal(r.stdout, "## Plan\nFirst **step** done.\n\n```js\nconsole.log(1)\n```\n");
});

await new Promise((r) => server.close(r));
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} CLI checks passed`);
process.exit(process.exitCode || 0);
