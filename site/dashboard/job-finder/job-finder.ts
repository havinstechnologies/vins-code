// Job Finder page — AI job tools with no extension needed. Signed-in Code Init users only.
// Resume comes from the account; the job is pasted. Calls the jobfinder-codeinti Worker with the
// Firebase login token; the Worker runs the AI (via the gemini-web2api proxy).
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const API = "https://jobfinder-codeinti.cloudgcp08.workers.dev";
const firebaseConfig = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
  authDomain: "codeinit-bf520.firebaseapp.com",
  projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app",
  messagingSenderId: "85108962011",
  appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
  measurementId: "G-MQR44G1QYQ",
};

const $ = (id) => document.getElementById(id);
const el = (tag, cls?, text?) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
let user = null, resumes = [], busy = false;

const strip = (s) => String(s).replace(/<\/(li|p|div|h\d)>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
const SKIP = /^(id|photo|avatar|color|themeColor|fontFamily|fontSize|template|templateId|visible|icon|githubKey|lineHeight|spacing|config|globalSettings|menuSections|updatedAt|createdAt)$/i;
function resumeToText(r) {
  const out = [];
  const walk = (v, key, depth) => {
    if (depth > 6 || v == null || (key && SKIP.test(key))) return;
    if (typeof v === "string") { const t = strip(v); if (t && t.length < 4000 && !/^(#|rgb|data:|https?:\/\/\S+\.(png|jpe?g|svg))/i.test(t)) out.push(key && !/^\d+$/.test(key) ? `${key}: ${t}` : t); return; }
    if (typeof v === "number" || typeof v === "boolean") return;
    if (Array.isArray(v)) { v.forEach((x) => walk(x, "", depth + 1)); return; }
    if (typeof v === "object") { if (v.visible === false) return; for (const [k, x] of Object.entries(v)) walk(x, k, depth + 1); }
  };
  walk(r, "", 0);
  return out.join("\n").slice(0, 20000);
}
async function loadResumes() {
  try {
    const snap = await getDocs(collection(getFirestore(getApp(), "default"), "users", user.uid, "resumes"));
    resumes = snap.docs.map((d) => { let data = {}; try { data = JSON.parse(d.data().data); } catch {} return { id: d.id, title: d.data().title || "Resume", data }; });
  } catch { resumes = []; }
  const sel = $("jf-resume"); sel.replaceChildren();
  if (!resumes.length) { const o = el("option", "", "No resumes yet — create one in AI Resume Builder"); o.value = ""; sel.append(o); $("jf-profile").value = ""; return; }
  resumes.forEach((r) => { const o = el("option", "", r.title); o.value = r.id; sel.append(o); });
  sel.onchange = () => { const r = resumes.find((x) => x.id === sel.value); if (r) $("jf-profile").value = resumeToText(r.data); };
  (sel.onchange as () => void)();
}

async function api(path, body) {
  const res = await fetch(`${API}${path}`, { method: "POST", headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (typeof data.left === "number") $("jf-quota").textContent = `${data.left} AI runs left today`;
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}
const resume = () => $("jf-profile").value.trim();
const job = () => $("jf-job").value.trim();
function out(nodes) { const box = $("jf-result"); box.replaceChildren(...(Array.isArray(nodes) ? nodes : [nodes])); }
function loading(msg) { out(el("p", "jf-hint", msg)); }
function errorOut(msg) { const p = el("p", "jf-error", msg); p.setAttribute("role", "alert"); out(p); }
const list = (title, items) => { const b = el("div"); if (!items?.length) return b; b.append(el("h3", "", title)); const ul = el("ul"); items.forEach((x) => ul.append(el("li", "", x))); b.append(ul); return b; };
const pills = (items) => { const row = el("div", "pill-row"); (items || []).forEach((x) => row.append(el("span", "", x))); return row; };
function copyRow(getText) { const b = el("button", "lab-tool", "Copy"); b.type = "button"; b.onclick = () => navigator.clipboard?.writeText(getText()).then(() => { b.textContent = "Copied ✓"; setTimeout(() => (b.textContent = "Copy"), 1200); }); return b; }
const setBusy = (on) => { busy = on; ["jf-match", "jf-cover", "jf-find"].forEach((id) => ($(id).disabled = on)); };
function needResume() { if (!resume()) { errorOut("Pick a resume first (or create one in AI Resume Builder)."); return false; } return true; }
function needJob() { if (!job()) { errorOut("Paste the job description first."); return false; } return true; }

$("jf-match").onclick = async () => {
  if (busy || !needResume() || !needJob()) return;
  setBusy(true); loading("Comparing the job to your resume…");
  try {
    const d = await api("/jobs/match", { resume: resume(), job: job() });
    const ring = el("div", "score-ring"); ring.append(el("b", "", `${d.score}`), el("span", "", "/100"), el("span", "verdict", d.verdict));
    const nodes = [ring];
    if (d.summary) nodes.push(el("p", "", d.summary));
    nodes.push(list("Strengths", d.strengths), list("Gaps", d.gaps));
    if (d.missingKeywords?.length) { nodes.push(el("h3", "", "Missing keywords")); nodes.push(pills(d.missingKeywords)); }
    out(nodes);
  } catch (e) { errorOut(e.message); } finally { setBusy(false); }
};
$("jf-cover").onclick = async () => {
  if (busy || !needResume() || !needJob()) return;
  $("jf-cover-opts").hidden = false;
  setBusy(true); loading("Writing from your resume and this job…");
  try {
    const d = await api("/jobs/cover", { resume: resume(), job: job(), kind: $("jf-kind").value, tone: $("jf-tone").value, question: $("jf-question").value.trim() });
    const txt = el("div", "gx-text jf-letter", d.text);
    out([txt, copyRow(() => d.text)]);
  } catch (e) { errorOut(e.message); } finally { setBusy(false); }
};
$("jf-find").onclick = async () => {
  if (busy || !needResume()) return;
  setBusy(true); loading("Building a job search from your resume…");
  try {
    const d = await api("/jobs/find", { resume: resume(), site: "linkedin" });
    const nodes = [];
    if (d.note) nodes.push(el("p", "", d.note));
    nodes.push(el("h3", "", "Suggested titles"), pills(d.titles));
    nodes.push(el("h3", "", "Keywords"), pills(d.keywords));
    if (d.locations?.length) nodes.push(el("h3", "", "Locations"), pills(d.locations));
    nodes.push(el("h3", "", "Search box text"), el("div", "gx-text", d.query), copyRow(() => d.query));
    const row = el("div", "jf-actions");
    const li = el("a", "lab-tool", "Search on LinkedIn ↗"); li.href = `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(d.query || d.titles?.join(" ") || "")}`; li.target = "_blank"; li.rel = "noopener";
    const nk = el("a", "lab-tool", "Search on Naukri ↗"); nk.href = `https://www.naukri.com/${encodeURIComponent((d.query || d.titles?.[0] || "jobs").toLowerCase().replace(/\s+/g, "-"))}-jobs`; nk.target = "_blank"; nk.rel = "noopener";
    row.append(li, nk); nodes.push(row);
    out(nodes);
  } catch (e) { errorOut(e.message); } finally { setBusy(false); }
};
$("jf-kind").onchange = () => { $("jf-question").hidden = $("jf-kind").value !== "answer"; };

let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
onAuthStateChanged(getAuth(app), (u) => { if (!u || user) return; user = u; loadResumes(); });
