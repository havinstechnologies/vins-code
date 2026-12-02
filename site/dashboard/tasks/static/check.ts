// Checks a task's program output (shared by the Tasks page and tests/static-tasks.test.mjs).
//   check.rules   [{ label, line | regex | contains, count? }]  every rule must pass (write tasks)
//   check.output  exact expected output, line by line, trailing spaces ignored (fix tasks)
const lines = (text) => text.replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, ""));
export function checkOutput(check, result) {
  const got = lines(result.out);
  if (!result.ok) return { pass: false, items: [{ ok: false, label: "Program runs without errors" }] };
  if (check.output !== undefined) {
    const want = lines(check.output);
    while (got.length && got.at(-1) === "") got.pop();
    const items = want.map((w, i) => ({ ok: got[i] === w, label: `Line ${i + 1}: ${w}`, got: got[i] }));
    if (got.length > want.length) items.push({ ok: false, label: `No extra lines (got ${got.length - want.length} more)` });
    return { pass: items.every((x) => x.ok), items };
  }
  const items = check.rules.map((rule) => {
    let hits = 0;
    if (rule.line !== undefined) hits = got.filter((l) => l.trim() === rule.line).length;
    else if (rule.regex !== undefined) { const re = new RegExp(rule.regex); hits = got.filter((l) => re.test(l.trim())).length; }
    else if (rule.contains !== undefined) hits = result.out.includes(rule.contains) ? 1 : 0;
    return { ok: hits >= (rule.count || 1), label: rule.label };
  });
  return { pass: items.every((x) => x.ok), items };
}

