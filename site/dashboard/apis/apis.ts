// API's page: free LLM API directory + live request console. Talks to the freellm-codeinti Worker with the
// user's Firebase login. Provider keys are Cloudflare secrets; access is 4 hours per user per day.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { prefs, setPrefs } from "../../shared/account-store.js";

const API = "https://freellm-codeinti.cloudgcp08.workers.dev";
const firebaseConfig = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw", authDomain: "codeinit-bf520.firebaseapp.com", projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app", messagingSenderId: "85108962011", appId: "1:85108962011:web:f780a2207ee5db2d8812fe", measurementId: "G-MQR44G1QYQ",
};
const PRESETS = [
  { label: "Explain an API", prompt: "Explain what an API is in two sentences." },
  { label: "Write Python", prompt: "Write a Python function that checks whether a string is a palindrome, with a short docstring." },
  { label: "JSON output", system: "Reply with valid JSON only.", prompt: "Give 3 cloud providers as a JSON array of objects with name and one_line_summary." },
  { label: "Summarise", prompt: "Summarise the difference between REST and GraphQL in 3 bullet points." },
  { label: "Translate", prompt: "Translate to Hindi and Tamil: 'Learning to build with AI is fun.'" },
];

const $ = (id) => document.getElementById(id);
const el = (tag, cls?, text?) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

let user = null, providers = [], win = null, tab = "answer", last = null, sending = false, modality = "all";
let keys = {};   // providerId -> the learner's own API key, saved to their account
const hasKey = (p) => Boolean(p && keys[p.id]) && !p.binding && !p.keyless;
const usable = (p) => Boolean(p) && (p.enabled || hasKey(p));

