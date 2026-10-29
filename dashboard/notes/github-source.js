// Notes come from the FDE Python practice repo on GitHub. This module downloads the repo's notebooks
// (.ipynb), Markdown (.md) and Python (.py) files at its latest commit and turns each into a note:
//   { id, title, day, path, url, updatedAt, cells: [{ t: "md", text } | { t: "code", src, out: [{ s: "out"|"err", text }] }] }
// The Notes page calls fetchGithubNotes() live; scripts/github-notes.mjs uses it to save the fallback copy (github-notes.js).
export const REPO = "CloudTechDevOps/FDE-Python-practice";
export const REPO_URL = `https://github.com/${REPO}`;
export const CATEGORY = "Python (FDE)";
const API = `https://api.github.com/repos/${REPO}`;
const NOTE_FILE = /\.(ipynb|md|py)$/i;
const ANSI = /\x1b\[[0-9;]*m/g;
const join = (v) => (Array.isArray(v) ? v.join("") : String(v ?? ""));

// "Day-2-Literals-Constent-Operators.ipynb" -> { title: "Day 2: Literals Constent Operators", day: 2 }
export function titleFor(path) {
  const stem = path.split("/").pop().replace(/\.[^.]+$/, "");
  const words = (s) => s.replace(/[-_]+/g, " ").trim().split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
  const m = stem.match(/^day[-_ ]?(\d+)[-_ ]*(.*)$/i);
  if (!m) return { title: words(stem) || stem, day: null };
  const rest = words(m[2]);
  return { title: rest ? `Day ${Number(m[1])}: ${rest}` : `Day ${Number(m[1])}`, day: Number(m[1]) };
}

function outputs(cell) {
  const out = [];
  for (const o of cell.outputs || []) {
    if (o.output_type === "stream") out.push({ s: o.name === "stderr" ? "err" : "out", text: join(o.text) });
    else if (o.output_type === "execute_result" || o.output_type === "display_data") {
      const text = join(o.data?.["text/plain"]);
      if (text) out.push({ s: "out", text });
    } else if (o.output_type === "error") out.push({ s: "err", text: `${o.ename || "Error"}: ${o.evalue || ""}`.replace(ANSI, "") });
  }
  return out;
}

export function toNote(path, text, sha, date) {
  let cells;
  if (/\.ipynb$/i.test(path)) {
    cells = [];
    for (const c of JSON.parse(text).cells || []) {
      const src = join(c.source).replace(/\s+$/, "");
      if (!src && !(c.outputs || []).length) continue;
      if (c.cell_type === "markdown") cells.push({ t: "md", text: src });
      else if (c.cell_type === "code") cells.push({ t: "code", src, out: outputs(c) });
    }
  } else if (/\.md$/i.test(path)) cells = [{ t: "md", text: text.replace(/\s+$/, "") }];
  else cells = [{ t: "code", src: text.replace(/\s+$/, ""), out: [] }];
  const { title, day } = titleFor(path);
  return {
    id: `gh-${path.toLowerCase().replace(/\.[^.]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
    title, day, path,
    url: `${REPO_URL}/blob/${sha}/${path.split("/").map(encodeURIComponent).join("/")}`,
    updatedAt: date,
    cells,
  };
}

// Returns { source: { commit, date }, notes } for the latest commit. Throws if GitHub can't be reached.
// fresh: the browser checks GitHub for the latest commit on every call instead of reusing its HTTP cache
// (an unchanged answer comes back as 304, which doesn't count against GitHub's hourly limit).
export async function fetchGithubNotes(fetchImpl = fetch, { fresh = false } = {}) {
  const getJson = async (url) => {
    const res = await fetchImpl(url, { headers: { Accept: "application/vnd.github+json" }, ...(fresh ? { cache: "no-cache" } : {}) });
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    return res.json();
  };
  const commit = await getJson(`${API}/commits/HEAD`);
  const sha = commit.sha, date = commit.commit?.committer?.date || commit.commit?.author?.date;
  const tree = await getJson(`${API}/git/trees/${sha}?recursive=1`);
  const paths = (tree.tree || [])
    .filter((t) => t.type === "blob" && NOTE_FILE.test(t.path) && !t.path.includes(".ipynb_checkpoints") && !/(^|\/)readme\.md$/i.test(t.path))
    .map((t) => t.path);
  const notes = await Promise.all(paths.map(async (path) => {
    const res = await fetchImpl(`https://raw.githubusercontent.com/${REPO}/${sha}/${path.split("/").map(encodeURIComponent).join("/")}`);
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    try { return toNote(path, await res.text(), sha, date); } catch { return null; }   // skip a file that isn't valid
  }));
  return {
    source: { commit: sha.slice(0, 7), date },
    notes: notes.filter(Boolean).sort((a, b) => (a.day ?? Infinity) - (b.day ?? Infinity) || a.title.localeCompare(b.title)),
  };
}
