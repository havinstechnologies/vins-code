// Checks the Games content: every Output Oracle answer and Bug Hunt fix against real python3,
// option sets for the multiple-choice games, and that Temperature Lab goals are reachable.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SNIPPETS } from "../dashboard/games/output-oracle/data.js";
import { BUGS } from "../dashboard/games/bug-hunt/data.js";
import { SCENARIOS } from "../dashboard/games/technique-match/data.js";
import { PROMPTS, GOALS, softmax, nucleusSize, temperaturesFor } from "../dashboard/games/temperature-lab/data.js";

const dir = mkdtempSync(join(tmpdir(), "games-"));
function run(code) {
  const file = join(dir, "main.py");
  writeFileSync(file, code);
  try {
    return { ok: true, out: execFileSync("python3", ["-I", file], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 5000 }) };
  } catch (e) {
    return { ok: false, out: String(e.stdout || "") };
  }
}

try {
  for (const s of SNIPPETS) {
    const r = run(s.code);
    assert.ok(r.ok, `snippet fails: ${s.code}`);
    assert.equal(r.out.replace(/\n$/, ""), s.answer, `wrong answer for: ${s.code}`);
    assert.equal(new Set([s.answer, ...s.wrong]).size, 4, `duplicate options: ${s.code}`);
  }
  console.log(`ok - ${SNIPPETS.length} Output Oracle snippets`);

  for (const b of BUGS) {
    const fixed = b.lines.map((l, i) => (i === b.bug ? b.fix : l)).join("\n") + "\n";
    const good = run(fixed);
    assert.ok(good.ok, `fixed program fails: ${b.goal}`);
    assert.equal(good.out.trimEnd(), b.expect, `fixed output wrong: ${b.goal}`);
    const bad = run(b.lines.join("\n") + "\n");
    assert.ok(!bad.ok || bad.out.trimEnd() !== b.expect, `bug doesn't change the output: ${b.goal}`);
  }
  console.log(`ok - ${BUGS.length} Bug Hunt programs`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

for (const s of SCENARIOS) assert.equal(new Set([s.answer, ...s.wrong]).size, 4, `duplicate options: ${s.text}`);
assert.ok(SCENARIOS.length >= 10);
console.log(`ok - ${SCENARIOS.length} Technique Match scenarios`);

for (const p of PROMPTS) {
  assert.equal(p.tokens.length, p.logits.length);
  // Same filter as game.js: reachable, and not already met at the starting temperature of 1.0.
  const reachable = GOALS.filter((g) => { const t = temperaturesFor(p, g); return t.length && !t.includes(1); });
  assert.ok(reachable.length >= 2, `too few reachable goals: ${p.text}`);
  const probs = softmax(p.logits, 1);
  assert.ok(Math.abs(probs.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  assert.equal(nucleusSize(probs, 1), p.tokens.length);
}
assert.equal(nucleusSize([0.5, 0.3, 0.2], 0.8), 2);
console.log(`ok - ${PROMPTS.length} Temperature Lab prompts`);
