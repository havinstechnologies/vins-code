// Shared engine for the arcade games in the Games section.
// It owns the canvas, the frame loop, the HUD (score, lives, time), floating score pops,
// the start / pause / game-over overlays and the "what to learn" list shown at the end.
// Best scores are saved on the learner's account (../play-sync.js) and count towards the leaderboard.
//
// arcade({ id, root, title, how, duration, lives, typing, create(g) })
// create(g) returns { update(dt), draw(ctx), onTap?(x, y), onKey?(e), onType?(value) } and reads/writes:
//   g.W, g.H        arena size in CSS pixels (can change on resize)
//   g.pointer       { x, y, active } in arena coordinates
//   g.keys          Set of keys held down
//   g.elapsed       seconds played
//   g.add(points, x, y, text)   score points with a pop
//   g.hurt(x, y, text)          lose a life with a pop
//   g.pop(text, x, y, color)    floating text only
//   g.lesson(key, html)         add to the end-screen learning list (deduplicated by key)
//   g.rule(html)                set the banner above the arena
//   g.input                     the typing input when typing: true

import { gameStats, recordGame, gamePoints } from "../play-sync.js";

export const C = {
  bg: "#070505", grid: "rgba(255,255,255,.035)", text: "#f1e8df", dim: "#8f8378", panel: "#151010", line: "rgba(255,255,255,.14)",
  orange: "#ff7a1a", amber: "#ffb000", cyan: "#22d3ee", green: "#53e69d", red: "#ff6b6b",
};
export const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
export const SANS = "ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif";

export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Splits text into at most `max` lines that fit `width` with the context's current font.
export function wrap(ctx, text, width, max = 2) {
  const words = String(text).split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= width || !line) line = next;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  if (lines.length > max) { lines.length = max; lines[max - 1] += "…"; }
  return lines;
}

const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};

