// Shared game engine for the Games section: intro screen, rounds with a HUD and optional timer,
// feedback after each answer, and an end screen with a review of missed rounds.
// Best scores are kept per browser in localStorage (games/hub.js shows them on the Games page).

const STORE = "codeinit-games:";

export function loadStats(id) {
  try {
    const v = JSON.parse(localStorage.getItem(STORE + id) || "null");
    return v && typeof v === "object" ? { best: Number(v.best) || 0, plays: Number(v.plays) || 0 } : { best: 0, plays: 0 };
  } catch { return { best: 0, plays: 0 }; }
}
function saveStats(id, score) {
  const s = loadStats(id);
  const next = { best: Math.max(s.best, score), plays: s.plays + 1 };
  try { localStorage.setItem(STORE + id, JSON.stringify(next)); } catch { /* storage blocked: scores just aren't remembered */ }
  return { ...next, isBest: score > s.best };
}

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export { esc };

// Small Python highlighter using the shared tk-* colour classes.
const PY = /(#[^\n]*)|([fFrRbB]?(?:"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|\b(def|return|for|in|if|elif|else|while|try|except|finally|class|import|from|as|with|lambda|pass|continue|break|nonlocal|global|not|and|or|is|raise|yield)\b|\b(True|False|None|self)\b|\b(\d+(?:\.\d+)?)\b/g;
export function highlight(code) {
  let out = "", last = 0;
  for (const m of code.matchAll(PY)) {
    out += esc(code.slice(last, m.index));
    const cls = m[1] ? "tk-com" : m[2] ? "tk-str" : m[3] ? "tk-kw" : m[4] ? "tk-lit" : "tk-num";
    out += `<span class="${cls}">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + esc(code.slice(last));
}

const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};
export { el };

// Multiple-choice buttons, answerable with keys 1–4. onPick(index, button) runs once.
export function choices(parent, labels, onPick, { mono = false } = {}) {
  const wrap = el("div", "gm-choices" + (mono ? " gm-choices-mono" : ""));
  const buttons = labels.map((label, i) => {
    const b = el("button", "gm-choice");
    b.type = "button";
    b.innerHTML = `<span class="gm-key" aria-hidden="true">${i + 1}</span><span class="gm-choice-text"></span>`;
    b.lastChild.textContent = label;
    b.addEventListener("click", () => pick(i));
    wrap.append(b);
    return b;
  });
  let done = false;
  function pick(i) {
    if (done) return;
    done = true;
    buttons.forEach((b) => (b.disabled = true));
    onPick(i, buttons[i]);
  }
  wrap.keyHandler = (e) => {
    const n = Number(e.key);
    if (n >= 1 && n <= buttons.length) pick(n - 1);
  };
  wrap.lock = () => { done = true; buttons.forEach((b) => (b.disabled = true)); };
  wrap.mark = (i, state) => { buttons[i].dataset.state = state; };
  parent.append(wrap);
  return wrap;
}

/**
 * runGame({ id, root, title, how: [..], makeRounds: () => rounds, render(round, ctx), timeLimit })
 * render() draws a round into ctx.stage and calls ctx.answer(correct, { explain, base }) once.
 * It can return { reveal(), explain } to show the right answer when time runs out, and { onKey(e) } for shortcuts.
 * Rounds may carry a `label`, shown in the end-screen review.
 */
export function runGame({ id, root, title, how, makeRounds, render, timeLimit = 0 }) {
  let rounds, index, score, streak, correctCount, missed, current, timer;

  function intro() {
    const stats = loadStats(id);
    root.replaceChildren();
    const box = el("div", "gm-panel gm-intro");
    box.append(el("h2", null, esc(title)));
    const list = el("ul", "gm-how");
    how.forEach((h) => list.append(el("li", null, h)));
    box.append(list);
    box.append(el("p", "gm-best", stats.plays ? `Your best: <b>${stats.best}</b> · played ${stats.plays} time${stats.plays === 1 ? "" : "s"}` : "First game? Good luck."));
    const start = el("button", "primary-action gm-start", "Start game <span aria-hidden=\"true\">→</span>");
    start.type = "button";
    start.addEventListener("click", begin);
    box.append(start);
    root.append(box);
    start.focus();
  }

  function begin() {
    rounds = makeRounds();
    index = 0; score = 0; streak = 0; correctCount = 0; missed = [];
    next();
  }

  function next() {
    if (index >= rounds.length) return end();
    const round = rounds[index];
    root.replaceChildren();
    const hud = el("div", "gm-hud");
    hud.innerHTML = `<span>Round <b>${index + 1}</b>/${rounds.length}</span><span>Score <b class="gm-score">${score}</b></span><span>Streak <b>${streak}</b>${streak >= 3 ? " 🔥" : ""}</span>`;
    const bar = el("div", "gm-timer");
    bar.innerHTML = "<span></span>";
    if (!timeLimit) bar.hidden = true;
    const stage = el("div", "gm-panel gm-stage");
    const feedback = el("div", "gm-feedback");
    feedback.hidden = true;
    feedback.setAttribute("role", "status");
    root.append(hud, bar, stage, feedback);

    let answered = false, left = timeLimit;
    const ctx = {
      stage,
      hint(text) { feedback.hidden = false; feedback.dataset.state = "hint"; feedback.innerHTML = `<p>${text}</p>`; },
      answer(correct, { explain = "", base = 100 } = {}) {
        if (answered) return;
        answered = true;
        clearInterval(timer);
        let gained = 0;
        if (correct) {
          streak += 1; correctCount += 1;
          gained = base + (timeLimit ? Math.round(50 * left / timeLimit) : 0) + (streak >= 3 ? 25 : 0);
          score += gained;
        } else {
          streak = 0;
          missed.push({ round, explain });
        }
        hud.querySelector(".gm-score").textContent = score;
        feedback.hidden = false;
        feedback.dataset.state = correct ? "ok" : "bad";
        feedback.innerHTML = `<p class="gm-verdict">${correct ? `Correct! +${gained}` : left <= 0 && timeLimit ? "Time's up" : "Not quite"}</p>${explain ? `<p>${explain}</p>` : ""}`;
        const go = el("button", "primary-action gm-next", index + 1 < rounds.length ? "Next round <span aria-hidden=\"true\">→</span>" : "See results <span aria-hidden=\"true\">→</span>");
        go.type = "button";
        go.addEventListener("click", () => { index += 1; next(); });
        feedback.append(go);
        go.focus({ preventScroll: true });
        feedback.scrollIntoView({ block: "nearest", behavior: "smooth" });
      },
    };
    current = render(round, ctx) || {};

    clearInterval(timer);
    if (timeLimit) {
      const fill = bar.firstChild;
      const t0 = Date.now();
      timer = setInterval(() => {
        left = Math.max(0, timeLimit - (Date.now() - t0) / 1000);
        fill.style.width = `${(left / timeLimit) * 100}%`;
        bar.dataset.low = left < timeLimit * 0.25 ? "true" : "false";
        if (left <= 0) {
          clearInterval(timer);
          if (!answered) { current.reveal?.(); ctx.answer(false, { explain: current.explain || "" }); }
        }
      }, 100);
    }
  }

  function end() {
    clearInterval(timer);
    current = null;
    const stats = saveStats(id, score);
    root.replaceChildren();
    const box = el("div", "gm-panel gm-end");
    box.innerHTML = `
      <span class="eyebrow">Game over</span>
      <p class="gm-final">${score}<small>points</small></p>
      <p>${correctCount} of ${rounds.length} correct${stats.isBest ? ' · <b class="gm-newbest">New best!</b>' : ` · Best: <b>${stats.best}</b>`}</p>`;
    if (missed.length) {
      const review = el("details", "gm-review");
      review.innerHTML = `<summary>Review ${missed.length} missed round${missed.length === 1 ? "" : "s"}</summary>`;
      const ol = el("ol");
      missed.forEach((m) => ol.append(el("li", null, `<b>${esc(m.round.label || "")}</b> ${m.explain}`)));
      review.append(ol);
      box.append(review);
    }
    const actions = el("div", "gm-actions");
    const again = el("button", "primary-action", "Play again");
    again.type = "button";
    again.addEventListener("click", begin);
    const back = el("a", "secondary-action", "All games");
    back.href = "../";
    actions.append(again, back);
    box.append(actions);
    root.append(box);
    again.focus();
  }

  document.addEventListener("keydown", (e) => {
    if (!current || e.target.closest?.("input, textarea") || e.metaKey || e.ctrlKey || e.altKey) return;
    current.onKey?.(e);
  });

  intro();
}
