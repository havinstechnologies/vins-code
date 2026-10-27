// Shared bits for the Notes page (dashboard/notes/) and the Notes admin panel (dashboard/notes-admin/).
// Data: Firestore notes/{noteId} (published notes readable by any signed-in user; only admins write).
// Files: Firebase Storage notes/{noteId}/{file} (readable by signed-in users; only admins write).
import { initializeApp, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

// The notes admin is a dedicated account that is NOT a learner/front-site login.
// It signs in on /notes-admin/ with a username; the username maps to an internal email on ADMIN_DOMAIN.
// Keep in sync with isNotesAdmin() in firestore.rules and storage.rules — the rules enforce this;
// this list only decides which UI to show.
export const ADMIN_DOMAIN = "admin.codeinit.site";
export const ADMIN_EMAILS = [`notesadmin@${ADMIN_DOMAIN}`, `veera@${ADMIN_DOMAIN}`];
export const toAdminEmail = (username) => {
  const u = String(username).trim().toLowerCase();
  return u.includes("@") ? u : `${u}@${ADMIN_DOMAIN}`;
};
export const isAdminUser = (user) => Boolean(user?.email && ADMIN_EMAILS.includes(user.email.toLowerCase()));

export const LIMITS = { title: 140, body: 20000, category: 40, links: 10, files: 10, fileBytes: 50 * 1024 * 1024 };

const firebaseConfig = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
  authDomain: "codeinit-bf520.firebaseapp.com",
  projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app",
  messagingSenderId: "85108962011",
  appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
  measurementId: "G-MQR44G1QYQ",
};
export function firebaseApp() {
  try { return getApp(); } catch { return initializeApp(firebaseConfig); }
}
// The admin panel uses its own named Firebase app, so its login session is stored separately
// from the learner session: signing in or out of the admin panel never affects the learner account.
const ADMIN_APP = "ci-notes-admin";
export function adminFirebaseApp() {
  try { return getApp(ADMIN_APP); } catch { return initializeApp(firebaseConfig, ADMIN_APP); }
}
export const DB_NAME = "default";

export const h = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

export const safeHttpUrl = (value) => {
  try {
    const url = new URL(String(value).trim());
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch { return null; }
};

export function fileKind(type = "", name = "") {
  const ext = name.split(".").pop().toLowerCase();
  if (type.startsWith("image/")) return "image";
  if (type === "application/pdf" || ext === "pdf") return "pdf";
  if (type.startsWith("video/")) return "video";
  if (type.startsWith("audio/")) return "audio";
  if (["doc", "docx", "odt", "rtf"].includes(ext)) return "doc";
  if (["xls", "xlsx", "csv", "ods"].includes(ext)) return "sheet";
  if (["ppt", "pptx", "odp", "key"].includes(ext)) return "slides";
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) return "archive";
  if (["js", "ts", "py", "java", "c", "cpp", "go", "rs", "ipynb", "json", "yaml", "yml", "sh", "sql", "html", "css", "md", "txt"].includes(ext)) return "code";
  return "file";
}
export const KIND_ICON = { image: "🖼️", pdf: "📕", video: "🎬", audio: "🎧", doc: "📄", sheet: "📊", slides: "📽️", archive: "🗜️", code: "💻", file: "📎", link: "🔗" };

export const formatBytes = (bytes) => {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 ** 2).toFixed(1)} MB`;
};

export const timeAgo = (date) => {
  if (!date) return "";
  const s = Math.max(0, (Date.now() - date.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

// Plain text with clickable links. Uses text nodes only, so note content can never inject HTML.
export function renderBody(target, text) {
  target.replaceChildren();
  for (const para of String(text || "").split(/\n{2,}/)) {
    const p = h("p");
    String(para).split(/(https?:\/\/[^\s<>"']+)/g).forEach((part, i) => {
      if (i % 2) {
        const url = safeHttpUrl(part);
        if (url) { const a = h("a", "nt-inline-link", part); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; p.append(a); return; }
      }
      part.split("\n").forEach((line, j) => { if (j) p.append(document.createElement("br")); p.append(document.createTextNode(line)); });
    });
    target.append(p);
  }
}

export function noteFromDoc(snap) {
  const d = snap.data() || {};
  const toDate = (v) => (v && typeof v.toDate === "function" ? v.toDate() : null);
  return {
    id: snap.id,
    title: typeof d.title === "string" ? d.title : "Untitled",
    body: typeof d.body === "string" ? d.body : "",
    category: typeof d.category === "string" ? d.category : "",
    links: Array.isArray(d.links) ? d.links.filter((l) => safeHttpUrl(l?.url)) : [],
    files: Array.isArray(d.files) ? d.files.filter((f) => f && typeof f.url === "string" && f.url.startsWith("https://")) : [],
    pinned: d.pinned === true,
    published: d.published === true,
    createdAt: toDate(d.createdAt),
    updatedAt: toDate(d.updatedAt),
  };
}

export const sortNotes = (list) => [...list].sort((a, b) => (b.pinned - a.pinned) || ((b.updatedAt?.getTime() || 0) - (a.updatedAt?.getTime() || 0)));