async function call(path, body?) {
  let res;
  try {
    res = await fetch(`${API}${path}`, { method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new Error("Couldn't reach the Code Init API service."); }
  const data = await res.json().catch(() => ({}));
  if (data.window) setWindow(data.window);
  if (!res.ok) throw Object.assign(new Error(data.error || `Error ${res.status}`), { data });
  return data;
}

// ---------- 4-hour access window (ring + text in the hero) ----------
const fmt = (ms) => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
function setWindow(w) { win = w; renderWindow(); }
function renderWindow() {
  const box = $("api-window"), text = $("apx-window-text"), ring = $("apx-ring");
  if (!win) { text.textContent = "—"; return; }
  const total = win.hours * 3600000;
  if (win.expired) {
    box.dataset.state = "expired";
    ring.style.setProperty("--p", "0");
    text.textContent = `Back at ${new Date(win.resetsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    box.title = `Your ${win.hours} hours of API access for today are used. Access comes back at midnight UTC.`;
    syncSend();
    return;
  }
  if (win.active) {
    const left = Math.max(0, win.endsAt - Date.now());
    box.dataset.state = left < 15 * 60000 ? "low" : "active";
    ring.style.setProperty("--p", String(Math.round((left / total) * 100)));
    text.textContent = `${fmt(left)} left`;
    box.title = `API access: ${fmt(left)} left today (of ${win.hours} hours).`;
    if (left <= 0) { win.expired = true; win.active = false; renderWindow(); }
    return;
  }
  box.dataset.state = "idle";
  ring.style.setProperty("--p", "100");
  text.textContent = `${win.hours}h available`;
  box.title = `You get ${win.hours} hours of API access per day. The clock starts with your first request.`;
}
setInterval(() => { if (win?.active) renderWindow(); }, 30000);

// ---------- request builder ----------
const current = () => providers.find((p) => p.id === $("api-provider").value);
const baseFor = (p) => (p.binding ? "https://api.cloudflare.com/client/v4/accounts/YOUR_ACCOUNT_ID/ai/v1" : p.baseUrl);
const keyFor = (p) => (p.keyless && !p.binding ? null : p.binding ? "CLOUDFLARE_API_TOKEN" : p.secretName);
function syncSend() {
  $("api-send").disabled = sending || !usable(current()) || Boolean(win?.expired);
}
function fillProviders() {
  const sel = $("api-provider"); sel.replaceChildren();
  const ready = providers.filter(usable), rest = providers.filter((p) => !usable(p));
  const group = (label, list) => { const g = el("optgroup"); g.label = label; list.forEach((p) => { const o = el("option", "", p.name + (usable(p) ? "" : " — needs key")); o.value = p.id; g.append(o); }); return g; };
  if (ready.length) sel.append(group("Ready to try", ready));
  if (rest.length) sel.append(group("Needs your key", rest));
  sel.value = (ready.find((p) => p.id === "cloudflare-workers-ai") || ready[0] || providers[0])?.id || "";
  fillModels();
}
function fillModels() {
  const p = current(); if (!p) return;
  $("api-models").replaceChildren(...p.models.map((m) => { const o = el("option"); o.value = m.id; o.label = `${m.name} · ${m.context}${m.rateLimit ? " · " + m.rateLimit : ""}`; return o; }));
  $("api-model").value = p.models[0]?.id || "";
  $("apx-url").textContent = `${baseFor(p)}/chat/completions`;
  refreshState();
  show();
  document.querySelectorAll(".apx-card").forEach((c) => c.toggleAttribute("data-selected", c.dataset.id === p.id));
}
$("api-provider").addEventListener("change", fillModels);

// Shows the provider's state in the note, and the "bring your own key" row when it needs one.
function refreshState() {
  const p = current(); if (!p) return;
  const note = $("api-note");
  if (usable(p)) note.textContent = `${p.name} · ${p.keyless ? "no key needed" : hasKey(p) ? "using your saved key" : "key is kept on the server"}${p.note ? ` · ${p.note}` : ""}`;
  else note.textContent = `${p.name} needs a free API key — get one with the link below, then paste it to unlock it.`;
  note.dataset.bad = String(!usable(p));
  renderKeyRow();
  syncSend();
}
function renderKeyRow() {
  const p = current(), row = $("apx-keyrow");
  if (!p || p.enabled || p.binding || p.keyless) { row.hidden = true; return; }
  row.hidden = false;
  row.dataset.saved = String(hasKey(p));
  const link = $("api-key-link");
  if (p.keyUrl) { link.hidden = false; link.href = p.keyUrl; link.textContent = `Get a free ${p.name} key ↗`; } else link.hidden = true;
  $("api-key").value = "";
  $("api-key").placeholder = hasKey(p) ? "Paste a new key to replace it" : `Paste your ${p.name} API key`;
  $("apx-keynote").textContent = hasKey(p)
    ? `Saved to your account. It's sent only to ${p.name} and never shown to anyone else.`
    : `Only you can see it: it's saved to your account and sent only to ${p.name}.`;
}
function saveKey(id, val) { if (val) keys[id] = val; else delete keys[id]; setPrefs("apis", { keys }); }
function afterKeyChange() {
  const p = current();
  const opt = [...$("api-provider").options].find((o) => o.value === p?.id);
  if (opt) opt.textContent = p.name + (usable(p) ? "" : " — needs key");
  refreshState(); renderStats(); renderGrid();
}
$("api-key-save").addEventListener("click", () => {
  const p = current(); if (!p) return;
  const val = $("api-key").value.trim();
  if (!val) { $("api-key").focus(); return; }
  saveKey(p.id, val); afterKeyChange();
  const s = $("api-key-save"); s.textContent = "Saved ✓"; setTimeout(() => { s.textContent = "Save key"; }, 1400);
});
$("api-key-remove").addEventListener("click", () => { const p = current(); if (p) { saveKey(p.id, ""); afterKeyChange(); } });
$("api-key").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("api-key-save").click(); } });

function payload() {
  const messages = [];
  if ($("api-system").value.trim()) messages.push({ role: "system", content: $("api-system").value.trim() });
  messages.push({ role: "user", content: $("api-prompt").value.trim() });
  return { model: $("api-model").value.trim(), messages, max_tokens: Number($("api-max").value) || 512, temperature: Number($("api-temp").value) };
}

// Sub-tabs (messages / parameters), sliders and presets
document.querySelectorAll("[data-req]").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll("[data-req]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
  document.querySelectorAll("[data-pane]").forEach((pane) => { pane.hidden = pane.dataset.pane !== b.dataset.req; });
}));
const syncSliders = () => {
  for (const [id, out] of [["api-temp", "apx-temp-out"], ["api-max", "apx-max-out"]]) {
    const input = $(id);
    $(out).textContent = input.value;
    input.style.setProperty("--fill", `${((input.value - input.min) / (input.max - input.min)) * 100}%`);
  }
};
["api-temp", "api-max"].forEach((id) => $(id).addEventListener("input", syncSliders));
syncSliders();
$("apx-presets").append(...PRESETS.map((pr) => {
  const b = el("button", "apx-preset", pr.label); b.type = "button";
  b.addEventListener("click", () => { $("api-prompt").value = pr.prompt; $("api-system").value = pr.system || ""; show(); $("api-prompt").focus(); });
  return b;
}));

