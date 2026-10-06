// Advanced "Total points" panel.
// dashboard.js keeps writing the plain values (#progress-points, #progress-rank, #progress-points-detail);
// this script reads them and draws a richer card: animated total, rank medal + percentile, level progress,
// colour breakdown and a mini leaderboard around you (leaderboard rows come from insights.js).
const panel = document.querySelector(".score-panel");
const src = {
  points: document.getElementById("progress-points"),
  rank: document.getElementById("progress-rank"),
  detail: document.getElementById("progress-points-detail"),
};
const LEVEL_SIZE = 100;
const PARTS = [
  { key: "Practice", color: "#22d3ee", hint: "20 pts per problem" },
  { key: "Tasks", color: "#a78bfa", hint: "5 pts per task (max 50)" },
  { key: "Streak", color: "#ffb000", hint: "10 pts per streak day" },
];
let board = null;   // [{ id, name, points }]
let uid = null;
let shown = 0;      // number currently displayed (for count-up)

if (panel && src.points) {
  panel.classList.add("sp-ready");
  const ui = document.createElement("div");
  ui.className = "sp";
  ui.innerHTML = `
    <div class="sp-head">
      <span class="sp-label">Total points</span>
      <span class="sp-rank" id="sp-rank" hidden><span class="sp-medal" id="sp-medal" aria-hidden="true"></span><span id="sp-rank-text"></span></span>
    </div>
    <div class="sp-total">
      <strong class="sp-num" id="sp-num" aria-live="polite">—</strong><span class="sp-unit">pts</span>
      <span class="sp-top" id="sp-top" hidden></span>
    </div>
    <div class="sp-level">
      <div class="sp-level-row"><span id="sp-level">Level —</span><span id="sp-level-next"></span></div>
      <div class="sp-level-track" role="progressbar" aria-label="Progress to next level" aria-valuemin="0" aria-valuemax="100" id="sp-level-bar"><span id="sp-level-fill"></span></div>
    </div>
    <div class="sp-break">
      <div class="sp-stack" id="sp-stack" aria-hidden="true"></div>
      <ul class="sp-legend" id="sp-legend"></ul>
    </div>
    <div class="sp-race" id="sp-race" hidden>
      <div class="sp-race-head"><span>Leaderboard</span><span id="sp-race-msg"></span></div>
      <ol class="sp-ladder" id="sp-ladder"></ol>
    </div>`;
  panel.prepend(ui);
  const $ = (id) => ui.querySelector(`#${id}`);

  const countUp = (to) => {
    const from = shown, start = performance.now(), dur = 900;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || from === to) { $("sp-num").textContent = to.toLocaleString(); shown = to; return; }
    const step = (t) => {
      const k = Math.min(1, (t - start) / dur), e = 1 - Math.pow(1 - k, 3);
      $("sp-num").textContent = Math.round(from + (to - from) * e).toLocaleString();
      if (k < 1) requestAnimationFrame(step); else shown = to;
    };
    requestAnimationFrame(step);
  };

  const render = () => {
    const points = parseInt((src.points.textContent || "").replace(/[^\d]/g, ""), 10);
    if (!Number.isFinite(points)) return;
    countUp(points);

    // Level: every 100 points is a level.
    const lvl = Math.floor(points / LEVEL_SIZE) + 1, into = points % LEVEL_SIZE, pct = Math.round((into / LEVEL_SIZE) * 100);
    $("sp-level").innerHTML = `<b>Level ${lvl}</b>`;
    $("sp-level-next").textContent = `${LEVEL_SIZE - into} pts to Level ${lvl + 1}`;
    $("sp-level-fill").style.width = `${pct}%`;
    $("sp-level-bar").setAttribute("aria-valuenow", String(pct));

    // Breakdown from "Practice 80 · Tasks 55 · Streak 60".
    const text = src.detail?.textContent || "";
    const vals = PARTS.map((p) => ({ ...p, v: Number((text.match(new RegExp(`${p.key}\\s+(\\d+)`)) || [])[1] || 0) }));
    const sum = vals.reduce((a, p) => a + p.v, 0);
    $("sp-stack").replaceChildren(...vals.filter((p) => p.v).map((p) => {
      const seg = document.createElement("span");
      seg.style.cssText = `flex:0 0 calc(${(p.v / sum) * 100}% - 2px);background:${p.color}`;
      return seg;
    }));
    if (!sum) $("sp-stack").innerHTML = '<span class="sp-stack-empty"></span>';
    $("sp-legend").replaceChildren(...vals.map((p) => {
      const li = document.createElement("li");
      li.title = p.hint;
      li.innerHTML = `<span class="sp-dot" style="background:${p.color}"></span><span>${p.key}</span><b>${p.v.toLocaleString()}</b><small>${sum ? Math.round((p.v / sum) * 100) : 0}%</small>`;
      return li;
    }));

    // Rank badge from "Rank #1 of 2".
    const m = (src.rank?.textContent || "").match(/#(\d+)\s+of\s+(\d+)/);
    if (m) {
      const r = Number(m[1]), n = Number(m[2]);
      $("sp-rank").hidden = false;
      $("sp-rank").dataset.place = r <= 3 ? String(r) : "other";
      $("sp-medal").textContent = r === 1 ? "🥇" : r === 2 ? "🥈" : r === 3 ? "🥉" : "🏅";
      $("sp-rank-text").innerHTML = `<b>#${r}</b> of ${n}`;
      const top = n > 1 ? Math.max(1, Math.round((r / n) * 100)) : 1;
      $("sp-top").hidden = false;
      $("sp-top").textContent = r === 1 ? "Top of the batch" : `Top ${top}%`;
    }
    renderRace(points);
  };

  const renderRace = (points) => {
    if (!board || !board.length || !uid) return;
    const rows = [...board].map((b) => ({ id: b.id, name: b.name || "Learner", points: b.id === uid ? points : Number(b.points) || 0 }))
      .sort((a, b) => b.points - a.points);
    const i = rows.findIndex((r) => r.id === uid);
    if (i < 0) return;
    const start = Math.max(0, Math.min(i - 1, rows.length - 3));
    const view = rows.slice(start, start + 3);
    const max = Math.max(1, rows[0].points);
    $("sp-ladder").replaceChildren(...view.map((r, k) => {
      const li = document.createElement("li");
      if (r.id === uid) li.dataset.you = "true";
      const pos = start + k + 1;
      li.innerHTML = `<span class="sp-pos">${pos}</span><span class="sp-name"></span><span class="sp-bar"><span style="width:${Math.max(3, (r.points / max) * 100)}%"></span></span><b>${r.points.toLocaleString()}</b>`;
      li.querySelector(".sp-name").textContent = r.id === uid ? "You" : r.name;   // textContent: names are user data
      return li;
    }));
    const msg = i === 0
      ? (rows[1] ? `Leading by ${(points - rows[1].points).toLocaleString()} pts` : "Only learner so far")
      : `${(rows[i - 1].points - points + 1).toLocaleString()} pts to pass #${i}`;
    $("sp-race-msg").textContent = msg;
    $("sp-race").hidden = false;
  };

  // Re-render whenever dashboard.js updates the numbers.
  let queued = false;
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; render(); }); } };
  Object.values(src).forEach((n) => n && new MutationObserver(schedule).observe(n, { childList: true, characterData: true, subtree: true }));
  const takeBoard = (d) => { if (d && d.board) { board = d.board; uid = d.uid; schedule(); } };
  window.addEventListener("insights:data", (e) => takeBoard(e.detail));
  takeBoard(window.__insightsData);
  schedule();
}
