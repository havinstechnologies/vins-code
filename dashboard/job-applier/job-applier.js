// Job Applier page: install the Chrome extension, then connect it to this Code Init account.
// Chrome only allows one-click installs from the Chrome Web Store. Until the extension is
// published there, the button downloads the zip and shows the 4 install steps.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

// After publishing on the Chrome Web Store, paste the listing URL here (one-click "Add to Chrome").
const STORE_URL = "";
const EXTENSION_ID = "lfbhifanemiohahpkeebdffjbiimgflo";
const ZIP_URL = "./code-init-job-applier.zip";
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
const isChrome = Boolean(window.chrome) && /Chrome|Chromium|Edg/.test(navigator.userAgent) && !/Firefox|FxiOS/.test(navigator.userAgent);
let user = null;
let resumes = [];

// ---------- talk to the extension ----------
function toExtension(msg) {
  return new Promise((resolve) => {
    if (!window.chrome?.runtime?.sendMessage) return resolve(null);
    try {
      chrome.runtime.sendMessage(EXTENSION_ID, msg, (res) => resolve(chrome.runtime.lastError ? null : res || null));
    } catch { resolve(null); }
  });
}

function show(state) {
  document.body.dataset.ja = state;   // "not-chrome" | "install" | "connect" | "connected"
  $("ja-install").hidden = state !== "install" && state !== "not-chrome";
  $("ja-connect").hidden = state !== "connect" && state !== "connected";
  $("ja-not-chrome").hidden = state !== "not-chrome";
  $("ja-add").hidden = state === "not-chrome";
  $("ja-connected").hidden = state !== "connected";
  $("ja-connect-btn").textContent = state === "connected" ? "Update profile in extension" : "Connect extension";
}

async function detect() {
  if (!isChrome) { show("not-chrome"); return; }
  const ping = await toExtension({ type: "ping" });
  if (!ping?.ok) { show("install"); return; }
  $("ja-version").textContent = `v${ping.version}`;
  show(ping.linked ? "connected" : "connect");
  if (ping.profileName) $("ja-linked-resume").textContent = ping.profileName;
}

// ---------- install ----------
$("ja-add").addEventListener("click", () => {
  if (STORE_URL) { window.open(STORE_URL, "_blank", "noopener"); return; }
  const a = document.createElement("a"); a.href = ZIP_URL; a.download = "code-init-job-applier.zip"; a.click();
  $("ja-steps").hidden = false;
  $("ja-steps").scrollIntoView({ behavior: "smooth", block: "nearest" });
  $("ja-steps-title").focus({ preventScroll: true });
});
$("ja-copy-url").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText("chrome://extensions"); $("ja-copy-url").textContent = "Copied ✓"; }
  catch { $("ja-copy-url").textContent = "Type it in the address bar"; }
  setTimeout(() => { $("ja-copy-url").textContent = "Copy"; }, 1600);
});
// Re-check after installing (the user comes back to this tab).
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && user) detect(); });
$("ja-recheck").addEventListener("click", detect);

// ---------- resume -> plain-text profile ----------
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
  const sel = $("ja-resume");
  sel.replaceChildren();
  if (!resumes.length) {
    const o = document.createElement("option"); o.value = ""; o.textContent = "No resumes yet — create one in AI Resume Builder"; sel.append(o);
  } else resumes.forEach((r) => { const o = document.createElement("option"); o.value = r.id; o.textContent = r.title; sel.append(o); });
  sel.dispatchEvent(new Event("change"));
}
$("ja-resume").addEventListener("change", () => {
  const r = resumes.find((x) => x.id === $("ja-resume").value);
  $("ja-profile").value = r ? resumeToText(r.data) : $("ja-profile").value;
});

// ---------- connect ----------
$("ja-connect-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("ja-connect-btn"), msg = $("ja-msg");
  btn.disabled = true; msg.dataset.bad = "false"; msg.textContent = "Connecting…";
  try {
    const res = await fetch(`${API}/jobs/link`, { method: "POST", headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
    const r = resumes.find((x) => x.id === $("ja-resume").value);
    const ok = await toExtension({ type: "link", token: data.token, email: user.email, profile: $("ja-profile").value.trim(), profileName: r?.title || "My profile" });
    if (!ok?.ok) throw new Error("The extension didn't answer. Make sure it is installed and turned on, then try again.");
    msg.textContent = "✓ Connected. Open LinkedIn or Naukri and click the Code Init icon in Chrome's toolbar.";
    show("connected");
    $("ja-linked-resume").textContent = r?.title || "My profile";
  } catch (err) { msg.dataset.bad = "true"; msg.textContent = err.message; }
  finally { btn.disabled = false; }
});
$("ja-disconnect").addEventListener("click", async () => { await toExtension({ type: "unlink" }); $("ja-msg").textContent = "Disconnected."; detect(); });

let app;
try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
onAuthStateChanged(getAuth(app), (u) => {
  if (!u || user) return;   // signed-out users are sent to login by dashboard.js
  user = u;
  detect();
  loadResumes();
});
