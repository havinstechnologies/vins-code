import { runGame, shuffle, choices, el, esc } from "../kit.js";
import { PROMPTS, GOALS, TEMP_MIN, TEMP_MAX, TEMP_STEP, softmax, nucleusSize, temperaturesFor } from "./data.js";

const pct = (p) => `${Math.round(p * 100)}%`;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const START_T = 1.0;

// Bar chart of next-token probabilities. Returns update(probs, { kept }) to redraw it.
function bars(parent, prompt, goal) {
  const wrap = el("div", "gm-bars");
  wrap.append(el("p", "gm-prompt", `${esc(prompt.text)} <span class="gm-blank">___</span>`));
  const rows = prompt.tokens.map((tok) => {
    const row = el("div", "gm-bar");
    row.innerHTML = `<span class="gm-bar-tok">${esc(tok)}</span><span class="gm-bar-track"><span class="gm-bar-fill"></span></span><span class="gm-bar-pct">0%</span>`;
    wrap.append(row);
    return row;
  });
  parent.append(wrap);
  const top = prompt.logits.indexOf(Math.max(...prompt.logits));
  if (goal) {
    const band = el("span", "gm-band");
    band.style.left = `${goal.lo * 100}%`;
    band.style.width = `${(goal.hi - goal.lo) * 100}%`;
    band.title = `Target: ${pct(goal.lo)}–${pct(goal.hi)}`;
    rows[top].querySelector(".gm-bar-track").append(band);
  }
  return (probs, { kept } = {}) => rows.forEach((row, i) => {
    row.querySelector(".gm-bar-fill").style.width = `${probs[i] * 100}%`;
    row.querySelector(".gm-bar-pct").textContent = pct(probs[i]);
    row.dataset.top = i === top ? "true" : "false";
    if (kept) row.dataset.kept = kept.includes(i) ? "true" : "false";
  });
}

function sliderRound(prompt) {
  const goals = GOALS.filter((g) => {
    const temps = temperaturesFor(prompt, g);
    return temps.length && !temps.includes(START_T);
  });
  const goal = pick(goals);
  return { kind: "slider", prompt, goal, temps: temperaturesFor(prompt, goal), label: goal.say };
}
function toppRound(prompt) {
  const temp = pick([0.7, 1.0, 1.5]);
  const p = pick([0.5, 0.8, 0.9, 0.95]);
  return { kind: "topp", prompt, temp, p, label: `Top-p ${p} at temperature ${temp}` };
}
function topkRound(prompt) {
  return { kind: "topk", prompt, temp: 1.0, k: pick([2, 3]), label: "Top-k renormalising" };
}

function renderSlider(round, ctx) {
  const { prompt, goal, temps } = round;
  ctx.stage.append(el("p", "gm-tag", "Temperature"), el("h2", "gm-q", esc(goal.say)));
  const update = bars(ctx.stage, prompt, goal);
  const top = prompt.logits.indexOf(Math.max(...prompt.logits));
  const ctrl = el("div", "gm-slider");
  ctrl.innerHTML = `<label for="gm-temp">Temperature <b class="gm-temp-val">${START_T.toFixed(2)}</b></label>
    <input id="gm-temp" type="range" min="${TEMP_MIN}" max="${TEMP_MAX}" step="${TEMP_STEP}" value="${START_T}">
    <div class="gm-slider-ends"><span>${TEMP_MIN} focused</span><span>${TEMP_MAX} creative</span></div>`;
  const lock = el("button", "primary-action gm-lock", "Lock it in");
  lock.type = "button";
  ctx.stage.append(ctrl, lock);
  const input = ctrl.querySelector("input");
  const show = () => {
    ctrl.querySelector(".gm-temp-val").textContent = Number(input.value).toFixed(2);
    update(softmax(prompt.logits, Number(input.value)));
  };
  input.addEventListener("input", show);
  show();

  const range = temps.length > 1 ? `between ${temps[0].toFixed(2)} and ${temps[temps.length - 1].toFixed(2)}` : `at ${temps[0].toFixed(2)}`;
  const explain = `Temperature divides every score before softmax. Low temperature sharpens the distribution so the top token dominates, and high temperature flattens it. Here, any temperature ${range} works.`;
  let tries = 0;
  lock.addEventListener("click", () => {
    tries += 1;
    const p = softmax(prompt.logits, Number(input.value))[top];
    if (p >= goal.lo && p <= goal.hi) {
      input.disabled = lock.disabled = true;
      ctx.answer(true, { explain, base: [100, 60, 30][tries - 1] });
    } else if (tries < 3) {
      const way = p > goal.hi ? "raise" : "lower";
      ctx.hint(`${esc(prompt.tokens[top])} is at ${pct(p)}. You need ${pct(goal.lo)}–${pct(goal.hi)}, so ${way} the temperature. ${3 - tries} ${3 - tries === 1 ? "try" : "tries"} left.`);
    } else {
      input.disabled = lock.disabled = true;
      ctx.answer(false, { explain });
    }
  });
  input.focus();
  return { explain };
}

