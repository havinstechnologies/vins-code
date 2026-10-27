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
console.log(failures ? `\n${failures} failing` : "\nall tasks ok");
process.exit(failures ? 1 : 0);