// ---------- output: code snippets + highlighting ----------
function snippet(kind) {
  const p = current(); if (!p) return "";
  const body = payload(), base = baseFor(p), keyVar = keyFor(p);
  if (kind === "python") return `# pip install openai
from openai import OpenAI
${keyVar ? `import os\n\nclient = OpenAI(base_url="${base}", api_key=os.environ["${keyVar}"])` : `\nclient = OpenAI(base_url="${base}", api_key="unused")  # ${p.name}: no key needed`}

response = client.chat.completions.create(
    model=${JSON.stringify(body.model)},
    messages=${JSON.stringify(body.messages, null, 4).replace(/\n/g, "\n    ")},
    max_tokens=${body.max_tokens},
    temperature=${body.temperature},
)
print(response.choices[0].message.content)`;
  if (kind === "javascript") return `// Node 18+ or the browser (keep real keys on a server)
const response = await fetch("${base}/chat/completions", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",${keyVar ? `\n    Authorization: \`Bearer \${process.env.${keyVar}}\`,` : ""}
  },
  body: JSON.stringify(${JSON.stringify(body, null, 2).replace(/\n/g, "\n  ")}),
});
const data = await response.json();
console.log(data.choices[0].message.content);`;
  return `curl ${base}/chat/completions \\
  -H "Content-Type: application/json" \\${keyVar ? `\n  -H "Authorization: Bearer $${keyVar}" \\` : ""}
  -d '${JSON.stringify(body).replace(/'/g, "'\\''")}'`;
}

// Tiny, safe highlighter: builds spans with textContent only (no HTML from the response is ever parsed).
const RULES = {
  json: /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)/gi,
  code: /(#[^\n]*|\/\/[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(from|import|const|await|print|def|return|let|curl|True|False|None|async|new)\b|(-?\b\d+(?:\.\d+)?\b)/g,
};
function highlight(target, text, kind) {
  target.replaceChildren();
  const re = RULES[kind];
  if (!re) { target.textContent = text; return; }
  let i = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > i) target.append(text.slice(i, m.index));
    let cls;
    if (kind === "json") cls = m[1] ? (m[2] ? "tk-key" : "tk-str") : m[3] ? "tk-lit" : "tk-num";
    else cls = m[1] ? "tk-com" : m[2] ? "tk-str" : m[3] ? "tk-kw" : "tk-num";
    if (kind === "json" && m[2]) { target.append(el("span", cls, m[1]), m[2]); }
    else target.append(el("span", cls, m[0]));
    i = m.index + m[0].length;
  }
  if (i < text.length) target.append(text.slice(i));
}

function show() {
  document.querySelectorAll("[data-out]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.out === tab)));
  const code = $("api-pre").firstElementChild;
  const pre = $("api-pre");
  pre.dataset.kind = tab;
  if (tab === "python" || tab === "curl" || tab === "javascript") return highlight(code, snippet(tab), "code");
  if (!last) {
    if (tab === "request") return highlight(code, JSON.stringify(payload(), null, 2), "json");
    code.textContent = "Send a request to see the answer.";
    return;
  }
  if (tab === "answer") { code.textContent = last.response?.choices?.[0]?.message?.content ?? last.response?.error?.message ?? "(no text in the response — see Response)"; return; }
  if (tab === "response") return highlight(code, JSON.stringify(last.response, null, 2), "json");
  return highlight(code, `POST ${last.endpoint}\n\n${JSON.stringify(last.request, null, 2)}`, "json");
}
document.querySelectorAll("[data-out]").forEach((b) => b.addEventListener("click", () => { tab = b.dataset.out; show(); }));
["api-model", "api-max", "api-temp", "api-system", "api-prompt"].forEach((id) => $(id).addEventListener("input", () => { if (tab !== "answer" && tab !== "response") show(); }));
$("api-copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("api-pre").innerText); $("api-copy").textContent = "Copied ✓"; $("api-copy").dataset.done = "true"; }
  catch { $("api-copy").textContent = "Select + copy"; }
  setTimeout(() => { $("api-copy").textContent = "Copy"; delete $("api-copy").dataset.done; }, 1400);
});