function renderTopp(round, ctx) {
  const { prompt, temp, p } = round;
  const probs = softmax(prompt.logits, temp);
  const n = nucleusSize(probs, p);
  ctx.stage.append(el("p", "gm-tag", `Top-p · temperature ${temp}`), el("h2", "gm-q", `With top-p = ${p}, how many tokens can still be picked?`));
  const update = bars(ctx.stage, prompt);
  update(probs);
  const order = probs.map((v, i) => i).sort((a, b) => probs[b] - probs[a]);
  let sum = 0;
  const steps = order.slice(0, n).map((i) => { sum += probs[i]; return `${esc(prompt.tokens[i])} → ${pct(sum)}`; });
  const explain = `Top-p keeps the most likely tokens until their total reaches ${pct(p)}: ${steps.join(", ")}. That's ${n} token${n === 1 ? "" : "s"}, and the rest can never be sampled.`;
  const options = shuffle([n, ...shuffle([1, 2, 3, 4, 5].filter((v) => v !== n)).slice(0, 3)]);
  const right = options.indexOf(n);
  const list = choices(ctx.stage, options.map(String), (i) => {
    list.mark(right, "ok");
    if (i !== right) list.mark(i, "bad");
    update(probs, { kept: order.slice(0, n) });
    ctx.answer(i === right, { explain });
  });
  return { onKey: list.keyHandler, explain };
}

function renderTopk(round, ctx) {
  const { prompt, temp, k } = round;
  const probs = softmax(prompt.logits, temp);
  const order = probs.map((v, i) => i).sort((a, b) => probs[b] - probs[a]);
  const keptSum = order.slice(0, k).reduce((s, i) => s + probs[i], 0);
  const top = order[0];
  const answer = pct(probs[top] / keptSum);
  ctx.stage.append(el("p", "gm-tag", `Top-k · temperature ${temp}`),
    el("h2", "gm-q", `With top-k = ${k}, only the ${k} likeliest tokens stay and their probabilities are rescaled to add up to 100%. How likely is ${esc(prompt.tokens[top])} now?`));
  const update = bars(ctx.stage, prompt);
  update(probs);
  const pool = [pct(probs[top]), pct(keptSum), pct(1 / k), "100%", pct(Math.min(1, probs[top] * 1.5))];
  const options = shuffle([answer, ...shuffle([...new Set(pool)].filter((o) => o !== answer)).slice(0, 3)]);
  const right = options.indexOf(answer);
  const explain = `The top ${k} tokens add up to ${pct(keptSum)}. Dividing ${esc(prompt.tokens[top])}'s ${pct(probs[top])} by ${pct(keptSum)} gives ${answer}.`;
  const list = choices(ctx.stage, options, (i) => {
    list.mark(right, "ok");
    if (i !== right) list.mark(i, "bad");
    const kept = order.slice(0, k);
    update(probs.map((v, j) => (kept.includes(j) ? v / keptSum : 0)), { kept });
    ctx.answer(i === right, { explain });
  });
  return { onKey: list.keyHandler, explain };
}

runGame({
  id: "temperature-lab",
  root: document.getElementById("gm-root"),
  title: "Temperature Lab",
  how: [
    "An LLM gives every possible next token a probability. Settings like temperature, top-k and top-p reshape those odds.",
    "Slider rounds: move the temperature until the top token lands in the target band. 3 tries.",
    "Question rounds: work out what top-p and top-k leave behind. 8 rounds, no timer.",
  ],
  makeRounds() {
    const ps = shuffle(PROMPTS);
    const at = (i) => ps[i % ps.length];
    return [sliderRound(at(0)), toppRound(at(1)), sliderRound(at(2)), topkRound(at(3)),
      sliderRound(at(1)), toppRound(at(2)), sliderRound(at(3)), topkRound(at(0))];
  },
  render(round, ctx) {
    if (round.kind === "slider") return renderSlider(round, ctx);
    if (round.kind === "topp") return renderTopp(round, ctx);
    return renderTopk(round, ctx);
  },
});
