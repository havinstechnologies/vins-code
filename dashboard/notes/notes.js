// Notes page for learners: every note comes from the FDE Python practice repo on GitHub (github-source.js).
// Every page load (and refresh) asks GitHub for the latest commit, so a notebook pushed to the repo shows up
// straight away. The last result is shown at once while that loads; if GitHub can't be reached, the page keeps
// that copy or the bundled one (github-notes.js, saved by `npm run notes:github`). Notebooks open in the dialog
// (notebook-view.js), with an AI summary in 7 languages above the note (note-summary.js).
import { h, timeAgo } from "./notes-shared.js";
import { fetchGithubNotes, CATEGORY } from "./github-source.js";
import { SNAPSHOT } from "./github-notes.js";
import { renderNotebook, notebookText } from "./notebook-view.js";
import { summaryPanel, preloadSaved } from "./note-summary.js";

const $ = (id) => document.getElementById(id);
const els = { grid: $("nt-grid"), search: $("nt-search"), cats: $("nt-cats"), count: $("nt-count"), dialog: $("nt-dialog") };
const NEW_MS = 3 * 86400000;
const CACHE_KEY = "ci-notes-github";
let notes = [];
let category = "All";
let search = "";
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } },
};
const seen = new Set(store.get("ci-notes-seen", []));

// GitHub data -> notes for the grid. A later day sorts just above an earlier one.
function useData(data) {
  notes = data.notes.map((n) => {
    const when = new Date(Date.parse(n.updatedAt) + (n.day || 0) * 1000);
    return { id: n.id, title: n.title, body: notebookText(n), category: CATEGORY, url: n.url, updatedAt: when, notebook: n };
  });
  render();
  preloadSaved(data.notes);   // saved AI summaries, so opening a note shows them at once
}

function openNote(note) {
  const d = els.dialog;
  d.querySelector(".nt-d-cat").textContent = note.category;
  d.querySelector(".nt-d-title").textContent = note.title;
  d.querySelector(".nt-d-meta").textContent = `Updated ${timeAgo(note.updatedAt)} · ${note.notebook.path}`;
  d.querySelector(".ns")?.remove();
  d.querySelector(".nt-d-body").before(summaryPanel(note.notebook));
  renderNotebook(d.querySelector(".nt-d-body"), note.notebook);
  d.querySelector(".nt-d-files").replaceChildren();
  d.classList.add("nt-dialog-notebook");
  seen.add(note.id);
  store.set("ci-notes-seen", [...seen].slice(-300));
  d.showModal();
  d.querySelector(".nt-d-card").scrollTop = 0;
  render();
}

function card(note, i) {
  const art = h("article", "nt-card");
  art.style.setProperty("--i", Math.min(i, 12));
  const isNew = Date.now() - note.updatedAt.getTime() < NEW_MS && !seen.has(note.id);
  const top = h("div", "nt-card-top");
  top.append(h("span", "nt-chip", note.category), h("span", "nt-gh", "Notebook · GitHub"));
  if (isNew) top.append(h("span", "nt-new", "New"));
  const btn = h("button", "nt-card-open");
  btn.type = "button";
  btn.append(h("h3", "", note.title));
  const text = note.body.replace(/[=\-_*]{4,}/g, " ").replace(/\s+/g, " ").trim();
  const excerpt = h("p", "nt-excerpt", text.slice(0, 180) + (text.length > 180 ? "…" : ""));
  const foot = h("div", "nt-card-foot");
  const cells = note.notebook.cells.filter((c) => c.t === "code").length;
  const badges = h("span", "nt-kinds");
  badges.append(h("span", "", "💻"), h("small", "", `${cells} code cell${cells === 1 ? "" : "s"}`));
  foot.append(badges, h("small", "nt-when", timeAgo(note.updatedAt)));
  art.append(top, btn, excerpt, foot);
  // The whole card opens the note (the title button also gets here, so keyboard Enter/Space works),
  // except when the click ends a text selection.
  art.addEventListener("click", () => { if (!String(getSelection?.() || "").trim()) openNote(note); });
  return art;
}

function render() {
  const cats = ["All", ...new Set(notes.map((n) => n.category))];
  if (!cats.includes(category)) category = "All";
  els.cats.replaceChildren(...cats.map((c) => {
    const b = h("button", "", c);
    b.type = "button";
    b.setAttribute("aria-pressed", String(c === category));
    b.addEventListener("click", () => { category = c; render(); });
    return b;
  }));
  const view = [...notes].sort((a, b) => b.updatedAt - a.updatedAt)
    .filter((n) => (category === "All" || n.category === category) && (!search || `${n.title} ${n.body}`.toLowerCase().includes(search)));
  els.count.textContent = `${notes.length} note${notes.length === 1 ? "" : "s"}`;
  if (!view.length) {
    const empty = h("div", "nt-empty");
    empty.append(h("span", "", "🗒️"), h("strong", "", notes.length ? "No notes match your search." : "No notes yet"),
      h("p", "", notes.length ? "Try another word." : "Notes appear here when notebooks are added to the GitHub repo."));
    els.grid.replaceChildren(empty);
  } else els.grid.replaceChildren(...view.map(card));
}

els.search.addEventListener("input", (e) => { search = e.target.value.trim().toLowerCase(); render(); });
els.dialog.querySelector(".nt-d-close").addEventListener("click", () => els.dialog.close());
els.dialog.addEventListener("click", (e) => { if (e.target === els.dialog) els.dialog.close(); });

// Show the last (or bundled) copy at once, then load the latest from GitHub. Also refresh when the learner
// comes back to the tab after a few minutes away.
const cached = store.get(CACHE_KEY, null);
const newer = (a, b) => Date.parse(a?.source?.date || 0) >= Date.parse(b?.source?.date || 0);
let current = cached?.data?.notes && newer(cached.data, SNAPSHOT) ? cached.data : SNAPSHOT;
useData(current);
let lastFetch = 0;
function refresh() {
  lastFetch = Date.now();
  fetchGithubNotes(fetch, { fresh: true })
    .then((data) => {
      store.set(CACHE_KEY, { at: Date.now(), data });
      if (data.source.commit !== current.source?.commit) { current = data; useData(data); }
    })
    .catch((error) => console.warn("[notes] GitHub unavailable, showing the saved copy:", error.message));
}
refresh();
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastFetch > 5 * 60000) refresh(); });
