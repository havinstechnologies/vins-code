// Agentic AI page: Hugging Face dataset explorer + LangChain tool-calling agent.
// Talks to the codeinit-genai Cloudflare Worker (/agent/*) with the user's Firebase ID token.
// All AI and Hugging Face keys stay on the Worker as secrets.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

const API = "https://codeinit-genai.cloudgcp08.workers.dev";
const firebaseConfig = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
  authDomain: "codeinit-bf520.firebaseapp.com",
  projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app",
  messagingSenderId: "85108962011",
  appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
  measurementId: "G-MQR44G1QYQ",
};
const TOOL_PREF = "ci-agent-tools";
const EXAMPLES = [
  "Find a Hugging Face dataset for movie sentiment and tell me its columns",
  "What is 18% GST on ₹1,250, plus ₹42 delivery?",
  "Who was Ada Lovelace, and how many years ago was she born?",
  "What's today's date in India and in New York?",
];
const HF_EXAMPLES = ["sentiment", "squad", "code", "medical", "hindi"];

const $ = (id) => document.getElementById(id);
const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Minimal safe markdown: escape everything first, then a few patterns.
function md(text) {
  const blocks = [];
  let s = esc(String(text).trim()).replace(/\n*```(\w*)\n?([\s\S]*?)```\n*/g, (_, l, code) => { blocks.push(`<pre class="gx-code"><code>${code.replace(/\n$/, "")}</code></pre>`); return `\u0000${blocks.length - 1}\u0000`; });
  s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>").replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>").replace(/^#{1,3} (.+)$/gm, "<strong class=\"gx-h\">$1</strong>")
    .replace(/^\s*[-*] (.+)$/gm, "• $1").replace(/\n/g, "<br>")
    .replace(/(<br>)+(\u0000\d+\u0000)/g, "$2").replace(/(\u0000\d+\u0000)(<br>)+/g, "$1");
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[Number(i)]);
}
const fmt = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n ?? 0));
const tagLabel = (t) => t.split(":")[1].replace(/-/g, " ");

let user = null;
let info = null;
let busy = false;
const memory = [];   // [{role, content}] earlier turns sent as the agent's memory