export function arcade({ id, root, title, how, duration = 90, lives = 3, typing = false, create }) {
  root.classList.add("ar");
  const hud = el("div", "ar-hud", `<span>Score <b class="ar-score">0</b></span><span class="ar-lives" aria-label="Lives"></span><span>Time <b class="ar-time">${duration}</b>s</span>`);
  const banner = el("div", "ar-rule");
  const stage = el("div", "ar-stage");
  const canvas = el("canvas");
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", `${title} game area`);
  const overlay = el("div", "ar-overlay");
  stage.append(canvas, overlay);
  root.append(hud, banner, stage);
  let typeBox = null;
  if (typing) {
    typeBox = el("label", "ar-type", `<span aria-hidden="true">&gt;&gt;&gt;</span><input type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Type the code here" disabled>`);
    root.append(typeBox);
  }
  const ctx = canvas.getContext("2d");
  const $score = hud.querySelector(".ar-score"), $time = hud.querySelector(".ar-time"), $lives = hud.querySelector(".ar-lives");

  let game, logic, running = false, paused = false, last = 0, frame = 0, pops = [], lessons = new Map(), shake = 0;

  function size() {
    const W = Math.max(280, stage.clientWidth);
    const H = Math.round(W < 600 ? Math.min(typing ? W * 0.95 : W * 1.3, 560) : Math.min(Math.max(W * 0.58, 400), 540));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (game) { game.W = W; game.H = H; }
    return { W, H };
  }
  new ResizeObserver(() => { size(); if (!running) drawIdle(); }).observe(stage);

  function drawArena() {
    const { W, H } = game || size();
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0.5; x < W; x += 32) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 0.5; y < H; y += 32) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
  }
  function drawIdle() { drawArena(); if (logic) logic.draw(ctx); }

  function renderLives() {
    $lives.innerHTML = `Lives <b>${"♥".repeat(Math.max(0, game.lives))}<span class="ar-lost">${"♥".repeat(Math.max(0, lives - game.lives))}</span></b>`;
  }

  function overlayScreen(html, button, onClick) {
    overlay.hidden = false;
    overlay.innerHTML = `<div class="ar-card">${html}</div>`;
    const card = overlay.firstChild;
    const go = el("button", "primary-action", button);
    go.type = "button";
    go.addEventListener("click", onClick);
    const actions = el("div", "ar-actions");
    actions.append(go);
    card.append(actions);
    go.focus({ preventScroll: true });
    return actions;
  }

  function intro() {
    overlayScreen(`<h2>${esc(title)}</h2><ul class="ar-how">${how.map((h) => `<li>${h}</li>`).join("")}</ul>
      <p class="ar-best" id="ar-best-line">Loading your best score…</p>`, "Start game", start);
    gameStats().then((all) => {
      const s = all.get(id);
      const line = overlay.querySelector("#ar-best-line");
      if (line) line.innerHTML = s ? `Your best: <b>${s.best}</b> · ${gamePoints(s.best)} leaderboard points` : "First game? Good luck.";
    }).catch(() => { const line = overlay.querySelector("#ar-best-line"); if (line) line.textContent = "Couldn't load your best score."; });
  }

  function start() {
    const { W, H } = size();
    pops = []; lessons = new Map(); shake = 0;
    game = {
      W, H, score: 0, lives, time: duration, elapsed: 0,
      pointer: { x: W / 2, y: H / 2, active: false }, keys: new Set(), input: typeBox?.querySelector("input"),
      add(points, x, y, text) {
        game.score = Math.max(0, game.score + points);
        $score.textContent = game.score;
        pops.push({ text: text || `${points > 0 ? "+" : ""}${points}`, x, y, color: points >= 0 ? C.green : C.red, age: 0 });
      },
      hurt(x, y, text) {
        game.lives -= 1;
        shake = 0.3;
        renderLives();
        pops.push({ text: text || "−1 life", x, y, color: C.red, age: 0 });
      },
      pop(text, x, y, color = C.amber) { pops.push({ text, x, y, color, age: 0 }); },
      lesson(key, html) { if (!lessons.has(key)) lessons.set(key, html); },
      rule(html) { banner.innerHTML = html; banner.dataset.flash = "true"; setTimeout(() => (banner.dataset.flash = "false"), 600); },
    };
    $score.textContent = "0";
    $time.textContent = duration;
    renderLives();
    banner.innerHTML = "";
    logic = create(game);
    overlay.hidden = true;
    if (game.input) { game.input.disabled = false; game.input.value = ""; game.input.focus(); }
    else canvas.focus?.();
    running = true; paused = false; last = performance.now();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(loop);
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!paused) {
      game.time -= dt; game.elapsed += dt;
      $time.textContent = Math.max(0, Math.ceil(game.time));
      logic.update(dt);
      pops.forEach((p) => (p.age += dt));
      pops = pops.filter((p) => p.age < 1);
      shake = Math.max(0, shake - dt);
    }
    ctx.save();
    if (shake > 0) ctx.translate(rand(-4, 4) * shake * 3, rand(-4, 4) * shake * 3);
    drawArena();
    logic.draw(ctx);
    ctx.textAlign = "center";
    ctx.font = `800 15px ${SANS}`;
    for (const p of pops) {
      ctx.globalAlpha = 1 - p.age;
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y - p.age * 40);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (game.lives <= 0 || game.time <= 0) return end();
    frame = requestAnimationFrame(loop);
  }

  function pause() {
    if (!running || paused) return;
    paused = true;
    overlayScreen("<h2>Paused</h2><p>Take a breath.</p>", "Resume", () => { paused = false; overlay.hidden = true; last = performance.now(); game.input?.focus(); });
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });

  function end() {
    running = false;
    if (game.input) { game.input.disabled = true; game.input.blur(); }
    const score = game.score;
    const learn = [...lessons.values()].slice(0, 8);
    const actions = overlayScreen(`<span class="eyebrow">${game.lives <= 0 ? "Out of lives" : "Time's up"}</span>
      <p class="ar-final">${score}<small>points</small></p>
      <p class="ar-saved">Saving your score…</p>
      ${learn.length ? `<details class="ar-learn" open><summary>Learn from this round (${learn.length})</summary><ul>${learn.map((l) => `<li>${l}</li>`).join("")}</ul></details>` : '<p class="ar-best">Clean run. Nothing slipped past you.</p>'}`,
    "Play again", start);
    const back = el("a", "secondary-action", "All games");
    back.href = "../";
    actions.append(back);
    const saved = overlay.querySelector(".ar-saved");
    const save = () => recordGame(id, score).then((r) => {
      saved.innerHTML = r.isBest ? `<b class="ar-newbest">New best!</b> ${gamePoints(r.best)} leaderboard points` : `Best: <b>${r.best}</b> · ${gamePoints(r.best)} leaderboard points`;
    }).catch((error) => {
      console.error("[games] save", error);
      saved.textContent = "Couldn't save your score. ";
      const retry = el("button", "ar-retry", "Try again");
      retry.type = "button";
      retry.addEventListener("click", () => { saved.textContent = "Saving your score…"; save(); });
      saved.append(retry);
    });
    save();
  }

  // Input: pointer position (mouse and touch), taps, held keys and typing.
  const toArena = (e) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  canvas.addEventListener("pointermove", (e) => {
    if (!game) return;
    [game.pointer.x, game.pointer.y] = toArena(e);
    game.pointer.active = true;
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (!running || paused) return;
    const [x, y] = toArena(e);
    game.pointer.x = x; game.pointer.y = y; game.pointer.active = true;
    logic.onTap?.(x, y);
  });
  canvas.style.touchAction = "none";
  document.addEventListener("keydown", (e) => {
    if (!running) return;
    if (e.key === "Escape") { e.preventDefault(); return paused ? null : pause(); }
    if (paused || e.target === game.input) return;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) e.preventDefault();
    game.keys.add(e.key.toLowerCase());
    game.pointer.active = false;
    logic.onKey?.(e);
  });
  document.addEventListener("keyup", (e) => game?.keys.delete(e.key.toLowerCase()));
  typeBox?.querySelector("input").addEventListener("input", (e) => { if (running && !paused) logic.onType?.(e.target.value); });

  size();
  drawArena();
  intro();
}
