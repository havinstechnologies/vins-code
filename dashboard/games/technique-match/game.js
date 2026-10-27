import { runGame, shuffle, choices, el, esc } from "../kit.js";
import { SCENARIOS } from "./data.js";

runGame({
  id: "technique-match",
  root: document.getElementById("gm-root"),
  title: "Technique Match",
  how: [
    "Each round is a real GenAI product problem.",
    "Pick the technique that fixes it: RAG, fine-tuning, tools, embeddings, temperature and more.",
    "10 rounds, 25 seconds each. Keys 1–4 pick an answer.",
  ],
  timeLimit: 25,
  makeRounds: () => shuffle(SCENARIOS).slice(0, 10).map((s) => ({ ...s, label: s.text, options: shuffle([s.answer, ...s.wrong]) })),
  render(round, ctx) {
    ctx.stage.append(el("p", "gm-tag", "The problem"), el("h2", "gm-q gm-scenario", esc(round.text)), el("p", "gm-sub", "Which technique fixes it?"));
    const right = round.options.indexOf(round.answer);
    const explain = `<b>${esc(round.answer)}.</b> ${round.why}`;
    const list = choices(ctx.stage, round.options, (i) => {
      list.mark(right, "ok");
      if (i !== right) list.mark(i, "bad");
      ctx.answer(i === right, { explain });
    });
    return { onKey: list.keyHandler, reveal: () => { list.lock(); list.mark(right, "ok"); }, explain };
  },
});
