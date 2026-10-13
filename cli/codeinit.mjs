#!/usr/bin/env node
// Code Init CLI — chat with Code Init's AI from your terminal.
//   codeinit login            sign in through your browser (no password in the terminal)
//   codeinit                  start a chat
//   codeinit ask "question"   one answer, then exit (also reads piped input)
//   codeinit models | whoami | logout | update | help
// Needs Node.js 18 or newer. No dependencies. https://codeinit.site/dashboard/cli/
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const VERSION = "1.0.0";
const API = (process.env.CODEINIT_API || "https://codeinit-genai.cloudgcp08.workers.dev").replace(/\/+$/, "");
const SITE = (process.env.CODEINIT_SITE || "https://codeinit.site").replace(/\/+$/, "");
const HOME = path.join(os.homedir(), ".codeinit");
const CONFIG = path.join(HOME, "config.json");
const MAX_TURNS = 40, MAX_TOTAL = 55000, MAX_MSG = 7800;

// ---------- terminal styling ----------
const tty = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code) => (s) => (tty ? `\x1b[${code}m${s}\x1b[0m` : String(s));
const c = { bold: paint("1"), dim: paint("2"), italic: paint("3"), orange: paint("38;5;208"), amber: paint("38;5;214"), cyan: paint("36"), green: paint("32"), red: paint("31"), gray: paint("90"), mag: paint("35") };
const out = (s = "") => process.stdout.write(`${s}\n`);
const err = (s) => process.stderr.write(`${c.red("✖")} ${s}\n`);
const width = () => Math.min(process.stdout.columns || 100, 110);

function banner() {
  out(c.orange(c.bold("  ▄▀▀ ▄▀▄ █▀▄ ██▀   █ █▄ █ █ ▀█▀")));
  out(c.amber(c.bold("  ▀▄▄ ▀▄▀ █▄▀ █▄▄   █ █ ▀█ █  █ ")) + c.gray(`  v${VERSION}`));
}

