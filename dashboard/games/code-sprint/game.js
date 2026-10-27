import { arcade, C, MONO, rand, pick, esc } from "../arcade.js";
import { LINES } from "./data.js";

const TIERS = [LINES.slice(0, 15), LINES.slice(15, 30), LINES.slice(30)];

arcade({
  id: "code-sprint",
  root: document.getElementById("gm-root"),
  title: "Code Sprint",
  how: [
    "Lines of Python fall from the top. Type one exactly, spaces and symbols included, to clear it.",
    "Longer lines score more. A line that lands costs a life.",
    "Lines get longer and faster as time runs down. Esc pauses.",
  ],
  duration: 90,
  typing: true,
  create(g) {
    let lines = [], spawnIn = 0.3, combo = 0, typed = "";
    const fs = () => (g.W < 600 ? 12 : 15);
    g.rule("Type the falling code. What each line does appears here.");

    function spawn() {
      const level = g.elapsed / 90;
      const tier = Math.random() < level * 0.9 ? (Math.random() < level ? 2 : 1) : 0;
      const onScreen = new Set(lines.map((l) => l.code));
      const options = TIERS[tier].filter(([code]) => !onScreen.has(code));
      if (!options.length) return;
      const [code, means] = pick(options);
      const w = code.length * fs() * 0.62 + 22;
      lines.push({ code, means, w, x: rand(w / 2 + 8, Math.max(w / 2 + 8, g.W - w / 2 - 8)), y: -16 });
    }
    // The target is the lowest line that starts with what has been typed.
    const target = () => (typed ? lines.filter((l) => l.code.startsWith(typed)).sort((a, b) => b.y - a.y)[0] : null);

    return {
      onType(value) {
        // Phone keyboards may type curly quotes; Python needs straight ones.
        typed = value.replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'");
        const t = target();
        g.input.parentElement.dataset.state = typed && !t ? "bad" : "ok";
        if (typed && !t) combo = 0;
        if (t && t.code === typed) {
          combo += 1;
          g.add(t.code.length * 2 * (1 + Math.floor(combo / 4)), t.x, t.y);
          g.rule(`<code>${esc(t.code)}</code> ${esc(t.means)}`);
          lines = lines.filter((l) => l !== t);
          g.input.value = typed = "";
        }
      },
      update(dt) {
        const level = g.elapsed / 90;
        spawnIn -= dt;
        if (spawnIn <= 0) { spawn(); spawnIn = Math.max(1.6, 3.2 - level * 1.8); }
        const speed = (26 + level * 30) * (g.H / 480);
        for (const l of lines) {
          l.y += speed * dt;
          if (l.y > g.H - 10) {
            l.done = true;
            combo = 0;
            g.hurt(l.x, g.H - 30);
            g.lesson(l.code, `<code>${esc(l.code)}</code> ${esc(l.means)}.`);
            if (target() === l || (typed && l.code.startsWith(typed))) g.input.value = typed = "";
          }
        }
        lines = lines.filter((l) => !l.done);
      },
      draw(ctx) {
        // Danger line
        ctx.fillStyle = "rgba(255,107,107,.18)";
        ctx.fillRect(0, g.H - 10, g.W, 10);
        const t = target();
        ctx.textBaseline = "middle";
        ctx.font = `700 ${fs()}px ${MONO}`;
        for (const l of lines) {
          const hot = l === t;
          ctx.fillStyle = C.panel;
          ctx.strokeStyle = hot ? C.amber : C.line;
          ctx.lineWidth = hot ? 2 : 1.5;
          ctx.beginPath();
          ctx.roundRect(l.x - l.w / 2, l.y - 16, l.w, 32, 9);
          ctx.fill(); ctx.stroke();
          ctx.textAlign = "left";
          const x0 = l.x - ctx.measureText(l.code).width / 2;
          if (hot) {
            ctx.fillStyle = C.amber;
            ctx.fillText(typed, x0, l.y + 1);
            ctx.fillStyle = C.text;
            ctx.fillText(l.code.slice(typed.length), x0 + ctx.measureText(typed).width, l.y + 1);
          } else {
            ctx.fillStyle = C.text;
            ctx.fillText(l.code, x0, l.y + 1);
          }
        }
        ctx.textBaseline = "alphabetic";
      },
    };
  },
});
