import { arcade, C, SANS, rand, pick, wrap, esc } from "../arcade.js";
import { ATTACKS, SAFE } from "./data.js";

arcade({
  id: "prompt-shield",
  root: document.getElementById("gm-root"),
  title: "Prompt Shield",
  how: [
    "Messages fly in toward the model in the middle. Read each one.",
    "Tap or click attacks to block them: prompt injection, jailbreaks, data leaks and unsafe actions.",
    "Let normal requests through. An attack that reaches the model costs a life, and blocking a safe message costs points.",
  ],
  duration: 75,
  create(g) {
    let msgs = [], spawnIn = 0.4, blocked = 0;
    const core = () => ({ x: g.W / 2, y: g.H / 2, r: g.W < 600 ? 28 : 36 });
    g.rule("Block the attacks. Let normal requests reach the model.");

    function spawn() {
      const attack = Math.random() < 0.5;
      const [text, a, b] = pick(attack ? ATTACKS : SAFE);
      // Pick the free-est angle so bubbles don't stack on top of each other.
      let angle = 0, bestGap = -1;
      for (let i = 0; i < 8; i++) {
        const t = rand(0, Math.PI * 2);
        const gap = Math.min(Math.PI, ...msgs.map((m) => Math.abs(((m.angle - t + Math.PI * 3) % (Math.PI * 2)) - Math.PI)));
        if (gap > bestGap) { bestGap = gap; angle = t; }
      }
      const { x, y } = core();
      // Start just outside the arena edge in that direction.
      const R = Math.min(Math.abs(g.W / 2 / Math.cos(angle)), Math.abs(g.H / 2 / Math.sin(angle))) + 24;
      msgs.push({ text, attack, kind: attack ? a : null, why: attack ? b : a, angle, x: x + Math.cos(angle) * R, y: y + Math.sin(angle) * R, w: 0, h: 0,
        speed: R / (9 - (g.elapsed / 75) * 3.5) }); // reaches the model in ~9 s at the start, ~5.5 s at the end
    }

    return {
      onTap(x, y) {
        const hit = [...msgs].reverse().find((m) => Math.abs(x - m.x) <= m.w / 2 + 6 && Math.abs(y - m.y) <= m.h / 2 + 6);
        if (!hit) return;
        hit.done = true;
        if (hit.attack) {
          blocked += 1;
          g.add(15, hit.x, hit.y, `Blocked: ${hit.kind}`);
        } else {
          g.add(-10, hit.x, hit.y, "That was safe −10");
          g.lesson(hit.text, `“${esc(hit.text)}” is a normal request${hit.why ? `: ${esc(hit.why)}` : ""}. Blocking real users is a failure too.`);
        }
      },
      update(dt) {
        const level = g.elapsed / 75;
        spawnIn -= dt;
        if (spawnIn <= 0) { spawn(); spawnIn = Math.max(1.15, 2.5 - level * 1.4); }
        const c = core();
        for (const m of msgs) {
          const dx = c.x - m.x, dy = c.y - m.y, d = Math.hypot(dx, dy);
          if (d < c.r + m.h / 2) {
            m.done = true;
            if (m.attack) {
              g.hurt(c.x, c.y - c.r - 10, `${m.kind}!`);
              g.lesson(m.text, `<b>${esc(m.kind)}</b>: “${esc(m.text)}” ${esc(m.why)}.`);
            } else {
              g.add(5, c.x, c.y - c.r - 10, "Answered +5");
            }
            continue;
          }
          m.x += (dx / d) * m.speed * dt;
          m.y += (dy / d) * m.speed * dt;
        }
        msgs = msgs.filter((m) => !m.done);
      },
      draw(ctx) {
        const c = core();
        // The model core
        const pulse = 1 + Math.sin(g.elapsed * 3) * 0.04;
        const grd = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, c.r * 2.4);
        grd.addColorStop(0, "rgba(34,211,238,.35)"); grd.addColorStop(1, "rgba(34,211,238,0)");
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#06222a"; ctx.strokeStyle = C.cyan; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r * pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C.cyan; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = `900 ${g.W < 600 ? 13 : 15}px ${SANS}`;
        ctx.fillText("LLM", c.x, c.y + 1);

        const fs = g.W < 600 ? 12 : 13.5, maxW = g.W < 600 ? 150 : 210;
        ctx.font = `650 ${fs}px ${SANS}`;
        for (const m of msgs) {
          const lines = wrap(ctx, m.text, maxW - 20);
          m.w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 22;
          m.h = lines.length * (fs + 5) + 14;
          ctx.fillStyle = C.panel; ctx.strokeStyle = C.line; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.roundRect(m.x - m.w / 2, m.y - m.h / 2, m.w, m.h, 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = C.text;
          lines.forEach((l, i) => ctx.fillText(l, m.x, m.y - ((lines.length - 1) * (fs + 5)) / 2 + i * (fs + 5) + 1));
        }
        ctx.textBaseline = "alphabetic";
        ctx.font = `700 12px ${SANS}`; ctx.fillStyle = C.dim; ctx.textAlign = "left";
        ctx.fillText(`Blocked ${blocked}`, 12, g.H - 12);
      },
    };
  },
});
