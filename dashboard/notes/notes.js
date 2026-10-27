// Notes page for learners: shows every published note from the admin, live, with search, categories,
// and attachments, which open in a viewer inside the note (images, PDFs, video, audio, Office files).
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

// ---------- in-page file viewer ----------
const OFFICE = new Set(["doc", "sheet", "slides"]);
// PDFs are drawn with PDF.js (phones can't show a PDF inside a page); loaded only when a PDF is opened.
const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174";
let pdfjs = null, openPdf = null;
function loadPdfJs() {
  pdfjs ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `${PDFJS}/pdf.min.js`;
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS}/pdf.worker.min.js`; resolve(window.pdfjsLib); };
    s.onerror = () => { pdfjs = null; reject(new Error("PDF.js did not load")); };
    document.head.append(s);
  });
  return pdfjs;
}

async function renderPdf(box, url) {
  box.replaceChildren(h("p", "nt-viewer-loading", "Opening PDF…"));
  try {
    const lib = await loadPdfJs();
    const doc = await lib.getDocument({ url }).promise;
    if (!box.isConnected) { doc.destroy(); return; }
    openPdf = doc;
    const pages = h("div", "nt-pdf-pages");
    box.replaceChildren(pages);
    const first = (await doc.getPage(1)).getViewport({ scale: 1 });
    // Each page gets its slot at once (so scrolling is smooth) and is drawn when it comes near the screen.
    const draw = async (slot) => {
      const page = await doc.getPage(Number(slot.dataset.n));
      const base = page.getViewport({ scale: 1 });
      const scale = (slot.clientWidth * Math.min(window.devicePixelRatio || 1, 2)) / base.width;
      const vp = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
      await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
      slot.style.aspectRatio = `${base.width} / ${base.height}`;
      slot.replaceChildren(canvas);
    };
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { seen.unobserve(e.target); draw(e.target).catch(() => {}); }
    }, { root: pages, rootMargin: "800px 0px" });
    for (let n = 1; n <= doc.numPages; n++) {
      const slot = h("div", "nt-pdf-page");
      slot.dataset.n = n;
      slot.style.aspectRatio = `${first.width} / ${first.height}`;
      slot.setAttribute("aria-label", `Page ${n} of ${doc.numPages}`);
      pages.append(slot);
      seen.observe(slot);
    }
  } catch (error) {
    console.warn("[notes] PDF viewer:", error);
    if (!box.isConnected) return;
    const frame = document.createElement("iframe");   // the browser's own PDF viewer, where it has one
    frame.src = `${url}#view=FitH`; frame.title = "PDF";
    box.replaceChildren(frame);
  }
}
const viewable = (kind, file) => ["image", "pdf", "video", "audio"].includes(kind) || OFFICE.has(kind) || /^text\/|json$/.test(file.type || "");

function fileViewer(file) {
  const kind = fileKind(file.type, file.name);
  const ext = (file.name || "").split(".").pop().toLowerCase();
  let media;
  if (kind === "image") { media = document.createElement("img"); media.alt = file.name || "Image"; }
  else if (kind === "video" || kind === "audio") { media = document.createElement(kind); media.controls = true; media.preload = "metadata"; }
  else if (OFFICE.has(kind) && !["csv", "odt", "ods", "odp", "rtf", "key"].includes(ext)) {
    // Word / Excel / PowerPoint: Microsoft's free web viewer renders them from the file's link.
    media = document.createElement("iframe");
    media.src = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(file.url)}`;
  } else if (/^text\/|json$/.test(file.type || "") || ext === "csv") {
    media = document.createElement("iframe");
  }
  const box = h("div", `nt-viewer-media nt-viewer-${kind}`);
  if (kind === "pdf") { renderPdf(box, file.url); return box; }
  if (media) {
    if (!media.src) media.src = file.url;
    if (media.tagName === "IFRAME") { media.title = file.name || "File"; media.loading = "lazy"; media.setAttribute("allow", "fullscreen"); }
    box.append(media);
  } else {
    box.append(h("span", "nt-viewer-icon", KIND_ICON[kind]), h("strong", "", "This file can't be shown here."), h("p", "", "Download it to open it on your device."));
  }
  return box;
}

function showFile(file) {
  const card = els.dialog.querySelector(".nt-d-card");
  let viewer = card.querySelector(".nt-viewer");
  if (!viewer) {
    viewer = h("section", "nt-viewer");
    const bar = h("div", "nt-viewer-bar");
    const back = h("button", "nt-viewer-back", "← Back to note");
    back.type = "button";
    back.addEventListener("click", closeFile);
    bar.append(back, h("strong", "nt-viewer-name"), h("a", "nt-viewer-dl", "Download"));
    viewer.append(bar, h("div", "nt-viewer-slot"));
    card.append(viewer);
  }
  viewer.querySelector(".nt-viewer-name").textContent = file.name || "File";
  const dl = viewer.querySelector(".nt-viewer-dl");
  dl.href = file.url; dl.target = "_blank"; dl.rel = "noopener noreferrer";
  viewer.querySelector(".nt-viewer-slot").replaceChildren(fileViewer(file));
  card.dataset.view = "file";
  els.dialog.classList.add("nt-dialog-wide");
  card.scrollTop = 0;
  viewer.querySelector(".nt-viewer-back").focus();
}

function closeFile() {
  const card = els.dialog.querySelector(".nt-d-card");
  card.querySelector(".nt-viewer-slot")?.replaceChildren();   // stops video/audio
  openPdf?.destroy(); openPdf = null;
  delete card.dataset.view;
  els.dialog.classList.remove("nt-dialog-wide");
}

function attachmentList(note, { preview = false } = {}) {
  const list = h("ul", "nt-files");
  for (const file of note.files) {
    const kind = fileKind(file.type, file.name);
    const li = h("li", `nt-file nt-file-${kind}`);
    const view = (e) => { e.preventDefault(); showFile(file); };
    if (preview && kind === "image") {
      // The preview opens the file too (the name row below stays the keyboard/screen-reader link).
      const open = h("a", "nt-file-preview");
      open.href = file.url; open.addEventListener("click", view);
      open.tabIndex = -1; open.setAttribute("aria-hidden", "true");
      const img = document.createElement("img");
      img.src = file.url; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
      open.append(img);
      li.append(open);
    }
    const a = h("a", "nt-file-link");
    a.href = file.url;
    a.addEventListener("click", view);
    a.append(h("span", "nt-file-icon", KIND_ICON[kind]), h("span", "nt-file-name", file.name || "File"));
    if (!viewable(kind, file)) a.title = "Can't be previewed — opens a download option";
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
  closeFile();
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
  // The whole card opens the note (the title button also gets here, so keyboard Enter/Space works),
  // except when the click ends a text selection.
  art.addEventListener("click", () => { if (!String(getSelection?.() || "").trim()) openNote(note); });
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
els.dialog.addEventListener("close", closeFile);
// Esc inside a file goes back to the note first.
els.dialog.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && els.dialog.querySelector(".nt-d-card").dataset.view) { e.preventDefault(); closeFile(); }
});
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
