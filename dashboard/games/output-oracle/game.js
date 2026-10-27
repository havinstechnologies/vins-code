import { runGame, shuffle, choices, highlight, el, esc } from "../kit.js";
import { SNIPPETS } from "./data.js";

runGame({
  id: "output-oracle",
  root: document.getElementById("gm-root"),
  title: "Output Oracle",
  how: [
    "Read the Python snippet and pick exactly what it prints.",
    "10 rounds, 20 seconds each. Answer faster for a time bonus.",
    "Three right in a row starts a streak bonus. Keys 1–4 pick an answer.",
  ],
  timeLimit: 20,
  makeRounds: () => shuffle(SNIPPETS).slice(0, 10).map((s) => ({ ...s, label: s.topic, options: shuffle([s.answer, ...s.wrong]) })),
  render(round, ctx) {
    ctx.stage.append(
      el("p", "gm-tag", esc(round.topic)),
      el("h2", "gm-q", "What does this print?"),
      el("pre", "gm-code", highlight(round.code)),
    );
    const right = round.options.indexOf(round.answer);
    const explain = `It prints <code class="gm-out">${esc(round.answer).replace(/\n/g, "↵")}</code>. ${round.why}`;
    const list = choices(ctx.stage, round.options, (i) => {
      list.mark(right, "ok");
      if (i !== right) list.mark(i, "bad");
      ctx.answer(i === right, { explain });
    }, { mono: true });
    return { onKey: list.keyHandler, reveal: () => { list.lock(); list.mark(right, "ok"); }, explain };
  },
});