// ---------- meta strip ----------
function renderMeta(state, info: Record<string, any> = {}) {
  const meta = $("api-meta");
  meta.dataset.status = state;
  meta.replaceChildren();
  if (state === "sending") { meta.append(el("span", "apx-chip apx-chip-run", "Sending"), el("span", "apx-dim", `${info.provider} · ${info.model}`)); return; }
  if (state === "error") { meta.append(el("span", "apx-chip apx-chip-bad", "Error"), el("span", "", info.message)); return; }
  const ok = info.status >= 200 && info.status < 300;
  meta.append(el("span", `apx-chip ${ok ? "apx-chip-ok" : "apx-chip-bad"}`, `${info.status} ${ok ? "OK" : "Error"}`));
  meta.append(el("span", "apx-stat", `⏱ ${info.ms} ms`));
  const usage = info.usage || {};
  if (usage.prompt_tokens != null || usage.completion_tokens != null) meta.append(el("span", "apx-stat", `▲ ${usage.prompt_tokens ?? "?"} in · ▼ ${usage.completion_tokens ?? "?"} out tokens`));
  meta.append(el("span", "apx-dim", info.provider));
  if (typeof info.left === "number") meta.append(el("span", "apx-dim", `${info.left} requests left today`));
}

// ---------- history (saved on the account: users/{uid}/prefs/apis) ----------
let history = [];
const historyReady = prefs("apis", { "ci-api-history": "history" }).then((d) => { history = Array.isArray(d.history) ? d.history : []; keys = (d.keys && typeof d.keys === "object") ? d.keys : {}; });
function renderHistory() {
  const list = history;
  $("apx-history").hidden = !list.length;
  $("apx-history-list").replaceChildren(...list.map((hItem) => {
    const li = el("li");
    const b = el("button", "apx-hist", "");
    b.type = "button";
    b.append(el("span", `apx-dot ${hItem.ok ? "ok" : "bad"}`), el("strong", "", hItem.providerName), el("code", "", hItem.model), el("span", "apx-dim", `${hItem.status || "—"} · ${hItem.ms} ms`), el("span", "apx-hist-q", hItem.prompt));
    b.addEventListener("click", () => {
      if (providers.some((p) => p.id === hItem.provider)) { $("api-provider").value = hItem.provider; fillModels(); }
      $("api-model").value = hItem.model; $("api-prompt").value = hItem.prompt; $("api-system").value = hItem.system || "";
      show(); $("api-prompt").focus();
    });
    li.append(b);
    return li;
  }));
}
function remember(entry) {
  history = [entry, ...history].slice(0, 6);
  setPrefs("apis", { history });
  renderHistory();
}

// ---------- send ----------
$("api-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const p = current();
  if (sending || !usable(p) || !$("api-prompt").value.trim() || !$("api-model").value.trim()) return;
  sending = true; syncSend();
  const body = payload();
  renderMeta("sending", { provider: p.name, model: body.model });
  $("apx-loading").hidden = false;
  $("api-pre").dataset.busy = "true";
  try {
    last = await call("/chat", { provider: p.id, ...body, ...(hasKey(p) ? { apiKey: keys[p.id] } : {}) });
    const ok = last.status >= 200 && last.status < 300;
    renderMeta("done", { status: last.status, ms: last.ms, provider: p.name, left: last.left, usage: last.response?.usage });
    tab = ok ? "answer" : "response";
    remember({ provider: p.id, providerName: p.name, model: body.model, prompt: $("api-prompt").value.trim().slice(0, 400), system: $("api-system").value.trim().slice(0, 400), status: last.status, ms: last.ms, ok });
  } catch (err) {
    last = { response: { error: { message: err.message } }, status: 0, ms: 0, request: body, endpoint: "-" };
    renderMeta("error", { message: err.message }); tab = "answer";
  } finally {
    sending = false; syncSend();
    $("apx-loading").hidden = true;
    delete $("api-pre").dataset.busy;
    show();
  }
});
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && document.activeElement?.closest?.("#api-form")) { e.preventDefault(); $("api-form").requestSubmit(); }
});

