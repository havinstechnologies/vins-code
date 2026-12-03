// Vins Code CLI page: install instructions, a live demo terminal, and approving `vinscode login`.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

const API = "https://vins-code-backend.havinstechnologies.workers.dev";
const firebaseConfig = {
  apiKey: "AIzaSyAIJgNt0nogwrrZMXCikLxmxH-w5NA-eA4", authDomain: "vins-code.firebaseapp.com", projectId: "vins-code",
  storageBucket: "vins-code.firebasestorage.app", messagingSenderId: "581062302779", appId: "1:581062302779:web:c3ab1f51c0e3d04d95d01e", measurementId: "G-0DBVT391NB",
};
const $ = (id) => document.getElementById(id);
const span = (cls, text) => { const s = document.createElement("span"); if (cls) s.className = cls; s.textContent = text; return s; };

// ---------- OS tabs (pre-select Windows on Windows) ----------
const setOs = (os) => {
  document.querySelectorAll("[data-os]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.os === os)));
  document.querySelectorAll("[data-os-pane]").forEach((p) => { p.hidden = p.dataset.osPane !== os; });
};
document.querySelectorAll("[data-os]").forEach((b) => b.addEventListener("click", () => setOs(b.dataset.os)));
if (/Win/.test(navigator.platform || navigator.userAgent)) setOs("win");

document.querySelectorAll(".cli-copy").forEach((b) => b.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied ✓"; b.dataset.done = "true"; }
  catch { b.textContent = "Select it"; }
  setTimeout(() => { b.textContent = "Copy"; delete b.dataset.done; }, 1400);
}));

// ---------- demo terminal (typed once, respects reduced motion) ----------
const DEMO = [
  ["cmd", "$ vinscode login"],
  ["dim", "  Open https://vins-code.havinstechnologies.workers.dev/dashboard/cli/?code=KQTB-MXRL"],
  ["ok", "  ✔ Signed in as you@example.com"],
  ["cmd", "$ vinscode"],
  ["dim", "  Welcome to Vins Code · FULL TERMINAL ACCESS"],
  ["you", "› explain docker volumes in one line"],
  ["ai", "  Volumes keep a container's data outside its writable layer, so it"],
  ["ai", "  survives restarts and can be shared between containers."],
  ["dim", "  Vins Code database"],
  ["cmd", '$ cat app.py | vinscode ask "find the bug"'],
  ["ai", "  I'll create the project and run the tests."],
  ["cmd", "  $ npm init -y && npm test"],
  ["ok", "  completed · Vins Code database"],
];
function demo() {
  const box = $("cli-demo");
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const lines = DEMO.map(([kind, text]) => ({ kind, text }));
  if (reduce) { for (const l of lines) box.append(span(`t-${l.kind}`, l.text), "\n"); return; }
  let i = 0;
  const next = () => {
    if (i >= lines.length) { box.append(span("t-caret", "▍")); return; }
    const { kind, text } = lines[i++];
    const node = span(`t-${kind}`, "");
    box.append(node, "\n");
    if (kind === "cmd" || kind === "you") {
      let j = 0;
      const type = () => { node.textContent = text.slice(0, ++j); if (j < text.length) setTimeout(type, 28); else setTimeout(next, 380); };
      type();
    } else { node.textContent = text; setTimeout(next, kind === "ai" ? 140 : 260); }
  };
  next();
}
const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { io.disconnect(); demo(); } });
io.observe($("cli-demo"));

// ---------- approve a terminal sign-in ----------
const params = new URLSearchParams(location.search);
const normal = (v) => { const x = String(v || "").toUpperCase().replace(/[^A-Z]/g, ""); return x.length === 8 ? `${x.slice(0, 4)}-${x.slice(4)}` : null; };
let user = null;
const status = (text, kind = "") => { $("cli-approve-status").textContent = text; $("cli-approve-status").dataset.kind = kind; };
$("cli-code").addEventListener("input", (e) => {
  const raw = e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8);
  e.target.value = raw.length > 4 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw;
});
$("cli-approve-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const code = normal($("cli-code").value);
  if (!code) { status("Enter the 8-letter code from your terminal.", "error"); return; }
  if (!user) { status("Sign in to Vins Code first.", "error"); return; }
  $("cli-approve-btn").disabled = true;
  status("Approving…");
  try {
    const res = await fetch(`${API}/cli/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify({ user_code: code }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Could not approve (${res.status}).`);
    $("cli-approve").dataset.done = "true";
    status(`✔ Approved. Your terminal is signed in as ${data.email || "you"} — you can close this tab.`, "ok");
    history.replaceState(null, "", location.pathname);
  } catch (error) {
    status(error.message || "Could not approve. Try again.", "error");
    $("cli-approve-btn").disabled = false;
  }
});
const fromUrl = normal(params.get("code"));
if (fromUrl) {
  $("cli-approve").hidden = false;
  $("cli-code").value = fromUrl;
}

let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
onAuthStateChanged(getAuth(app), (u) => { user = u || null; if (fromUrl && user) $("cli-approve-btn").focus(); });
