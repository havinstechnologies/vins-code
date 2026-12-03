// AI summary for the open note, in one of 7 languages. The vins-code-jobfinder Worker (/notes/summary) reads
// the note itself from the GitHub repo at the note's commit and asks Vins Code AI for an overview, key points and key
// terms. Summaries are kept on the Worker and shared, so a note + language that anyone summarised opens at once.
// To keep it fast:
//   - preloadSaved() fetches every saved summary of every note when the Notes page opens (free, no AI);
//   - opening a note starts its summary straight away, with a preloader while the AI writes it;
//   - the other languages of that note are made in the background, a few at a time, so switching is instant.
// AI text is never parsed as HTML: `backticks` become <code>, everything else is plain text.
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { firebaseApp, h } from "./notes-shared.js";

const API = "https://vins-code-jobfinder.havinstechnologies.workers.dev/notes/summary";
export const LANGS = [
  { id: "en", label: "English", name: "English" },
  { id: "te", label: "తెలుగు", name: "Telugu" },
  { id: "hi", label: "हिन्दी", name: "Hindi" },
  { id: "ur", label: "اردو", name: "Urdu", rtl: true },
  { id: "ta", label: "தமிழ்", name: "Tamil" },
  { id: "mr", label: "मराठी", name: "Marathi" },
  { id: "or", label: "ଓଡ଼ିଆ", name: "Odia" },
];
const HEAD = {
  points: { en: "Key points", te: "ముఖ్యాంశాలు", hi: "मुख्य बातें", ur: "اہم نکات", ta: "முக்கிய குறிப்புகள்", mr: "महत्त्वाचे मुद्दे", or: "ମୁଖ୍ୟ ବିଷୟ" },
  terms: { en: "Key terms", te: "ముఖ్య పదాలు", hi: "मुख्य शब्द", ur: "اہم اصطلاحات", ta: "முக்கிய சொற்கள்", mr: "महत्त्वाचे शब्द", or: "ମୁଖ୍ୟ ଶବ୍ଦ" },
};
const BACKGROUND = 2;   // other-language summaries made at the same time

const auth = getAuth(firebaseApp());
const signedIn = new Promise<any>((resolve) => onAuthStateChanged(auth, (u) => { if (u) resolve(u); }));
const ready = new Map();     // "commit:path:lang" -> summary
const pending = new Map();   // "commit:path:lang" -> Promise<summary>
const changes = new EventTarget();   // "change" whenever a summary starts, finishes or fails
let lastLang = "en";

const keyOf = (commit, path, lang) => `${commit}:${path}:${lang}`;
const commitOf = (notebook) => (notebook.url.match(/\/blob\/([0-9a-f]{40})\//) || [])[1];
const changed = () => changes.dispatchEvent(new Event("change"));

async function post(body) {
  const user = await signedIn;
  const res = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "The AI couldn't summarise this note right now. Try again.");
  return data;
}

/** Loads every saved summary (all languages) of these notes, one request per note, all at once. Never calls the AI. */
const preloaded = new Set();
export function preloadSaved(notebooks) {
  for (const nb of notebooks) {
    const commit = commitOf(nb);
    if (!commit || preloaded.has(keyOf(commit, nb.path, "*"))) continue;
    preloaded.add(keyOf(commit, nb.path, "*"));
    post({ commit, path: nb.path, langs: LANGS.map((l) => l.id), cachedOnly: true })
      .then(({ summaries = {} }) => {
        for (const [lang, s] of Object.entries(summaries)) ready.set(keyOf(commit, nb.path, lang), s);
        if (Object.keys(summaries).length) changed();
      })
      .catch(() => { /* the panel loads on demand instead */ });
  }
}

function summary(commit, path, lang) {
  const key = keyOf(commit, path, lang);
  if (ready.has(key)) return Promise.resolve(ready.get(key));
  if (!pending.has(key)) {
    const p = post({ commit, path, lang })
      .then((data) => { ready.set(key, data.summary); return data.summary; })
      .finally(() => { pending.delete(key); changed(); });
    p.catch(() => {});
    pending.set(key, p);
    changed();
  }
  return pending.get(key);
}

// Makes this note's other languages in the background, a few at a time.
async function fillOtherLanguages(commit, path, first) {
  const queue = LANGS.map((l) => l.id).filter((l) => l !== first && !ready.has(keyOf(commit, path, l)));
  const worker = async () => {
    while (queue.length) {
      try { await summary(commit, path, queue.shift()); }
      catch (error) { if (/limit|sign in/i.test(error.message)) queue.length = 0; }   // stop on daily limit / signed out
    }
  };
  await Promise.all(Array.from({ length: BACKGROUND }, worker));
}

function rich(tag, cls, text) {
  const el = h(tag, cls);
  String(text).split(/(`[^`\n]+`)/).forEach((part) => {
    if (/^`[^`]+`$/.test(part)) el.append(h("code", "", part.slice(1, -1)));
    else if (part) el.append(part);
  });
  return el;
}