// ---------- directory ----------
const ctxValue = (v) => { const m = String(v || "").match(/([\d.]+)\s*([KMB])?/i); if (!m) return 0; return Number(m[1]) * ({ K: 1e3, M: 1e6, B: 1e9 }[String(m[2] || "").toUpperCase()] || 1); };
const hue = (s) => { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) % 360; return x; };
function renderStats() {
  $("apx-s-providers").textContent = String(providers.length);
  $("apx-s-ready").textContent = String(providers.filter(usable).length);
  $("apx-s-models").textContent = providers.reduce((n, p) => n + (Number(p.freeModels) || 0), 0).toLocaleString();
}
function renderChips() {
  const counts = new Map();
  for (const p of providers) for (const m of p.modalities || []) counts.set(m, (counts.get(m) || 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([m]) => m);
  const box = $("apx-chips");
  const toggle = box.querySelector(".apx-toggle");
  box.querySelectorAll(".apx-chipbtn").forEach((n) => n.remove());
  for (const m of ["all", ...top]) {
    const b = el("button", "apx-chipbtn", m === "all" ? "All" : m);
    b.type = "button";
    b.setAttribute("aria-pressed", String(m === modality));
    b.addEventListener("click", () => { modality = m; renderChips(); renderGrid(); });
    box.insertBefore(b, toggle);
  }
}
function renderGrid() {
  const q = $("api-search").value.trim().toLowerCase(), onlyReady = $("api-only-ready").checked, sort = $("apx-sort").value;
  let list = providers.filter((p) => (!onlyReady || p.enabled) && (modality === "all" || (p.modalities || []).includes(modality))
    && (!q || p.name.toLowerCase().includes(q) || p.models.some((m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))));
  const by = { ready: (a, b) => b.enabled - a.enabled || b.freeModels - a.freeModels, models: (a, b) => b.freeModels - a.freeModels, context: (a, b) => ctxValue(b.maxContext) - ctxValue(a.maxContext), name: (a, b) => a.name.localeCompare(b.name) };
  list = [...list].sort(by[sort] || by.ready);
  $("apx-dir-count").textContent = `${list.length} of ${providers.length} providers`;
  $("api-grid").replaceChildren(...list.map((p, i) => {
    const card = el("article", "apx-card");
    const ready = usable(p);
    card.dataset.ready = String(ready);
    card.dataset.id = p.id;
    card.style.setProperty("--h", hue(p.id));
    card.style.setProperty("--i", Math.min(i, 12));
    if (p.id === $("api-provider").value) card.setAttribute("data-selected", "");
    const head = el("div", "apx-card-head");
    const logo = el("span", "apx-logo", p.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 2));
    logo.setAttribute("aria-hidden", "true");
    const title = el("div", "apx-card-title");
    title.append(el("h3", "", p.name), el("span", `apx-badge ${ready ? "ok" : ""}`, ready ? (p.keyless ? "Ready · no key" : hasKey(p) ? "Ready · your key" : "Ready") : "Needs key"));
    head.append(logo, title);
    const facts = el("dl", "apx-facts");
    for (const [k, v] of [["Free models", p.freeModels], ["Context", p.maxContext], ["Card", p.card]]) { const d = el("div"); d.append(el("dt", "", k), el("dd", "", String(v ?? "—"))); facts.append(d); }
    card.append(head, facts);
    if (p.credit) card.append(el("p", "apx-credit", p.credit));
    const tags = el("div", "apx-tags"); (p.modalities || []).slice(0, 5).forEach((m) => tags.append(el("span", "", m))); card.append(tags);
    const ul = el("ul", "apx-models"); p.models.slice(0, 3).forEach((m) => { const li = el("li"); li.append(el("code", "", m.id), el("small", "", `${m.context}${m.rateLimit ? " · " + m.rateLimit : ""}`)); ul.append(li); }); card.append(ul);
    const row = el("div", "apx-card-actions");
    const tryBtn = el("button", "apx-try", ready ? "Try in console" : "Add your key"); tryBtn.type = "button";
    tryBtn.addEventListener("click", () => {
      $("api-provider").value = p.id; fillModels();
      document.querySelector(".apx-console").scrollIntoView({ behavior: "smooth", block: "start" });
      if (usable(p)) $("api-prompt").focus({ preventScroll: true });
      else { $("apx-keyrow").hidden = false; $("api-key").focus({ preventScroll: true }); }
    });
    row.append(tryBtn);
    if (p.keyUrl) { const a = el("a", "apx-key", "Get a free key ↗"); a.href = p.keyUrl; a.target = "_blank"; a.rel = "noopener noreferrer"; row.append(a); }
    card.append(row);
    return card;
  }));
  if (!list.length) $("api-grid").append(el("p", "apx-empty", "No providers match your filters."));
}
$("api-search").addEventListener("input", renderGrid);
$("api-only-ready").addEventListener("change", renderGrid);
$("apx-sort").addEventListener("change", renderGrid);

// Skeletons while the directory loads
$("api-grid").replaceChildren(...Array.from({ length: 6 }, () => el("div", "apx-skel")));
historyReady.then(renderHistory);

let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
onAuthStateChanged(getAuth(app), async (u) => {
  if (!u || user) return;
  user = u;
  try {
    const d = await call("/providers");
    providers = d.providers; $("api-count").textContent = String(providers.length); $("api-updated").textContent = `updated ${d.updated}`;
    renderStats(); renderChips(); fillProviders(); renderGrid(); show();
  } catch (e) { $("api-grid").replaceChildren(el("p", "apx-empty", e.message)); }
});

// Show the right shortcut for the platform.
if (!/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) document.querySelector(".apx-send kbd").textContent = "Ctrl ↵";
