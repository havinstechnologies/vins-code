// Temperature Lab: next-token probabilities and how temperature, top-k and top-p reshape them.
// Each prompt has made-up logits (raw scores) for its five candidate tokens.
export const PROMPTS = [
  { text: "The cloud with the biggest market share is", tokens: ["AWS", "Azure", "Google", "Oracle", "IBM"], logits: [3.0, 2.2, 1.6, 0.4, 0.1] },
  { text: "To package an app with its dependencies, use", tokens: ["Docker", "a VM", "Python", "zip", "Git"], logits: [3.4, 1.9, 1.2, 0.8, 0.3] },
  { text: "The best language for data science is", tokens: ["Python", "R", "SQL", "Julia", "Scala"], logits: [2.6, 2.1, 1.9, 1.0, 0.6] },
  { text: "A large language model predicts the next", tokens: ["token", "word", "sentence", "image", "byte"], logits: [3.2, 2.5, 0.9, 0.2, 0.1] },
];

export const TEMP_MIN = 0.1, TEMP_MAX = 2.0, TEMP_STEP = 0.05;

export function softmax(logits, temp) {
  const z = logits.map((l) => l / temp);
  const m = Math.max(...z);
  const e = z.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}

// Number of tokens kept by nucleus (top-p) sampling: the smallest set of top tokens whose probabilities add up to at least p.
export function nucleusSize(probs, p) {
  const sorted = [...probs].sort((a, b) => b - a);
  let sum = 0;
  for (let i = 0; i < sorted.length; i++) {
    sum += sorted[i];
    if (sum >= p - 1e-9) return i + 1;
  }
  return sorted.length;
}

// Slider rounds: get the top token's probability into [lo, hi].
// Rounds only use goals the prompt can reach; tests/games.test.mjs checks every prompt has at least two.
export const GOALS = [
  { lo: 0.8, hi: 1.0, say: "Make the top token at least 80% likely, so the model is confident." },
  { lo: 0.0, hi: 0.35, say: "Spread it out: get the top token below 35%." },
  { lo: 0.45, hi: 0.6, say: "Land the top token between 45% and 60%." },
  { lo: 0.6, hi: 0.75, say: "Land the top token between 60% and 75%." },
];

// Slider temperatures (rounded to the step) that put the top token's probability inside the goal.
export function temperaturesFor(prompt, goal) {
  const out = [];
  for (let t = TEMP_MIN; t <= TEMP_MAX + 1e-9; t += TEMP_STEP) {
    const temp = Math.round(t * 100) / 100;
    const top = Math.max(...softmax(prompt.logits, temp));
    if (top >= goal.lo && top <= goal.hi) out.push(temp);
  }
  return out;
}
