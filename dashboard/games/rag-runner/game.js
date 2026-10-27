import { arcade, C, SANS, rand, pick, shuffle, wrap, esc } from "../arcade.js";
import { QUERIES, NEED } from "./data.js";

const QUERY_TIME = 16; // seconds to gather context for one question

arcade({
  id: "rag-runner",
  root: document.getElementById("gm-root"),
  title: "RAG Runner",
  how: [
    "You're the retriever in a RAG pipeline. A user question appears at the top.",
    `Steer the glowing orb with your mouse, your finger, or the arrow keys / WASD. Grab ${NEED} chunks that help answer the question before its timer runs out.`,
    "Irrelevant chunks cost points and 2 seconds. A question you can't answer in time costs a life.",
  ],
  duration: 90,
  create(g) {
    const queue = shuffle(QUERIES);
    let qi = -1, query, got, left, chunks = [], answered = 0;
    const orb = { x: g.W / 2, y: g.H * 0.6, r: 13 };
    const fs = () => (g.W < 600 ? 11.5 : 13);

    function makeChunk(relevant) {
      const pool = relevant
        ? query.chunks.filter((t) => !got.includes(t) && !chunks.some((c) => c.text === t))
        : queue.filter((q) => q !== query).flatMap((q) => q.chunks).filter((t) => !chunks.some((c) => c.text === t));
      if (!pool.length) return;
      const text = pick(pool);
      const top = 70;
      let x, y, tries = 0;
      do { x = rand(90, g.W - 90); y = rand(top + 30, g.H - 30); tries++; } while (tries < 30 && (Math.hypot(x - orb.x, y - orb.y) < 140 || chunks.some((c) => Math.abs(c.x - x) < 150 && Math.abs(c.y - y) < 50)));
      const a = rand(0, Math.PI * 2), v = rand(22, 40) * (1 + g.elapsed / 120);
      chunks.push({ text, relevant, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 120, h: 30, born: 0 });
    }
    function fill() {
      const want = g.W < 600 ? 6 : 8;
      while (chunks.filter((c) => c.relevant).length < Math.min(2, NEED - got.length + 1) && query.chunks.some((t) => !got.includes(t) && !chunks.some((c) => c.text === t))) makeChunk(true);
      while (chunks.length < want) makeChunk(false);
    }
    function nextQuery() {
      qi += 1;
      query = queue[qi % queue.length];
      got = []; left = QUERY_TIME;
      chunks = [];
      g.rule(`<span class="ar-rule-tag">Question</span> ${esc(query.q)}`);
      fill();
    }
    nextQuery();

    return {
      update(dt) {
        // Steering: keys move at a fixed speed, otherwise the orb follows the pointer.
        const k = g.keys;
        const kx = (k.has("arrowright") || k.has("d")) - (k.has("arrowleft") || k.has("a"));
        const ky = (k.has("arrowdown") || k.has("s")) - (k.has("arrowup") || k.has("w"));
        if (kx || ky) { const n = Math.hypot(kx, ky); orb.x += (kx / n) * 300 * dt; orb.y += (ky / n) * 300 * dt; }
        else if (g.pointer.active) { orb.x += (g.pointer.x - orb.x) * Math.min(1, dt * 8); orb.y += (g.pointer.y - orb.y) * Math.min(1, dt * 8); }
        orb.x = Math.max(orb.r, Math.min(g.W - orb.r, orb.x));
        orb.y = Math.max(60 + orb.r, Math.min(g.H - orb.r, orb.y));

        left -= dt;
        if (left <= 0) {
          g.hurt(g.W / 2, 90, "Not enough context");
          g.lesson(query.q, `“${esc(query.q)}” needed chunks like: ${query.chunks.slice(0, 2).map((t) => `“${esc(t)}”`).join(", ")}.`);
          nextQuery();
          return;
        }
        for (const c of chunks) {
          c.born += dt;
          c.x += c.vx * dt; c.y += c.vy * dt;
          if (c.x - c.w / 2 < 0 && c.vx < 0 || c.x + c.w / 2 > g.W && c.vx > 0) c.vx *= -1;
          if (c.y - c.h / 2 < 60 && c.vy < 0 || c.y + c.h / 2 > g.H && c.vy > 0) c.vy *= -1;
          // Circle vs rounded box: closest point on the box to the orb.
          const px = Math.max(c.x - c.w / 2, Math.min(orb.x, c.x + c.w / 2)), py = Math.max(c.y - c.h / 2, Math.min(orb.y, c.y + c.h / 2));
          if (c.born > 0.4 && Math.hypot(px - orb.x, py - orb.y) < orb.r) {
            c.done = true;
            if (c.relevant) {
              got.push(c.text);
              g.add(20, c.x, c.y, "+20 relevant");
            } else {
              left -= 2;
              g.add(-10, c.x, c.y, "Off-topic −10");
              g.lesson(c.text, `“${esc(c.text)}” doesn't help with “${esc(query.q)}”. Irrelevant context makes answers worse.`);
            }
          }
        }
        // Chunks bounce off each other so their text never overlaps.
        for (let i = 0; i < chunks.length; i++) {
          for (let j = i + 1; j < chunks.length; j++) {
            const a = chunks[i], b = chunks[j];
            const ox = (a.w + b.w) / 2 + 6 - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 + 6 - Math.abs(a.y - b.y);
            if (ox <= 0 || oy <= 0) continue;
            if (ox < oy) {
              const d = a.x < b.x ? -1 : 1;
              a.x += d * ox / 2; b.x -= d * ox / 2;
              if ((a.vx - b.vx) * d < 0) [a.vx, b.vx] = [b.vx, a.vx];
            } else {
              const d = a.y < b.y ? -1 : 1;
              a.y += d * oy / 2; b.y -= d * oy / 2;
              if ((a.vy - b.vy) * d < 0) [a.vy, b.vy] = [b.vy, a.vy];
            }
          }
        }
        for (const c of chunks) {
          c.x = Math.max(c.w / 2, Math.min(g.W - c.w / 2, c.x));
          c.y = Math.max(60 + c.h / 2, Math.min(g.H - c.h / 2, c.y));
        }
        chunks = chunks.filter((c) => !c.done);
        if (got.length >= NEED) {
          answered += 1;
          g.add(30 + Math.round(left * 4), g.W / 2, 100, `Grounded answer! +${30 + Math.round(left * 4)}`);
          nextQuery();
          return;
        }
        fill();
      },
      draw(ctx) {
        // Question timer and context slots
        ctx.fillStyle = "rgba(255,255,255,.06)";
        ctx.fillRect(12, 14, g.W - 24, 6);
        ctx.fillStyle = left < 5 ? C.red : C.cyan;
        ctx.fillRect(12, 14, (g.W - 24) * Math.max(0, left / QUERY_TIME), 6);
        ctx.font = `700 12px ${SANS}`; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillStyle = C.dim;
        ctx.fillText("Context", 12, 42);
        for (let i = 0; i < NEED; i++) {
          ctx.strokeStyle = i < got.length ? C.green : C.line;
          ctx.fillStyle = i < got.length ? "rgba(83,230,157,.25)" : "transparent";
          ctx.beginPath(); ctx.roundRect(72 + i * 26, 33, 20, 18, 5); ctx.fill(); ctx.stroke();
        }
        ctx.textAlign = "right"; ctx.fillText(`Answered ${answered}`, g.W - 12, 42);
        ctx.strokeStyle = "rgba(255,255,255,.06)"; ctx.beginPath(); ctx.moveTo(0, 60.5); ctx.lineTo(g.W, 60.5); ctx.stroke();

        ctx.font = `650 ${fs()}px ${SANS}`; ctx.textAlign = "center";
        const maxW = g.W < 600 ? 130 : 180;
        for (const c of chunks) {
          const lines = wrap(ctx, c.text, maxW - 18, 3);
          c.w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20;
          c.h = lines.length * (fs() + 4) + 12;
          ctx.globalAlpha = Math.min(1, c.born / 0.4);
          ctx.fillStyle = C.panel; ctx.strokeStyle = C.line; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.roundRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, 9); ctx.fill(); ctx.stroke();
          ctx.fillStyle = C.text;
          lines.forEach((l, i) => ctx.fillText(l, c.x, c.y - ((lines.length - 1) * (fs() + 4)) / 2 + i * (fs() + 4) + 1));
        }
        ctx.globalAlpha = 1;

        const glow = ctx.createRadialGradient(orb.x, orb.y, 2, orb.x, orb.y, orb.r * 3);
        glow.addColorStop(0, "rgba(255,176,0,.55)"); glow.addColorStop(1, "rgba(255,122,26,0)");
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(orb.x, orb.y, orb.r * 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = C.amber;
        ctx.beginPath(); ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2); ctx.fill();
        ctx.textBaseline = "alphabetic";
      },
    };
  },
});