async function api(path, { method = "GET", body } = {}) {
  if (!user) throw new Error("Please sign in again.");
  let res;
  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new Error("Couldn't reach the Code Init AI service. Check your connection and try again."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Something went wrong (${res.status}).`);
  if (typeof data.left === "number") setQuota(data.left);
  return data;
}
const setQuota = (left) => {
  if (info) info.left = left;
  const q = $("ag-quota");
  q.textContent = info ? `Agent: ${left}/${info.dailyLimit} runs left today` : "";
  q.dataset.low = String(left <= 3);
};

// ---------- tabs ----------
function setTab(tab) {
  document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
  $("ag-hf").hidden = tab !== "hf";
  $("ag-lc").hidden = tab !== "lc";
  history.replaceState(null, "", tab === "lc" ? "#langchain" : "#huggingface");
  (tab === "lc" ? $("ag-text") : $("ag-hf-q")).focus({ preventScroll: true });
}
document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
document.querySelector(".gx-modes").addEventListener("keydown", (e) => {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  const tabs = [...document.querySelectorAll("[data-tab]")];
  const i = tabs.indexOf(document.activeElement);
  const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
  next.focus(); setTab(next.dataset.tab);
});

// ---------- Hugging Face ----------
const loading = (el, text) => { el.replaceChildren(h("p", "ag-loading", text)); };
const errorBox = (el, text) => { const p = h("p", "ag-error", text); p.setAttribute("role", "alert"); el.replaceChildren(p); };

async function hfSearch(q) {
  const box = $("ag-hf-results");
  loading(box, "Searching Hugging Face…");
  try {
    const { results } = await api(`/agent/hf/search?${new URLSearchParams({ q, limit: "12" })}`);
    if (!results.length) { box.replaceChildren(h("p", "ag-empty-note", "No public datasets found. Try another word.")); return; }
    box.replaceChildren(...results.map((d) => {
      const b = h("button", "ag-card"); b.type = "button";
      b.append(h("strong", "", d.id));
      if (d.summary) b.append(h("span", "ag-sum", d.summary));
      const meta = h("span", "ag-meta", `⬇ ${fmt(d.downloads)}  ♥ ${fmt(d.likes)}${d.gated ? "  🔒 gated" : ""}`);
      b.append(meta);
      if (d.tags.length) { const tg = h("span", "ag-tags"); d.tags.slice(0, 4).forEach((t) => tg.append(h("span", "", tagLabel(t)))); b.append(tg); }
      b.addEventListener("click", () => { box.querySelectorAll(".ag-card").forEach((c) => c.removeAttribute("aria-current")); b.setAttribute("aria-current", "true"); hfPreview(d.id); });
      return b;
    }));
  } catch (e) { errorBox(box, e.message); }
}

async function hfPreview(id) {
  const box = $("ag-hf-detail");
  loading(box, `Loading ${id}…`);
  try {
    const d = await api(`/agent/hf/preview?${new URLSearchParams({ dataset: id })}`);
    const head = h("div", "ag-detail-head");
    const title = h("h2", "", d.id);
    const link = h("a", "ag-link", "Open on Hugging Face ↗"); link.href = d.url; link.target = "_blank"; link.rel = "noopener noreferrer";
    head.append(title, link);
    const meta = h("p", "ag-meta", `⬇ ${fmt(d.downloads)} downloads · ♥ ${fmt(d.likes)}${d.license ? ` · license: ${d.license}` : ""}${d.gated ? " · 🔒 gated" : ""}`);
    const parts = [head, meta];
    if (d.summary) parts.push(h("p", "ag-sum", d.summary));
    if (d.tags.length) { const tg = h("p", "ag-tags"); d.tags.forEach((t) => tg.append(h("span", "", tagLabel(t)))); parts.push(tg); }
    if (d.splits.length) parts.push(h("p", "ag-meta", `Splits: ${d.splits.map((s) => `${s.config === "default" ? "" : `${s.config}/`}${s.split}`).join(", ")}`));

    const py = h("pre", "gx-code");
    const cfg = d.preview && d.preview.config !== "default" ? `, "${d.preview.config}"` : "";
    py.append(h("code", "", `from datasets import load_dataset\n\nds = load_dataset("${d.id}"${cfg})\nprint(ds)`));
    parts.push(h("h3", "", "Load it in Python"), py);

    if (d.rows.length) {
      parts.push(h("h3", "", `Sample rows${d.preview ? ` (${d.preview.split})` : ""}`));
      const wrap = h("div", "ag-table-wrap"); wrap.tabIndex = 0; wrap.setAttribute("role", "region"); wrap.setAttribute("aria-label", "Sample rows");
      const table = h("table", "ag-table");
      const thead = h("thead"); const tr = h("tr");
      d.columns.forEach((c) => { const th = h("th", "", c.name); th.scope = "col"; th.append(h("small", "", c.type)); tr.append(th); });
      thead.append(tr);
      const tbody = h("tbody");
      d.rows.forEach((r) => { const row = h("tr"); d.columns.forEach((c) => row.append(h("td", "", r[c.name] ?? ""))); tbody.append(row); });
      table.append(thead, tbody); wrap.append(table); parts.push(wrap);
    } else if (d.rowsNote) parts.push(h("p", "ag-empty-note", `No sample rows: ${d.rowsNote}`));

    // Ask the AI about this dataset (runs the agent with the Hugging Face tools)
    const ask = h("form", "ag-ask");
    const lbl = h("label", "", "Ask the AI about this dataset"); lbl.htmlFor = "ag-ask-q";
    const row = h("div", "ag-ask-row");
    const input = h("input"); input.id = "ag-ask-q"; input.maxLength = 1000; input.placeholder = "e.g. What task is it for? Which model should I fine-tune?";
    const btn = h("button", "lab-tool gx-primary", "Ask"); btn.type = "submit";
    row.append(input, btn);
    const quick = h("div", "gx-tips");
    ["Explain this dataset simply", "What could I build with it?", "Write Python to train a classifier on it"].forEach((q) => {
      const b = h("button", "gx-tip", q); b.type = "button"; b.addEventListener("click", () => { input.value = q; ask.requestSubmit(); }); quick.append(b);
    });
    const out = h("div", "ag-answer"); out.setAttribute("aria-live", "polite");
    ask.append(lbl, row, quick, out);
    ask.addEventListener("submit", async (e) => {
      e.preventDefault();
      const question = input.value.trim();
      if (!question || busy) return;
      busy = true; btn.disabled = true;
      loading(out, "The agent is reading the dataset…");
      try {
        const r = await api("/agent/hf/ask", { method: "POST", body: { dataset: d.id, question, provider: $("ag-model").value || undefined } });
        out.replaceChildren(renderSteps(r.steps), answerBox(r));
      } catch (err) { errorBox(out, err.message); }
      finally { busy = false; btn.disabled = false; }
    });
    parts.push(ask);
    box.replaceChildren(...parts);
    title.tabIndex = -1; title.focus({ preventScroll: true }); box.scrollTop = 0;
  } catch (e) { errorBox(box, e.message); }
}

$("ag-hf-form").addEventListener("submit", (e) => { e.preventDefault(); hfSearch($("ag-hf-q").value.trim()); });
function hfWelcome() {
  const box = $("ag-hf-detail");
  const wrap = h("div", "gx-empty");
  wrap.append(h("strong", "", "Explore real AI datasets"), h("span", "", "Search, click a dataset to see its columns and sample rows, then ask the AI about it."));
  const tips = h("div", "gx-tips");
  HF_EXAMPLES.forEach((q) => { const b = h("button", "gx-tip", q); b.type = "button"; b.addEventListener("click", () => { $("ag-hf-q").value = q; hfSearch(q); }); tips.append(b); });
  wrap.append(tips); box.replaceChildren(wrap);
}

// ---------- LangChain agent ----------
function renderSteps(steps = []) {
  const det = h("details", "ag-steps");
  const tools = steps.filter((s) => s.type === "tool").length;
  det.append(h("summary", "", tools ? `🔧 ${tools} tool call${tools === 1 ? "" : "s"} — show the agent's steps` : "💭 Answered without tools"));
  const ol = h("ol");
  steps.forEach((s) => {
    const li = h("li", `ag-step ag-${s.type}`);
    if (s.type === "thought") li.append(h("span", "ag-step-k", "Thought"), h("p", "", s.text));
    else {
      li.dataset.ok = String(s.ok);
      li.append(h("span", "ag-step-k", `${s.ok ? "Tool" : "Tool failed"} · ${s.name} · ${s.ms} ms`));
      const io = h("pre", "gx-code"); io.append(h("code", "", `input:  ${JSON.stringify(s.input)}\noutput: ${s.output}`));
      li.append(io);
    }
    ol.append(li);
  });
  if (steps.length) det.append(ol);
  return det;
}
function answerBox(r) {
  const box = h("div", "gx-text"); box.innerHTML = md(r.answer);
  const wrap = h("div", "ag-final");
  wrap.append(box, h("small", "ag-meta", `${r.model} · ${r.rounds} model call${r.rounds === 1 ? "" : "s"} · ${(r.ms / 1000).toFixed(1)}s`));
  return wrap;
}
function bubble(role, content) {
  const row = h("div", `gx-msg gx-${role}`);
  row.append(h("div", "gx-who", role === "user" ? "You" : "Agent"));
  if (typeof content === "string") row.append(h("div", "gx-text", content)); else row.append(...content);
  $("ag-log").append(row); row.scrollIntoView({ block: "end", behavior: "smooth" });
  return row;
}
function lcWelcome() {
  const wrap = h("div", "gx-empty");
  wrap.append(h("strong", "", "A LangChain agent with tools"), h("span", "", "It plans, calls tools (calculator, Wikipedia, date, Hugging Face), reads the results and answers. Open the steps to see how."));
  const tips = h("div", "gx-tips");
  EXAMPLES.forEach((q) => { const b = h("button", "gx-tip", q); b.type = "button"; b.addEventListener("click", () => { $("ag-text").value = q; $("ag-form").requestSubmit(); }); tips.append(b); });
  wrap.append(tips); $("ag-log").replaceChildren(wrap);
}
const selectedTools = () => [...$("ag-tools").querySelectorAll("input:checked")].map((i) => i.value);
function updateCode() {
  const t = selectedTools();
  const prov = $("ag-model").value || "groq";
  const imp = prov === "groq" ? `import { ChatGroq } from "@langchain/groq";` : `import { ChatGoogleGenerativeAI } from "@langchain/google-genai";`;
  const mk = prov === "groq" ? `new ChatGroq({ model: "openai/gpt-oss-20b" })` : `new ChatGoogleGenerativeAI({ model: "gemini-3.5-flash" })`;
  $("ag-code").firstElementChild.textContent = `// What runs on the Code Init server for each request (simplified)
${imp}
import { tool } from "@langchain/core/tools";
import { HumanMessage, ToolMessage } from "@langchain/core/messages";
import { z } from "zod";

const calculator = tool(async ({ expression }) => String(calculate(expression)), {
  name: "calculator",
  description: "Evaluate a maths expression exactly",
  schema: z.object({ expression: z.string() }),
});
const tools = [${t.join(", ") || "/* no tools */"}];          // the tools you ticked
const model = ${mk}.bindTools(tools);

const messages = [new HumanMessage(task)];
for (let step = 0; step < 6; step++) {
  const ai = await model.invoke(messages);          // the model decides
  messages.push(ai);
  if (!ai.tool_calls?.length) return ai.content;      // no tool needed: final answer
  for (const call of ai.tool_calls) {                 // run each tool it asked for
    const result = await toolsByName[call.name].invoke(call.args);
    messages.push(new ToolMessage({ content: result, tool_call_id: call.id }));
  }
}`;
}

$("ag-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $("ag-text").value.trim();
  if (!input || busy) return;
  busy = true; $("ag-send").disabled = true;
  $("ag-log").querySelector(".gx-empty")?.remove();
  bubble("user", input);
  $("ag-text").value = ""; autosize();
  const wait = bubble("assistant", [Object.assign(h("div", "gx-text"), { innerHTML: '<span class="gx-dots" aria-label="Agent is working"><i></i><i></i><i></i></span> Thinking and calling tools…' })]);
  try {
    const r = await api("/agent/run", { method: "POST", body: { input, history: memory.slice(-10), tools: selectedTools(), provider: $("ag-model").value || undefined } });
    wait.replaceChildren(h("div", "gx-who", `Agent · ${r.model}`), renderSteps(r.steps), answerBox(r));
    memory.push({ role: "user", content: input }, { role: "assistant", content: r.answer.slice(0, 8000) });
  } catch (err) {
    wait.classList.add("gx-error");
    wait.replaceChildren(h("div", "gx-who", "Agent"), h("div", "gx-text", err.message));
  } finally { busy = false; $("ag-send").disabled = false; $("ag-text").focus(); }
});
function autosize() { const t = $("ag-text"); t.style.height = "auto"; t.style.height = `${Math.min(t.scrollHeight, 180)}px`; }
$("ag-text").addEventListener("input", autosize);
$("ag-text").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("ag-form").requestSubmit(); } });
$("ag-new").addEventListener("click", () => { memory.length = 0; lcWelcome(); $("ag-text").focus(); });
$("ag-code-btn").addEventListener("click", () => {
  const open = $("ag-code").hidden;
  $("ag-code").hidden = !open; $("ag-code-btn").setAttribute("aria-expanded", String(open));
  if (open) updateCode();
});
$("ag-model").addEventListener("change", updateCode);

