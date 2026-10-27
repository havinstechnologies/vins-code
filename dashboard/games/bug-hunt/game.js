import { runGame, shuffle, highlight, el, esc } from "../kit.js";
import { BUGS } from "./data.js";

runGame({
  id: "bug-hunt",
  root: document.getElementById("gm-root"),
  title: "Bug Hunt",
  how: [
    "Each program has exactly one wrong line. Click it.",
    "You get two tries: 100 points on the first, 50 on the second.",
    "8 rounds, 45 seconds each. Read the goal first.",
  ],
  timeLimit: 45,
  makeRounds: () => shuffle(BUGS).slice(0, 8).map((b) => ({ ...b, label: b.goal })),
  render(round, ctx) {
    ctx.stage.append(el("p", "gm-tag", "Goal"), el("h2", "gm-q", esc(round.goal)));
    const code = el("ol", "gm-code gm-lines");
    code.setAttribute("aria-label", "Program lines. Pick the wrong one.");
    let tries = 0, done = false;
    const buttons = round.lines.map((line, i) => {
      const li = el("li");
      const b = el("button", "gm-line", `<span class="gm-ln" aria-hidden="true">${i + 1}</span><span class="gm-src">${highlight(line) || " "}</span>`);
      b.type = "button";
      b.addEventListener("click", () => pick(i));
      li.append(b);
      code.append(li);
      return b;
    });
    ctx.stage.append(code);
    const explain = `Line ${round.bug + 1} should be <code class="gm-out">${esc(round.fix.trim())}</code>. ${round.why}`;

    function showFix() {
      done = true;
      buttons.forEach((b) => (b.disabled = true));
      buttons[round.bug].dataset.state = "ok";
      const fixed = el("li", "gm-fixline");
      fixed.innerHTML = `<span class="gm-line" data-state="fix"><span class="gm-ln" aria-hidden="true">✓</span><span class="gm-src">${highlight(round.fix)}</span></span>`;
      buttons[round.bug].parentElement.after(fixed);
    }
    function pick(i) {
      if (done) return;
      tries += 1;
      if (i === round.bug) {
        showFix();
        ctx.answer(true, { explain, base: tries === 1 ? 100 : 50 });
      } else if (tries < 2) {
        buttons[i].dataset.state = "bad";
        buttons[i].disabled = true;
        ctx.hint("Line " + (i + 1) + " is fine. One more try.");
      } else {
        buttons[i].dataset.state = "bad";
        showFix();
        ctx.answer(false, { explain });
      }
    }
    return { reveal: showFix, explain };
  },
});
