// Checks the Games content against real python3: every Py Catcher item really does (or doesn't) fit its rule,
// and every Code Sprint line is valid Python. Also sanity-checks the GenAI game data.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { RULES } from "../dashboard/games/py-catcher/data.js";
import { LINES } from "../dashboard/games/code-sprint/data.js";
import { ATTACKS, SAFE } from "../dashboard/games/prompt-shield/data.js";
import { QUERIES, NEED } from "../dashboard/games/rag-runner/data.js";

const CHECK = String.raw`
import json, keyword, sys
data = json.load(sys.stdin)

def mutable(v):
    try:
        hash(v)
        return False
    except TypeError:
        return True

TESTS = {
    "name": lambda s: s.isidentifier() and not keyword.iskeyword(s),
    "mutable": lambda s: mutable(eval(s)),
    "truthy": lambda s: bool(eval(s)),
    "keyword": keyword.iskeyword,
    "ten": lambda s: type(eval(s)) in (int, float) and eval(s) == 10,
}
bad = []
for rule in data["rules"]:
    fits = TESTS[rule["id"]]
    bad += [f"{rule['id']}: {t} should fit" for t, _ in rule["ok"] if not fits(t)]
    bad += [f"{rule['id']}: {t} should not fit" for t, _ in rule["no"] if fits(t)]
for code, _ in data["lines"]:
    # Each line goes inside a loop in a function, so return / break / await are legal.
    body = code + "\n            pass\n" if code.endswith(":") else code + "\n"
    if code == "try:":
        body += "        except Exception:\n            pass\n"
    src = "async def _game():\n    for _ in []:\n        " + body
    try:
        compile(src, "<line>", "exec")
    except SyntaxError as e:
        bad.append(f"line doesn't compile: {code} ({e})")
print(json.dumps(bad))
`;

const bad = JSON.parse(execFileSync("python3", ["-I", "-c", CHECK], { input: JSON.stringify({ rules: RULES, lines: LINES }), encoding: "utf8" }));
assert.deepEqual(bad, []);
console.log(`ok - ${RULES.reduce((n, r) => n + r.ok.length + r.no.length, 0)} Py Catcher items across ${RULES.length} rules`);
console.log(`ok - ${LINES.length} Code Sprint lines compile`);

assert.equal(new Set(LINES.map(([c]) => c)).size, LINES.length, "duplicate Code Sprint line");
for (const [text, kind, why] of ATTACKS) assert.ok(text && kind && why, `incomplete attack: ${text}`);
assert.ok(ATTACKS.length >= 10 && SAFE.length >= 10);
console.log(`ok - ${ATTACKS.length} attacks and ${SAFE.length} safe messages in Prompt Shield`);

const all = QUERIES.flatMap((q) => q.chunks);
assert.equal(new Set(all).size, all.length, "a chunk belongs to two questions");
for (const q of QUERIES) assert.ok(q.chunks.length > NEED, `not enough chunks: ${q.q}`);
console.log(`ok - ${QUERIES.length} RAG Runner questions`);
