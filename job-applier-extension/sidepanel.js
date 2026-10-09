// Code Init Job Applier — side panel: the agent loop.
// See the page -> ask the Code Init backend for ONE next action -> show it -> do it -> repeat.
const API = "https://codeinit-genai.cloudgcp08.workers.dev";
const SITE = "https://codeinit.site/dashboard/job-applier/";
const ALLOWED = /^https:\/\/(?:[a-z0-9-]+\.)*(?:linkedin\.com|naukri\.com)\//i;
const MAX_STEPS = 40;
const STEP_DELAY = 1200;
const EXAMPLES = [
  "Search Python developer jobs in Bengaluru on LinkedIn",
  "Apply to this job with Easy Apply",
  "Fill this Naukri application form from my profile",
  "Save the first 5 jobs on this page",
];

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let running = false, stopRequested = false, tabId = null, pending = null;

// ---------- storage / account ----------
const store = () => chrome.storage.local.get(["token", "profile", "profileName", "goal"]);
async function refresh() {
  const s = await store();
  $("link-box").hidden = Boolean(s.token);
  $("main").hidden = !s.token;
  $("unlink").hidden = !s.token;
  if (s.profile && !$("profile").value) $("profile").value = s.profile;
  $("profile-name").textContent = s.profileName ? `(${s.profileName})` : "";
  if (s.goal && !$("goal").value) $("goal").value = s.goal;
  if (s.token) loadQuota(s.token);
  updateSite();
}
async function api(path, { method = "GET", body } = {}) {
  const { token } = await store();
  let res;
  try { res = await fetch(`${API}${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error("Couldn't reach Code Init. Check your connection."); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data.needsLink) { await chrome.storage.local.remove("token"); refresh(); }
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  if (typeof data.left === "number") $("quota").textContent = `${data.left} steps left today`;
  return data;
}
async function loadQuota() { try { const q = await api("/jobs/info"); $("quota").textContent = `${q.left}/${q.dailyLimit} steps left today`; } catch {} }

// ---------- page ----------
async function activeTab() { const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); return t; }
async function updateSite() {
  const t = await activeTab().catch(() => null);
  const ok = t && ALLOWED.test(t.url || "");
  $("site-state").dataset.ok = String(Boolean(ok));
  $("site-state").textContent = ok ? `✓ Ready on ${new URL(t.url).hostname}` : "Open a LinkedIn or Naukri page in this tab to start.";
  if (!running) $("start").disabled = !ok;
}
chrome.tabs.onActivated.addListener(updateSite);
chrome.tabs.onUpdated.addListener((_id, info) => { if (info.url || info.status === "complete") updateSite(); });

async function send(msg, tries = 20) {
  for (let i = 0; i < tries; i++) {
    try { const r = await chrome.tabs.sendMessage(tabId, msg); if (r) return r; } catch {}
    if (stopRequested) throw new Error("stopped");
    await sleep(500);   // page loading / navigating
  }
  throw new Error("The page isn't responding. Reload it and try again.");
}
async function screenshot() {
  try {
    const t = await chrome.tabs.get(tabId);
    if (!t.active) return undefined;
    return await chrome.tabs.captureVisibleTab(t.windowId, { format: "jpeg", quality: 55 });
  } catch { return undefined; }   // not allowed on this page: the element list is enough
}

// ---------- log ----------
function log(title, detail = "", kind = "step") {
  const li = document.createElement("li");
  li.dataset.kind = kind;
  const b = document.createElement("b"); b.textContent = title;
  li.append(b);
  if (detail) { const s = document.createElement("span"); s.textContent = detail; li.append(s); }
  $("log").prepend(li);
}
const describe = (a, label) => ({
  click: `Click “${label || `#${a.id}`}”`, type: `Type “${String(a.text).slice(0, 60)}”${label ? ` into “${label}”` : ""}`,
  select: `Choose “${a.text}”${label ? ` in “${label}”` : ""}`, scroll: `Scroll ${a.direction}`, wait: "Wait for the page",
  navigate: `Open ${a.text}`,
}[a.action] || a.action);

// ---------- confirm / ask ----------
function waitFor(panel, setup) {
  return new Promise((resolve) => { pending = resolve; setup(); $(panel).hidden = false; $(panel).querySelector("button, input").focus(); })
    .finally(() => { $(panel).hidden = true; pending = null; });
}
$("allow").onclick = () => pending?.("allow");
$("skip").onclick = () => pending?.("skip");
$("deny").onclick = () => pending?.("stop");
$("ask-form").onsubmit = (e) => { e.preventDefault(); pending?.($("ask-input").value.trim() || "(user handled it on the page)"); };

// ---------- the loop ----------
async function run(goal) {
  const t = await activeTab();
  if (!t || !ALLOWED.test(t.url || "")) { log("Can't start", "Open a LinkedIn or Naukri page first.", "error"); return; }
  tabId = t.id; running = true; stopRequested = false;
  $("start").disabled = true; $("stop").disabled = false; $("log").replaceChildren();
  const profile = $("profile").value.trim();
  chrome.storage.local.set({ goal, profile });
  const history = [];
  log("Started", goal);
  try {
    for (let step = 1; step <= MAX_STEPS && !stopRequested; step++) {
      const page = await send({ type: "snapshot" });
      if (!ALLOWED.test(page.url)) { log("Stopped", "The tab left LinkedIn / Naukri.", "error"); break; }
      const a = await api("/jobs/step", { method: "POST", body: { goal, profile: profile || undefined, url: page.url, title: page.title, elements: page.elements, screenshot: await screenshot(), history } });
      if (stopRequested) break;
      if (a.action === "done") { log("✓ Done", a.message || a.reason, "done"); break; }
      if (a.action === "ask") {
        log("Needs you", a.message);
        const answer = await waitFor("ask", () => { $("ask-text").textContent = a.message; $("ask-input").value = ""; });
        history.push({ action: "asked the user", result: `user said: ${answer}` });
        continue;
      }
      const label = a.id ? (await send({ type: "describe", id: a.id }, 2).catch(() => null))?.text : "";
      const what = describe(a, label);
      if (a.needsConfirm) {
        const choice = await waitFor("confirm", () => { $("confirm-text").textContent = `${what}. ${a.reason || ""}`; });
        if (choice === "stop") { log("Stopped", "You stopped before this step."); break; }
        if (choice === "skip") { log("Skipped", what); history.push({ action: what, result: "user said NO, do not do this" }); continue; }
      }
      log(`Step ${step}: ${what}`, a.reason);
      const r = await send({ type: "act", action: a });
      history.push({ action: what, result: r.ok ? "ok" : `failed: ${r.error}` });
      if (!r.ok) log("That didn't work", r.error, "error");
      await sleep(r.navigating ? 2500 : STEP_DELAY);
    }
    if (history.length >= MAX_STEPS) log("Paused", `Stopped after ${MAX_STEPS} steps. Press Start to continue.`);
  } catch (e) {
    if (e.message !== "stopped") log("Error", e.message, "error");
  } finally {
    running = false; $("stop").disabled = true;
    chrome.tabs.sendMessage(tabId, { type: "hide" }).catch(() => {});
    if (stopRequested) log("Stopped", "You stopped the agent.");
    updateSite();
  }
}

$("task-form").onsubmit = (e) => { e.preventDefault(); const g = $("goal").value.trim(); if (g && !running) run(g); else $("goal").focus(); };
$("stop").onclick = () => { stopRequested = true; pending?.("stop"); };
$("open-site").onclick = () => chrome.tabs.create({ url: SITE });
$("unlink").onclick = async () => { try { await api("/jobs/unlink", { method: "POST" }); } catch {} await chrome.storage.local.remove(["token", "email"]); refresh(); };
$("profile").onchange = () => chrome.storage.local.set({ profile: $("profile").value.trim() });
for (const ex of EXAMPLES) { const b = document.createElement("button"); b.type = "button"; b.textContent = ex; b.onclick = () => { $("goal").value = ex; $("goal").focus(); }; $("examples").append(b); }
chrome.storage.onChanged.addListener((c) => { if (c.token || c.profile) { if (c.profile) $("profile").value = c.profile.newValue || ""; refresh(); } });
refresh();
