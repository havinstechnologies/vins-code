// AI summary for the open note, in one of 7 languages. The jobfinder-codeinti Worker (/notes/summary) reads
// the note itself from the GitHub repo at the note's commit and asks Gemini for an overview, key points and key
// terms. Summaries are kept on the Worker, so a note + language that anyone summarised before opens at once.
// AI text is never parsed as HTML: `backticks` become <code>, everything else is plain text.
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { firebaseApp, h } from "./notes-shared.js";

const API = "https://jobfinder-codeinti.cloudgcp08.workers.dev/notes/summary";
export const LANGS = [
  { id: "en", label: "English" },
  { id: "te", label: "తెలుగు", name: "Telugu" },
  { id: "hi", label: "हिन्दी", name: "Hindi" },
  { id: "ur", label: "اردو", name: "Urdu", rtl: true },
  { id: "ta", label: "தமிழ்", name: "Tamil" },
  { id: "mr", label: "मराठी", name: "Marathi" },
  { id: "or", label: "ଓଡ଼ିଆ", name: "Odia" },
];

const auth = getAuth(firebaseApp());
const signedIn = new Promise((resolve) => onAuthStateChanged(auth, (u) => { if (u) resolve(u); }));
const done = new Map();   // "commit:path:lang" -> summary, for this visit
let lastLang = "en";

function rich(tag, cls, text) {
  const el = h(tag, cls);
  String(text).split(/(`[^`\n]+`)/).forEach((part) => {
    if (/^`[^`]+`$/.test(part)) el.append(h("code", "", part.slice(1, -1)));
    else if (part) el.append(part);
  });
  return el;
}

async function fetchSummary(commit, path, lang) {
  const key = `${commit}:${path}:${lang}`;
  if (done.has(key)) return done.get(key);
  const user = await signedIn;
  const res = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ commit, path, lang }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.summary) throw new Error(data.error || "The AI couldn't summarise this note right now. Try again.");
  done.set(key, data.summary);
  return data.summary;
}

/** The AI summary panel for a note from github-source.js ({ path, url }). */
export function summaryPanel(notebook) {
  const commit = (notebook.url.match(/\/blob\/([0-9a-f]{40})\//) || [])[1];
  const box = h("section", "ns");
  if (!commit) return box;
  const head = h("div", "ns-head");
  head.append(h("strong", "ns-title", "✨ AI summary"), h("small", "ns-sub", "AI reads this note and explains it in your language"));
  const langs = h("div", "ns-langs");
  langs.setAttribute("role", "group");
  langs.setAttribute("aria-label", "Summary language");
  const out = h("div", "ns-out");
  const go = h("button", "primary-action ns-go");
  go.type = "button";
  let shown = false;
  let lang = lastLang;
  let run = 0;

  const label = () => { go.textContent = `Summarise in ${LANGS.find((l) => l.id === lang).name || "English"}`; };
  const buttons = LANGS.map((l) => {
    const b = h("button", "", l.label);
    b.type = "button";
    b.lang = l.id;
    b.setAttribute("aria-pressed", String(l.id === lang));
    b.addEventListener("click", () => {
      lang = lastLang = l.id;
      buttons.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      label();
      if (shown) load();
    });
    langs.append(b);
    return b;
  });
  label();
  go.addEventListener("click", load);
  out.append(go);

  async function load() {
    const mine = ++run;
    const l = LANGS.find((x) => x.id === lang);
    const wait = h("div", "ns-wait");
    wait.append(h("span", "dt-spin"), h("p", "", "Reading the note and writing the summary… this takes about 10–30 seconds."));
    out.replaceChildren(wait);
    buttons.forEach((b) => { b.disabled = true; });
    try {
      const s = await fetchSummary(commit, notebook.path, l.id);
      if (mine !== run) return;
      shown = true;
      const body = h("div", "ns-body");
      body.lang = l.id;
      body.dir = l.rtl ? "rtl" : "ltr";
      body.append(rich("p", "ns-overview", s.overview));
      if (s.points.length) {
        const ol = h("ol", "ns-points");
        s.points.forEach((p) => ol.append(rich("li", "", p)));
        body.append(h("h4", "", { en: "Key points", te: "ముఖ్యాంశాలు", hi: "मुख्य बातें", ur: "اہم نکات", ta: "முக்கிய குறிப்புகள்", mr: "महत्त्वाचे मुद्दे", or: "ମୁଖ୍ୟ ବିଷୟ" }[l.id]), ol);
      }
      if (s.terms.length) {
        const dl = h("dl", "ns-terms");
        s.terms.forEach((t) => { const row = h("div"); row.append(h("dt", "", t.term), rich("dd", "", t.meaning)); dl.append(row); });
        body.append(h("h4", "", { en: "Key terms", te: "ముఖ్య పదాలు", hi: "मुख्य शब्द", ur: "اہم اصطلاحات", ta: "முக்கிய சொற்கள்", mr: "महत्त्वाचे शब्द", or: "ମୁଖ୍ୟ ଶବ୍ଦ" }[l.id]), dl);
      }
      out.replaceChildren(body, h("small", "ns-note", "Made by AI from this note. Check the note below if something looks off."));
    } catch (error) {
      if (mine !== run) return;
      const err = h("div", "ns-error");
      const again = h("button", "secondary-action", "Try again");
      again.type = "button";
      again.addEventListener("click", load);
      err.append(h("p", "", error.message || "Something went wrong."), again);
      out.replaceChildren(err);
    } finally {
      if (mine === run) buttons.forEach((b) => { b.disabled = false; });
    }
  }

  box.append(head, langs, out);
  return box;
}
