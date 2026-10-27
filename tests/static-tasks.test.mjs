// Checks every Static task with local python3 and the same checker the page uses:
// the starter must fail and the reference solution must pass. Each topic quiz has 5 well-formed questions.
//   node tests/static-tasks.test.mjs
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TOPICS } from "../dashboard/tasks/static/tasks-data.js";
import { checkOutput } from "../dashboard/tasks/static/check.js";

const solutions = JSON.parse(readFileSync(new URL("./static-tasks-solutions.json", import.meta.url), "utf8"));
// Like the page: input() prompts are not echoed when stdin is supplied.
const PRELUDE = 'import builtins, sys\nbuiltins.input = lambda p="": sys.stdin.readline().rstrip("\\n")\n';

function run(code, stdin = "") {
  const dir = mkdtempSync(join(tmpdir(), "st-"));
  try {
    writeFileSync(join(dir, "main.py"), PRELUDE + `exec(compile(open("task.py").read(), "main.py", "exec"))\n`);
    writeFileSync(join(dir, "task.py"), code);
    const r = spawnSync("python3", ["main.py"], { cwd: dir, input: stdin, encoding: "utf8", timeout: 5000 });
    return { ok: r.status === 0, out: r.stdout + (r.status === 0 ? "" : r.stderr) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

let failures = 0;
TOPICS.forEach((topic, i) => {
  for (const kind of ["write", "fix"]) {
    const task = topic[kind];
    const verdict = (code) => checkOutput(task.check, run(code, task.check.stdin || "")).pass;
    const starterPasses = verdict(task.starter);
    const solutionPasses = verdict(solutions[i][kind]);
    const ok = !starterPasses && solutionPasses;
    if (!ok) failures++;
    console.log(`${ok ? "ok  " : "FAIL"} ${i + 1}. ${topic.title} / ${kind}` +
      (starterPasses ? "  (starter already passes)" : "") +
      (solutionPasses ? "" : "  (solution fails)"));
    if (!solutionPasses) console.log(run(solutions[i][kind], task.check.stdin || "").out);
  }
});
TOPICS.forEach((topic, i) => {
  const quiz = topic.quiz || [];
  const ok = quiz.length === 5 && quiz.every((q) => q.q && q.why && q.options.length === 4 && new Set(q.options).size === 4 && q.answer >= 0 && q.answer < 4);
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${i + 1}. ${topic.title} / quiz`);
});
// Subtopics (one file per Day): write/fix like above, and a 10-question test.
const subSolutions = JSON.parse(readFileSync(new URL("./static-subtopics-solutions.json", import.meta.url), "utf8"));
for (const [day, sols] of Object.entries(subSolutions)) {
  const subs = (await import(`../dashboard/tasks/static/subtopics/day-${day}.js`)).default;
  if (subs.map((x) => x.title).join() !== TOPICS[day - 1].subtopics.join()) { failures++; console.log(`FAIL Day ${day}: subtopic titles differ from tasks-data.js`); }
  subs.forEach((sub, i) => {
    for (const kind of ["write", "fix"]) {
      const task = sub[kind];
      const verdict = (code) => checkOutput(task.check, run(code, task.check.stdin || "")).pass;
      const starterPasses = verdict(task.starter), solutionPasses = verdict(sols[i][kind]);
      const ok = !starterPasses && solutionPasses;
      if (!ok) failures++;
      console.log(`${ok ? "ok  " : "FAIL"} Day ${day}.${i + 1} ${sub.title} / ${kind}` + (starterPasses ? "  (starter already passes)" : "") + (solutionPasses ? "" : "  (solution fails)"));
      if (!solutionPasses) console.log(run(sols[i][kind], task.check.stdin || "").out);
    }
    // Options and explanations are shown as plain text, so HTML entities would appear literally.
    const ok = sub.test.length === 10 && sub.test.every((q) => q.q && q.why && q.options.length === 4 && new Set(q.options).size === 4
      && q.answer >= 0 && q.answer < 4 && ![...q.options, q.why].some((t) => /&(lt|gt|amp|quot);/.test(t)));
    if (!ok) failures++;
    console.log(`${ok ? "ok  " : "FAIL"} Day ${day}.${i + 1} ${sub.title} / test`);
  });
}
console.log(failures ? `\n${failures} failing` : "\nall tasks ok");
process.exit(failures ? 1 : 0);