// Light Markdown for answers: headings, bold, inline code, bullets, fenced code blocks.
function render(md) {
  const lines = String(md).replace(/\r/g, "").split("\n");
  const rendered = [];
  let inCode = false, lang = "";
  for (const line of lines) {
    const fence = line.match(/^\s*```(\w*)/);
    if (fence) {
      inCode = !inCode; lang = fence[1];
      rendered.push(inCode ? c.gray(`  ┌─ ${lang || "code"} `) : c.gray("  └─"));
      continue;
    }
    if (inCode) { rendered.push(c.gray("  │ ") + c.cyan(line)); continue; }
    let l = line
      .replace(/`([^`]+)`/g, (_, x) => c.cyan(x))
      .replace(/\*\*([^*]+)\*\*/g, (_, x) => c.bold(x))
      .replace(/(^|\s)\*([^*\s][^*]*)\*(?=\s|$)/g, (_, a, x) => a + c.italic(x));
    if (/^#{1,6}\s/.test(l)) l = c.bold(c.amber(l.replace(/^#{1,6}\s*/, "")));
    else if (/^\s*[-*]\s+/.test(l)) l = l.replace(/^(\s*)[-*]\s+/, (_, sp) => `${sp}${c.orange("•")} `);
    else if (/^\s*\d+\.\s+/.test(l)) l = l.replace(/^(\s*)(\d+)\.\s+/, (_, sp, n) => `${sp}${c.orange(n + ".")} `);
    rendered.push(l);
  }
  return rendered.map((l) => `  ${l}`).join("\n");
}

function spinner(label) {
  if (!tty) return { stop() {} };
  const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  let i = 0;
  const t0 = Date.now();
  const timer = setInterval(() => {
    process.stdout.write(`\r  ${c.orange(frames[i++ % frames.length])} ${c.gray(`${label} ${((Date.now() - t0) / 1000).toFixed(1)}s`)}   `);
  }, 80);
  return { stop() { clearInterval(timer); process.stdout.write("\r\x1b[2K"); } };
}

// ---------- config ----------
const loadConfig = () => { try { return JSON.parse(fs.readFileSync(CONFIG, "utf8")); } catch { return {}; } };
function saveConfig(cfg) {
  fs.mkdirSync(HOME, { recursive: true, mode: 0o700 });
  fs.writeFileSync(CONFIG, JSON.stringify(cfg, null, 2), { mode: 0o600 });
  try { fs.chmodSync(CONFIG, 0o600); } catch { /* windows */ }
}

// ---------- API ----------
async function api(pathname, { method = "GET", body, token } = {}) {
  let res;
  try {
    res = await fetch(`${API}${pathname}`, {
      method,
      headers: { "Content-Type": "application/json", "User-Agent": `codeinit-cli/${VERSION}`, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach Code Init. Check your internet connection.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status}).`), { status: res.status, data });
  return data;
}

function openBrowser(url) {
  const cmd = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
  try { const p = spawn(cmd[0], cmd[1], { stdio: "ignore", detached: true }); p.on("error", () => {}); p.unref(); return true; } catch { return false; }
}

async function login() {
  const start = await api("/cli/start", { method: "POST" });
  out();
  out(`  ${c.bold("Sign in to Code Init")}`);
  out(`  1. Open ${c.cyan(start.verification_uri_complete)}`);
  out(`  2. Check the code matches:  ${c.bold(c.amber(start.user_code))}`);
  out(`  3. Click ${c.bold("Approve")}`);
  out();
  if (!process.env.CODEINIT_NO_BROWSER && openBrowser(start.verification_uri_complete)) out(c.gray("  (Opened your browser.)"));
  const spin = spinner("Waiting for approval…");
  const deadline = Date.now() + start.expires_in * 1000;
  try {
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, (start.interval || 3) * 1000));
      const poll = await api("/cli/poll", { method: "POST", body: { device_code: start.device_code } }).catch((e) => ({ status: e.status === 429 ? "pending" : "error", error: e.message }));
      if (poll.status === "approved") {
        spin.stop();
        const cfg = loadConfig();
        saveConfig({ ...cfg, token: poll.token, email: poll.email });
        out(`  ${c.green("✔")} Signed in as ${c.bold(poll.email || "your account")}. Run ${c.cyan("codeinit")} to start chatting.`);
        return true;
      }
      if (poll.status === "expired") break;
    }
  } finally { spin.stop(); }
  err("The login code expired. Run `codeinit login` again.");
  return false;
}

function requireToken() {
  const cfg = loadConfig();
  if (!cfg.token) { err(`Not signed in. Run ${c.cyan("codeinit login")} first.`); process.exit(1); }
  return cfg;
}

async function ask(cfg, messages, system) {
  const body = { provider: cfg.provider || "gemini", messages, ...(cfg.model ? { model: cfg.model } : {}), ...(system ? { system } : {}) };
  try {
    return await api("/cli/chat", { method: "POST", body, token: cfg.token });
  } catch (e) {
    if (e.status === 401) { err(`Your login has expired. Run ${c.cyan("codeinit login")}.`); process.exit(1); }
    throw e;
  }
}

// Keep the conversation within the server's limits by dropping the oldest turns.
function trimHistory(history) {
  while (history.length > MAX_TURNS || history.reduce((n, m) => n + m.content.length, 0) > MAX_TOTAL) history.splice(0, 2);
  while (history.length && history[0].role !== "user") history.shift();
}

async function models(cfg) {
  const me = await api("/cli/me", { token: cfg.token });
  for (const [name, p] of Object.entries(me.providers)) {
    out(`  ${c.bold(name)} ${p.available ? "" : c.red("(not available)")}`);
    for (const m of p.models) out(`    ${m === (cfg.provider === name && cfg.model ? cfg.model : p.default) ? c.green("●") : c.gray("○")} ${m}${m === p.default ? c.gray("  default") : ""}`);
  }
  return me;
}

// ---------- interactive chat ----------
const HELP = `
  ${c.bold("Chat commands")}
    ${c.cyan("/new")}               start a new conversation
    ${c.cyan("/model")} [name]      show or switch model      ${c.gray("e.g. /model gemini-3.5-flash")}
    ${c.cyan("/provider")} [name]   switch provider: gemini | groq
    ${c.cyan("/models")}            list available models
    ${c.cyan("/system")} [text]     set a system prompt (empty to clear)
    ${c.cyan("/file")} <path>       attach a text file to your next message
    ${c.cyan("/save")} [path]       save this chat as Markdown
    ${c.cyan("/copy")}              copy the last answer to the clipboard
    ${c.cyan("/whoami")}            show the signed-in account
    ${c.cyan("/exit")}              quit  ${c.gray("(or Ctrl+C / Ctrl+D)")}
  ${c.gray("End a line with \\ to keep typing on the next line.")}
`;

function copyToClipboard(text) {
  const cmd = process.platform === "darwin" ? ["pbcopy", []] : process.platform === "win32" ? ["clip", []] : ["xclip", ["-selection", "clipboard"]];
  return new Promise((resolve) => {
    try { const p = spawn(cmd[0], cmd[1], { stdio: ["pipe", "ignore", "ignore"] }); p.on("error", () => resolve(false)); p.on("close", (code) => resolve(code === 0)); p.stdin.end(text); }
    catch { resolve(false); }
  });
}

async function chat() {
  const cfg = requireToken();
  banner();
  out(c.gray(`  Signed in as ${cfg.email || "your account"} · ${cfg.provider || "gemini"}${cfg.model ? ` · ${cfg.model}` : ""} · type ${c.cyan("/help")} for commands`));
  out();
  const history = [];
  let system = cfg.system || "";
  let attachment = null;
  let lastAnswer = "";
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: tty, historySize: 200 });
  const prompt = () => { rl.setPrompt(c.orange(c.bold("› "))); rl.prompt(); };
  let buffer = "";
  let busy = false;
  rl.on("SIGINT", () => { if (busy) return; out(); rl.close(); });
  rl.on("close", () => { out(c.gray("  Bye 👋")); process.exit(0); });
  prompt();
  for await (const raw of rl) {
    if (raw.endsWith("\\")) { buffer += raw.slice(0, -1) + "\n"; rl.setPrompt(c.gray("… ")); rl.prompt(); continue; }
    const line = (buffer + raw).trim();
    buffer = "";
    if (!line) { prompt(); continue; }
    if (line.startsWith("/")) {
      const [cmd, ...rest] = line.split(/\s+/);
      const arg = rest.join(" ").trim();
      try {
        if (cmd === "/exit" || cmd === "/quit") { rl.close(); return; }
        else if (cmd === "/help") out(HELP);
        else if (cmd === "/new") { history.length = 0; attachment = null; out(c.gray("  New conversation.")); }
        else if (cmd === "/models") await models(cfg);
        else if (cmd === "/model") {
          if (!arg) out(`  ${cfg.provider || "gemini"} · ${cfg.model || "default model"}`);
          else { cfg.model = arg; saveConfig(cfg); out(c.green(`  ✔ Model: ${arg}`)); }
        } else if (cmd === "/provider") {
          if (!["gemini", "groq"].includes(arg)) out(c.gray("  Use /provider gemini or /provider groq"));
          else {
            const me = await api("/cli/me", { token: cfg.token });
            if (!me.providers?.[arg]?.available) out(c.gray(`  ${arg} is not available right now — staying on ${cfg.provider || "gemini"}.`));
            else { cfg.provider = arg; delete cfg.model; saveConfig(cfg); out(c.green(`  ✔ Provider: ${arg} (default model)`)); }
          }
        } else if (cmd === "/system") { system = arg; cfg.system = arg; saveConfig(cfg); out(c.gray(arg ? "  System prompt set." : "  System prompt cleared.")); }
        else if (cmd === "/file") {
          const file = path.resolve(arg.replace(/^~(?=$|\/)/, os.homedir()));
          const text = fs.readFileSync(file, "utf8");
          attachment = { name: path.basename(file), text: text.slice(0, 6000) };
          out(c.gray(`  Attached ${attachment.name} (${text.length > 6000 ? "first 6000 of " : ""}${text.length} characters) to your next message.`));
        } else if (cmd === "/save") {
          const file = path.resolve(arg || `codeinit-chat-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.md`);
          fs.writeFileSync(file, history.map((m) => `## ${m.role === "user" ? "You" : "Code Init AI"}\n\n${m.content}\n`).join("\n"));
          out(c.green(`  ✔ Saved ${file}`));
        } else if (cmd === "/copy") out(lastAnswer && (await copyToClipboard(lastAnswer)) ? c.green("  ✔ Copied the last answer.") : c.gray("  Nothing copied."));
        else if (cmd === "/whoami") out(`  ${cfg.email || "signed in"}`);
        else out(c.gray(`  Unknown command ${cmd}. Type /help.`));
      } catch (e) { err(e.message); }
      prompt();
      continue;
    }
    let content = line.slice(0, MAX_MSG);
    if (attachment) { content = `${content}\n\nFile ${attachment.name}:\n\`\`\`\n${attachment.text}\n\`\`\``.slice(0, MAX_MSG); attachment = null; }
    history.push({ role: "user", content });
    trimHistory(history);
    busy = true;
    rl.pause();
    const spin = spinner("Thinking");
    try {
      const res = await ask(cfg, history, system);
      spin.stop();
      lastAnswer = res.text || "";
      history.push({ role: "assistant", content: lastAnswer.slice(0, MAX_MSG) || "(empty answer)" });
      out();
      out(render(lastAnswer));
      out(c.gray(`\n  ${res.provider} · ${res.model}${res.truncated ? " · answer was cut short" : ""}`));
      out();
    } catch (e) {
      spin.stop();
      history.pop();
      err(e.message);
    } finally { busy = false; rl.resume(); }
    prompt();
  }
}

// ---------- one-shot ----------
async function readStdin() {
  if (process.stdin.isTTY) return "";
  let data = "";
  for await (const chunk of process.stdin) data += chunk;
  return data;
}
async function askOnce(question) {
  const cfg = requireToken();
  const piped = await readStdin();
  const content = [question, piped && `\n\`\`\`\n${piped.slice(0, 6000)}\n\`\`\``].filter(Boolean).join("\n").slice(0, MAX_MSG);
  if (!content.trim()) { err('Usage: codeinit ask "your question"   (or pipe text in)'); process.exit(1); }
  const spin = spinner("Thinking");
  try {
    const res = await ask(cfg, [{ role: "user", content }], cfg.system);
    spin.stop();
    out(tty ? render(res.text) : res.text);
  } catch (e) { spin.stop(); err(e.message); process.exit(1); }
}

async function update() {
  const self = fileURLToPath(import.meta.url);
  const res = await fetch(`${SITE}/cli/codeinit.mjs`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Download failed (${res.status}).`);
  const code = await res.text();
  if (!code.includes("Code Init CLI")) throw new Error("Unexpected download.");
  const version = code.match(/const VERSION = "([^"]+)"/)?.[1] || "?";
  fs.writeFileSync(self, code);
  out(c.green(`  ✔ Updated to v${version}.`));
}

function usage() {
  banner();
  out(`
  ${c.bold("Usage")}
    ${c.cyan("codeinit login")}            sign in through your browser
    ${c.cyan("codeinit")}                  chat with the AI
    ${c.cyan('codeinit ask "question"')}   one answer, then exit   ${c.gray('e.g. cat app.py | codeinit ask "find the bug"')}
    ${c.cyan("codeinit models")}           list models
    ${c.cyan("codeinit whoami")}           show the signed-in account
    ${c.cyan("codeinit logout")}           sign out on this computer
    ${c.cyan("codeinit update")}           get the latest version
`);
}

// ---------- main ----------
const [cmd, ...args] = process.argv.slice(2);
const major = Number(process.versions.node.split(".")[0]);
if (major < 18) { err(`Code Init CLI needs Node.js 18 or newer (you have ${process.versions.node}).`); process.exit(1); }
try {
  if (!cmd || cmd === "chat") await chat();
  else if (cmd === "login") { if (!(await login())) process.exit(1); }
  else if (cmd === "ask") await askOnce(args.join(" "));
  else if (cmd === "models") await models(requireToken());
  else if (cmd === "whoami") { const cfg = requireToken(); const me = await api("/cli/me", { token: cfg.token }); out(`  ${me.email || cfg.email}`); }
  else if (cmd === "logout") {
    const cfg = loadConfig();
    if (cfg.token) await api("/cli/logout", { method: "POST", token: cfg.token }).catch(() => {});
    delete cfg.token; delete cfg.email; saveConfig(cfg);
    out(c.green("  ✔ Signed out."));
  }
  else if (cmd === "update") await update();
  else if (cmd === "version" || cmd === "--version" || cmd === "-v") out(VERSION);
  else usage();
} catch (e) {
  err(e.message);
  process.exit(1);
}
