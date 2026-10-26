// Notes page for learners: shows every published note from the admin, live, with search, categories,
// and attachments (images preview inline; PDFs, docs and other files open or download).
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, collection, query, where, onSnapshot } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import {
  firebaseApp, DB_NAME, h, fileKind, KIND_ICON, formatBytes, timeAgo, renderBody, noteFromDoc, sortNotes,
} from "./notes-shared.js";

const $ = (id) => document.getElementById(id);
const els = { grid: $("nt-grid"), search: $("nt-search"), cats: $("nt-cats"), count: $("nt-count"), dialog: $("nt-dialog") };
const NEW_MS = 3 * 86400000;
let notes = [];
let category = "All";
let search = "";
const seen = new Set(JSON.parse(localStorage.getItem("ci-notes-seen") || "[]"));

function attachmentList(note, { preview = false } = {}) {
  const list = h("ul", "nt-files");
  for (const file of note.files) {
    const kind = fileKind(file.type, file.name);
    const li = h("li", `nt-file nt-file-${kind}`);
    if (preview && kind === "image") {
      // The preview opens the file too (the name row below stays the keyboard/screen-reader link).
      const open = h("a", "nt-file-preview");
      open.href = file.url; open.target = "_blank"; open.rel = "noopener noreferrer";
      open.tabIndex = -1; open.setAttribute("aria-hidden", "true");
      const img = document.createElement("img");
      img.src = file.url; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
      open.append(img);
      li.append(open);
    }
    const a = h("a", "nt-file-link");
    a.href = file.url; a.target = "_blank"; a.rel = "noopener noreferrer";
    a.append(h("span", "nt-file-icon", KIND_ICON[kind]), h("span", "nt-file-name", file.name || "File"));
    if (file.size) a.append(h("small", "", formatBytes(file.size)));
    li.append(a);
    list.append(li);
  }
  for (const link of note.links) {
    const li = h("li", "nt-file nt-file-link-item");
    const a = h("a", "nt-file-link");
    a.href = link.url; a.target = "_blank"; a.rel = "noopener noreferrer";
    a.append(h("span", "nt-file-icon", KIND_ICON.link), h("span", "nt-file-name", link.label || new URL(link.url).hostname));
    li.append(a);
    list.append(li);
  }
  return list;
}

function openNote(note) {
  const d = els.dialog;
  d.querySelector(".nt-d-cat").textContent = note.category || "Note";
  d.querySelector(".nt-d-title").textContent = note.title;
  d.querySelector(".nt-d-meta").textContent = `Updated ${timeAgo(note.updatedAt)}`;
  renderBody(d.querySelector(".nt-d-body"), note.body);
  const files = d.querySelector(".nt-d-files");
  files.replaceChildren();
  if (note.files.length || note.links.length) files.append(h("h3", "", "Attachments"), attachmentList(note, { preview: true }));
  seen.add(note.id);
  localStorage.setItem("ci-notes-seen", JSON.stringify([...seen].slice(-300)));
  d.showModal();
  render();
}

function card(note, i) {
  const art = h("article", "nt-card");
  art.style.setProperty("--i", Math.min(i, 12));
  if (note.pinned) art.dataset.pinned = "true";
  const isNew = note.updatedAt && Date.now() - note.updatedAt.getTime() < NEW_MS && !seen.has(note.id);
  const top = h("div", "nt-card-top");
  top.append(h("span", "nt-chip", note.category || "Note"));
  if (note.pinned) top.append(h("span", "nt-pin", "📌 Pinned"));
  if (isNew) top.append(h("span", "nt-new", "New"));
  const btn = h("button", "nt-card-open");
  btn.type = "button";
  btn.append(h("h3", "", note.title));
  btn.addEventListener("click", () => openNote(note));
  const excerpt = h("p", "nt-excerpt", note.body.replace(/\s+/g, " ").slice(0, 180) + (note.body.length > 180 ? "…" : ""));
  const foot = h("div", "nt-card-foot");
  const kinds = [...new Set(note.files.map((f) => fileKind(f.type, f.name)))];
  const badges = h("span", "nt-kinds");
  kinds.slice(0, 4).forEach((k) => badges.append(h("span", "", KIND_ICON[k])));
  if (note.links.length) badges.append(h("span", "", KIND_ICON.link));
  const total = note.files.length + note.links.length;
  if (total) badges.append(h("small", "", `${total} attachment${total > 1 ? "s" : ""}`));
  foot.append(badges, h("small", "nt-when", timeAgo(note.updatedAt)));
  art.append(top, btn, excerpt, foot);
  return art;
}

function render() {
  const cats = ["All", ...[...new Set(notes.map((n) => n.category).filter(Boolean))].sort()];
  if (!cats.includes(category)) category = "All";
  els.cats.replaceChildren(...cats.map((c) => {
    const b = h("button", "", c);
    b.type = "button";
    b.setAttribute("aria-pressed", String(c === category));
    b.addEventListener("click", () => { category = c; render(); });
    return b;
  }));
  const view = sortNotes(notes).filter((n) => (category === "All" || n.category === category)
    && (!search || `${n.title} ${n.body} ${n.category} ${n.files.map((f) => f.name).join(" ")}`.toLowerCase().includes(search)));
  els.count.textContent = `${notes.length} note${notes.length === 1 ? "" : "s"}`;
  if (!view.length) {
    const empty = h("div", "nt-empty");
    empty.append(h("span", "", "🗒️"), h("strong", "", notes.length ? "No notes match your search." : "No notes yet"),
      h("p", "", notes.length ? "Try another word or category." : "Your mentors' notes, PDFs and files will appear here as soon as they're shared."));
    els.grid.replaceChildren(empty);
    return;
  }
  els.grid.replaceChildren(...view.map(card));
}

els.search.addEventListener("input", (e) => { search = e.target.value.trim().toLowerCase(); render(); });
els.dialog.querySelector(".nt-d-close").addEventListener("click", () => els.dialog.close());
els.dialog.addEventListener("click", (e) => { if (e.target === els.dialog) els.dialog.close(); });

const app = firebaseApp();
const db = getFirestore(app, DB_NAME);
let unsub = null;
onAuthStateChanged(getAuth(app), (user) => {
  if (!user || unsub) return;
  // The where() filter is required: rules only let learners read published notes.
  unsub = onSnapshot(query(collection(db, "notes"), where("published", "==", true)), (snap) => {
    notes = snap.docs.map(noteFromDoc);
    render();
  }, (error) => {
    console.error(error);
    els.grid.replaceChildren(h("div", "nt-empty", "Could not load notes. Refresh to try again."));
  });
});