function preloader(l) {
  const box = h("div", "ns-loading");
  box.setAttribute("role", "status");
  const top = h("div", "ns-loading-top");
  const stage = h("span", "ns-stage", "Reading the note…");
  const secs = h("span", "ns-secs", "0s");
  top.append(h("span", "dt-spin"), stage, secs);
  const bar = h("div", "ns-bar");
  const fill = h("span");
  bar.append(fill);
  const sk = h("div", "ns-skeleton");
  sk.setAttribute("aria-hidden", "true");
  [100, 92, 96, 60, 0, 85, 78, 88].forEach((w) => { const line = h("span"); line.style.width = `${w}%`; if (!w) line.className = "ns-gap"; sk.append(line); });
  box.append(top, bar, sk);
  const start = Date.now();
  const tick = () => {
    if (!box.isConnected && Date.now() - start > 500) return;
    const s = (Date.now() - start) / 1000;
    secs.textContent = `${Math.floor(s)}s`;
    stage.textContent = s < 1.5 ? "Reading the note…" : s < 16 ? `AI is writing the ${l.name} summary…` : "Almost there…";
    fill.style.width = `${Math.min(94, 100 * (1 - Math.exp(-s / 9)))}%`;   // eases towards the end, never says done early
    setTimeout(tick, 250);
  };
  tick();
  return box;
}

/** The AI summary panel for a note from github-source.js ({ path, url }). */
export function summaryPanel(notebook) {
  const commit = commitOf(notebook);
  const box = h("section", "ns");
  if (!commit) return box;
  const path = notebook.path;
  const head = h("div", "ns-head");
  head.append(h("strong", "ns-title", "✨ AI summary"), h("small", "ns-sub", "AI reads this note and explains it in your language"));
  const langs = h("div", "ns-langs");
  langs.setAttribute("role", "group");
  langs.setAttribute("aria-label", "Summary language");
  const out = h("div", "ns-out");
  let lang = lastLang;

  const buttons = LANGS.map((l) => {
    const b = h("button");
    b.type = "button";
    b.lang = l.id;
    b.append(h("span", "", l.label), h("i", "ns-dot"));
    b.addEventListener("click", () => { if (lang !== l.id) { lang = lastLang = l.id; show(); } });
    langs.append(b);
    return b;
  });
  // Button states: pressed, ready (dot), being made (pulsing dot).
  const paint = () => {
    for (const b of buttons) {
      const key = keyOf(commit, path, b.lang);
      b.setAttribute("aria-pressed", String(b.lang === lang));
      b.dataset.state = ready.has(key) ? "ready" : pending.has(key) ? "loading" : "";
      b.title = ready.has(key) ? "Summary ready" : pending.has(key) ? "Being written…" : "";
    }
  };
  const onChange = () => { if (!box.isConnected) { changes.removeEventListener("change", onChange); return; } paint(); };
  changes.addEventListener("change", onChange);

  async function show() {
    paint();
    const l = LANGS.find((x) => x.id === lang);
    const want = lang;
    const key = keyOf(commit, path, want);
    if (!ready.has(key)) out.replaceChildren(preloader(l));
    try {
      const s = await summary(commit, path, want);
      if (want !== lang || !box.isConnected) return;
      render(s, l);
      fillOtherLanguages(commit, path, want);
    } catch (error) {
      if (want !== lang || !box.isConnected) return;
      const err = h("div", "ns-error");
      const again = h("button", "secondary-action", "Try again");
      again.type = "button";
      again.addEventListener("click", show);
      err.append(h("p", "", error.message || "Something went wrong."), again);
      out.replaceChildren(err);
    }
  }

  function render(s, l) {
    const body = h("div", "ns-body");
    body.lang = l.id;
    body.dir = l.rtl ? "rtl" : "ltr";
    body.append(rich("p", "ns-overview", s.overview));
    if (s.points.length) {
      const ol = h("ol", "ns-points");
      s.points.forEach((p) => ol.append(rich("li", "", p)));
      body.append(h("h4", "", HEAD.points[l.id]), ol);
    }
    if (s.terms.length) {
      const dl = h("dl", "ns-terms");
      s.terms.forEach((t) => { const row = h("div"); row.append(h("dt", "", t.term), rich("dd", "", t.meaning)); dl.append(row); });
      body.append(h("h4", "", HEAD.terms[l.id]), dl);
    }
    out.replaceChildren(body, h("small", "ns-note", "Made by AI from this note. Check the note below if something looks off."));
  }

  box.append(head, langs, out);
  queueMicrotask(show);   // starts as soon as the note opens
  return box;
}
