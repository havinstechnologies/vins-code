// Placement readiness, shown as proper percentages.
// dashboard.js draws the card with points per part (e.g. "12/30") and still counts parts for pages
// that were removed (Courses, Learning path), so 100% was impossible. This re-draws the same card:
// removed parts are dropped, the remaining weights are rescaled to 100, and every part shows a %.
const REMOVED = new Set(["Course lessons", "Learning path chosen"]);
const COLORS = ["#22d3ee", "#53e69d", "#ff7eb6", "#a78bfa", "#f472b6", "#8edfff"];
const NEXT = {
  "Practice problems": "Solve another practice problem",
  "Tasks completed": "Complete another task",
  "Daily habit": "Keep your streak going tomorrow",
  "Badges earned": "Earn another badge",
};
const level = (s) => (s >= 85 ? "Interview ready" : s >= 65 ? "Nearly ready" : s >= 40 ? "Building up" : "Getting started");

const ring = document.getElementById("readiness-ring");
const list = document.getElementById("readiness-parts");
const levelEl = document.getElementById("readiness-level");
const nextEl = document.getElementById("readiness-next");
let busy = false;

// Read the parts dashboard.js rendered: name, weight ("earned/weight") and exact ratio (bar width).
const readParts = () => [...list.children].map((li) => {
  const name = li.querySelector("strong")?.textContent.trim();
  const pts = li.querySelector("div span")?.textContent.match(/(\d+)\s*\/\s*(\d+)/);
  const width = parseFloat(li.querySelector(".readiness-bar span")?.style.width);
  if (!name || !pts) return null;
  const weight = Number(pts[2]);
  const ratio = Number.isFinite(width) ? width / 100 : (weight ? Number(pts[1]) / weight : 0);
  return { name, weight, ratio: Math.min(Math.max(ratio, 0), 1), detail: li.querySelector("small")?.textContent || "" };
}).filter(Boolean);

const render = () => {
  if (busy || !list || !ring || list.dataset.pct === "done") return;
  const parts: any[] = readParts().filter((p) => !REMOVED.has(p.name));
  if (!parts.length) return;
  busy = true;
  const totalWeight = parts.reduce((a, p) => a + p.weight, 0) || 1;
  parts.forEach((p) => { p.share = (p.weight / totalWeight) * 100; p.pct = Math.round(p.ratio * 100); });
  const score = Math.round(parts.reduce((a, p) => a + p.ratio * p.share, 0));

  // Ring with the overall percentage.
  const c = 2 * Math.PI * 42;
  ring.innerHTML = `
    <svg viewBox="0 0 100 100" focusable="false" aria-hidden="true">
      <defs><linearGradient id="rd-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#53e69d"/></linearGradient></defs>
      <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="9"/>
      <circle class="rd-arc" cx="50" cy="50" r="42" fill="none" stroke="url(#rd-grad)" stroke-width="9" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - score / 100)}" style="--c:${c}" transform="rotate(-90 50 50)"/>
    </svg>
    <strong>${score}<small>%</small></strong>`;
  ring.setAttribute("aria-label", `Placement readiness ${score} percent: ${level(score)}`);
  if (levelEl) levelEl.textContent = `${score}% · ${level(score)}`;

  // Each part: its own completion %, a coloured bar, and how much of the score it is worth.
  list.replaceChildren(...parts.map((p, i) => {
    const li = document.createElement("li");
    li.style.setProperty("--rc", COLORS[i % COLORS.length]);
    const top = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = p.name;
    const val = document.createElement("span");
    val.className = "rd-pct";
    val.textContent = `${p.pct}%`;
    top.append(name, val);
    const track = document.createElement("div");
    track.className = "readiness-bar";
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", p.name);
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute("aria-valuenow", String(p.pct));
    const fill = document.createElement("span");
    fill.style.width = `${p.pct}%`;
    track.append(fill);
    const detail = document.createElement("small");
    detail.textContent = `${p.detail} · worth ${Math.round(p.share)}% of the score`;
    li.append(top, track, detail);
    return li;
  }));
  list.dataset.pct = "done";

  if (nextEl) {
    const weakest = parts.filter((p) => p.ratio < 1).sort((a, b) => (b.share * (1 - b.ratio)) - (a.share * (1 - a.ratio)))[0];
    nextEl.textContent = weakest ? `Next step: ${NEXT[weakest.name] || `improve ${weakest.name.toLowerCase()}`} (+${Math.round(weakest.share * (1 - weakest.ratio))}% possible).` : "You have completed every part of the score.";
  }
  busy = false;
};

// dashboard.js re-draws the card whenever progress changes; re-apply each time.
if (list && ring) {
  new MutationObserver(() => {
    if (busy) return;
    if (list.dataset.pct === "done" && list.querySelector(".rd-pct")) return;
    delete list.dataset.pct;
    render();
  }).observe(list, { childList: true });
  render();
}