function setupControls() {
  $("ag-model").replaceChildren(...info.providers.map((p) => { const o = h("option", "", p.label); o.value = p.id; return o; }));
  if (info.default) $("ag-model").value = info.default;
  if (!info.providers.length) { const o = h("option", "", "Not set up yet"); o.value = ""; $("ag-model").append(o); $("ag-model").disabled = true; }
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(TOOL_PREF) || "null"); } catch { saved = null; }
  const box = $("ag-tools");
  box.querySelectorAll("label").forEach((l) => l.remove());
  info.tools.forEach((t) => {
    const l = h("label", "ag-tool"); l.title = t.about;
    const cb = h("input"); cb.type = "checkbox"; cb.value = t.id; cb.checked = !Array.isArray(saved) || saved.includes(t.id);
    cb.addEventListener("change", () => { localStorage.setItem(TOOL_PREF, JSON.stringify(selectedTools())); updateCode(); });
    l.append(cb, document.createTextNode(` ${t.label}`)); box.append(l);
  });
  setQuota(info.left);
}

// ---------- start ----------
hfWelcome();
lcWelcome();
setTab(location.hash === "#langchain" ? "lc" : "hf");

let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
onAuthStateChanged(getAuth(app), async (u) => {
  if (!u || user) return;   // signed-out users are sent to login by dashboard.js
  user = u;
  try { info = await api("/agent/info"); setupControls(); }
  catch (e) { $("ag-quota").textContent = e.message; }
  hfSearch("");   // most downloaded datasets to start with
});
