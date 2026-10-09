// API's page: free LLM API directory + live playground. Talks to the freellm-codeinti Worker with the
// user's Firebase login. Provider keys are Cloudflare secrets; access is 4 hours per user per day.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

const API = "https://freellm-codeinti.cloudgcp08.workers.dev";
const firebaseConfig = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw", authDomain: "codeinit-bf520.firebaseapp.com", projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app", messagingSenderId: "85108962011", appId: "1:85108962011:web:f780a2207ee5db2d8812fe", measurementId: "G-MQR44G1QYQ",
};
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

let user = null, providers = [], win = null, tab = "answer", last = null, timer = null;

async function call(path, body) {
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

// ---------- 4-hour access window ----------
const fmt = (ms) => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
function setWindow(w) { win = w; renderWindow(); }
function renderWindow() {
  const box = $("api-window");
  if (!win) { box.textContent = ""; return; }
  const resets = new Date(win.resetsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (win.expired) { box.dataset.state = "expired"; box.textContent = `⏰ Your ${win.hours} hours of API access for today are over. Access comes back at ${resets} (midnight UTC).`; $("api-send").disabled = true; return; }
  if (win.active) {
    const left = Math.max(0, win.endsAt - Date.now());
    box.dataset.state = left < 15 * 60000 ? "low" : "active";
    box.textContent = `⏳ API access: ${fmt(left)} left today (of ${win.hours} hours).`;
    if (left <= 0) { win.expired = true; win.active = false; renderWindow(); }
    return;
  }
  box.dataset.state = "idle";
  box.textContent = `🕓 You get ${win.hours} hours of API access per day. The clock starts with your first request.`;
}
setInterval(() => { if (win?.active) renderWindow(); }, 30000);

// ---------- playground ----------
const current = () => providers.find((p) => p.id === $("api-provider").value);
function fillProviders() {
  const sel = $("api-provider"); sel.replaceChildren();
  const ready = providers.filter((p) => p.enabled), rest = providers.filter((p) => !p.enabled);
  const group = (label, list) => { const g = el("optgroup"); g.label = label; list.forEach((p) => { const o = el("option", "", p.name + (p.enabled ? "" : " — needs key")); o.value = p.id; g.append(o); }); return g; };
  if (ready.length) sel.append(group("✅ Ready to try", ready));
  if (rest.length) sel.append(group("🔑 Needs an API key", rest));
  sel.value = (ready.find((p) => p.id === "cloudflare-workers-ai") || ready[0] || providers[0])?.id || "";
  fillModels();
}
function fillModels() {
  const p = current(); if (!p) return;
  const dl = $("api-models"); dl.replaceChildren(...p.models.map((m) => { const o = el("option"); o.value = m.id; o.label = `${m.name} · ${m.context}${m.rateLimit ? " · " + m.rateLimit : ""}`; return o; }));
  $("api-model").value = p.models[0]?.id || "";
  $("api-note").textContent = p.enabled ? `${p.name} · ${p.keyless ? "no key needed" : "key stored on the server"}` : `${p.name} needs an API key (admin: add Cloudflare secret ${p.secretName}).`;
  $("api-note").dataset.bad = String(!p.enabled);
  $("api-send").disabled = !p.enabled || Boolean(win?.expired);
  if (last === null) show();
}
$("api-provider").addEventListener("change", fillModels);

function payload() {
  const messages = [];
  if ($("api-system").value.trim()) messages.push({ role: "system", content: $("api-system").value.trim() });
  messages.push({ role: "user", content: $("api-prompt").value.trim() });
  return { model: $("api-model").value.trim(), messages, max_tokens: Number($("api-max").value) || 256, temperature: Number($("api-temp").value) };
}
function snippet(kind) {
  const p = current(); if (!p) return "";
  const body = payload();
  const base = p.binding ? `https://api.cloudflare.com/client/v4/accounts/YOUR_ACCOUNT_ID/ai/v1` : p.baseUrl;
  const keyVar = p.keyless && !p.binding ? null : (p.binding ? "CLOUDFLARE_API_TOKEN" : p.secretName);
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
  return `curl ${base}/chat/completions \\
  -H "Content-Type: application/json" \\${keyVar ? `\n  -H "Authorization: Bearer $${keyVar}" \\` : ""}
  -d '${JSON.stringify(body).replace(/'/g, "'\\''")}'`;
}
function show() {
  document.querySelectorAll("[data-out]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.out === tab)));
  let text;
  if (tab === "python" || tab === "curl") text = snippet(tab);
  else if (!last) text = tab === "request" ? JSON.stringify(payload(), null, 2) : "Send a request to see the answer.";
  else if (tab === "answer") text = last.response?.choices?.[0]?.message?.content ?? last.response?.error?.message ?? "(no text in the response — see Response JSON)";
  else if (tab === "response") text = JSON.stringify(last.response, null, 2);
  else text = `POST ${last.endpoint}\n\n${JSON.stringify(last.request, null, 2)}`;
  $("api-pre").firstElementChild.textContent = text;
}
document.querySelectorAll("[data-out]").forEach((b) => b.addEventListener("click", () => { tab = b.dataset.out; show(); }));
["api-model", "api-max", "api-temp", "api-system", "api-prompt"].forEach((id) => $(id).addEventListener("input", () => { if (tab === "python" || tab === "curl" || (!last && tab === "request")) show(); }));
$("api-copy").addEventListener("click", () => navigator.clipboard?.writeText($("api-pre").innerText).then(() => { $("api-copy").textContent = "Copied ✓"; setTimeout(() => ($("api-copy").textContent = "Copy"), 1200); }));

$("api-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const p = current();
  if (!p?.enabled || !$("api-prompt").value.trim() || !$("api-model").value.trim()) return;
  $("api-send").disabled = true; $("api-meta").textContent = "Sending…"; $("api-meta").dataset.status = "";
  try {
    last = await call("/chat", { provider: p.id, ...payload() });
    const ok = last.status >= 200 && last.status < 300;
    $("api-meta").dataset.status = ok ? "ok" : "bad";
    $("api-meta").textContent = `HTTP ${last.status} · ${last.ms} ms · ${p.name} · ${last.left} requests left today`;
    tab = ok ? "answer" : "response";
  } catch (err) {
    last = { response: { error: { message: err.message } }, status: 0, ms: 0, request: payload(), endpoint: "-" };
    $("api-meta").dataset.status = "bad"; $("api-meta").textContent = err.message; tab = "answer";
  } finally { $("api-send").disabled = !current()?.enabled || Boolean(win?.expired); show(); }
});

// ---------- directory ----------
function renderGrid() {
  const q = $("api-search").value.trim().toLowerCase(), onlyReady = $("api-only-ready").checked;
  const list = providers.filter((p) => (!onlyReady || p.enabled) && (!q || p.name.toLowerCase().includes(q) || p.models.some((m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))));
  $("api-grid").replaceChildren(...list.map((p) => {
    const card = el("article", "api-card"); card.dataset.ready = String(p.enabled);
    const head = el("div", "api-card-head"); head.append(el("h3", "", p.name), el("span", "api-badge", p.enabled ? (p.keyless ? "Ready · no key" : "Ready") : "Needs key"));
    card.append(head, el("p", "api-facts", `${p.freeModels} free models · ${p.maxContext} context · card: ${p.card}${p.credit ? ` · ${p.credit}` : ""}`));
    if (p.note) card.append(el("p", "api-facts api-pnote", p.note));
    const tags = el("div", "pill-row"); p.modalities.slice(0, 6).forEach((m) => tags.append(el("span", "", m))); card.append(tags);
    const ul = el("ul", "api-models"); p.models.slice(0, 3).forEach((m) => { const li = el("li"); li.append(el("code", "", m.id), el("small", "", ` ${m.context}${m.rateLimit ? " · " + m.rateLimit : ""}`)); ul.append(li); }); card.append(ul);
    const row = el("div", "api-card-actions");
    const tryBtn = el("button", "lab-tool", "Try it ↑"); tryBtn.type = "button"; tryBtn.disabled = !p.enabled;
    tryBtn.addEventListener("click", () => { $("api-provider").value = p.id; fillModels(); $("api-form").scrollIntoView({ behavior: "smooth", block: "start" }); $("api-prompt").focus({ preventScroll: true }); });
    row.append(tryBtn);
    if (p.keyUrl) { const a = el("a", "api-key-link", "Get a free key ↗"); a.href = p.keyUrl; a.target = "_blank"; a.rel = "noopener noreferrer"; row.append(a); }
    card.append(row);
    return card;
  }));
  if (!list.length) $("api-grid").append(el("p", "api-note", "No providers match."));
}
$("api-search").addEventListener("input", renderGrid);
$("api-only-ready").addEventListener("change", renderGrid);

let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
onAuthStateChanged(getAuth(app), async (u) => {
  if (!u || user) return;
  user = u;
  try {
    const d = await call("/providers");
    providers = d.providers; $("api-count").textContent = String(providers.length); $("api-updated").textContent = `updated ${d.updated}`;
    fillProviders(); renderGrid(); show();
  } catch (e) { $("api-grid").replaceChildren(el("p", "api-note", e.message)); }
});
