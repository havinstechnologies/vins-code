import { arcade, C, MONO, rand, pick, shuffle, esc } from "../arcade.js";
import { RULES } from "./data.js";

const WAVE = 18; // seconds per rule

arcade({
  id: "py-catcher",
  root: document.getElementById("gm-root"),
  title: "Py Catcher",
  how: [
    "Python values fall from the top. Catch only the ones that match the rule shown above the arena.",
    "Move the catcher with your mouse, your finger, or ← → (A / D).",
    "Catching a wrong one costs a life. The rule changes every 18 seconds, and things speed up.",
  ],
  duration: 90,
  create(g) {
    const rules = shuffle(RULES);
    let wave = -1, rule, items = [], spawnIn = 0.6, combo = 0;
    const paddle = { x: g.W / 2, w: g.W < 600 ? 92 : 120, h: 14 };

    function nextWave() {
      wave += 1;
      rule = rules[wave % rules.length];
      g.rule(`<span class="ar-rule-tag">Rule ${wave + 1}</span> ${esc(rule.rule)}`);
    }
    nextWave();

    function spawn() {
      const good = Math.random() < 0.5;
      const [text, why] = pick(good ? rule.ok : rule.no);
      const w = Math.max(56, text.length * 9.2 + 26);
      items.push({ text, why, good, rule: rule.rule, w, h: 32, x: rand(w / 2 + 6, g.W - w / 2 - 6), y: -20 });
    }

    return {
      update(dt) {
        if (g.elapsed > (wave + 1) * WAVE) nextWave();
        const level = g.elapsed / 90;
        const speed = (75 + level * 120) * (g.H / 500);
        spawnIn -= dt;
        if (spawnIn <= 0) { spawn(); spawnIn = Math.max(0.55, 1.15 - level * 0.6); }

        // Move: pointer has priority; keys move at a fixed speed.
        const left = g.keys.has("arrowleft") || g.keys.has("a"), right = g.keys.has("arrowright") || g.keys.has("d");
        if (left || right) paddle.x += (right - left) * 560 * dt;
        else if (g.pointer.active) paddle.x += (g.pointer.x - paddle.x) * Math.min(1, dt * 18);
        paddle.x = Math.max(paddle.w / 2, Math.min(g.W - paddle.w / 2, paddle.x));
        const py = g.H - 34;

        for (const it of items) {
          it.y += speed * dt;
          if (!it.done && it.y + it.h / 2 >= py && it.y - it.h / 2 <= py + paddle.h && Math.abs(it.x - paddle.x) < (paddle.w + it.w) / 2 - 8) {
            it.done = true;
            if (it.good) {
              combo += 1;
              g.add(10 * (1 + Math.floor(combo / 5)), it.x, py - 16);
            } else {
              combo = 0;
              g.hurt(it.x, py - 16, "✗ wrong");
              g.lesson(it.text, `<code>${esc(it.text)}</code> doesn't fit “${esc(it.rule)}”: ${esc(it.why)}.`);
            }
          } else if (!it.done && it.y - it.h / 2 > g.H) {
            it.done = true;
            if (it.good) {
              combo = 0;
              g.pop("missed", it.x, g.H - 60, C.dim);
              g.lesson(it.text, `<code>${esc(it.text)}</code> did fit “${esc(it.rule)}”: ${esc(it.why)}.`);
            }
          }
        }
        items = items.filter((it) => !it.done);
      },
      draw(ctx) {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `700 15px ${MONO}`;
        for (const it of items) {
          ctx.fillStyle = C.panel;
          ctx.strokeStyle = C.line;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(it.x - it.w / 2, it.y - it.h / 2, it.w, it.h, 9);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = C.text;
          ctx.fillText(it.text, it.x, it.y + 1);
        }
        const py = g.H - 34;
        const grad = ctx.createLinearGradient(paddle.x - paddle.w / 2, 0, paddle.x + paddle.w / 2, 0);
        grad.addColorStop(0, C.amber); grad.addColorStop(1, C.orange);
        ctx.fillStyle = grad;
        ctx.shadowColor = "rgba(255,122,26,.6)"; ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.roundRect(paddle.x - paddle.w / 2, py, paddle.w, paddle.h, 7);
        ctx.fill();
        ctx.shadowBlur = 0;
        if (combo >= 5) {
          ctx.font = `800 12px ${MONO}`;
          ctx.fillStyle = C.amber;
          ctx.fillText(`combo ×${1 + Math.floor(combo / 5)}`, paddle.x, py + 26);
        }
        ctx.textBaseline = "alphabetic";
      },
    };
  },
});
