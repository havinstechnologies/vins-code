// Python runtime for the Code Init Code Visualizer.
// Runs Pyodide (CPython compiled to WebAssembly) in a Web Worker and records every step of the learner's program
// with sys.settrace: the line about to run, the call stack with each frame's variables, return values and the
// output so far. The page then plays those steps back.

const PYODIDE_VERSION = "314.0.7";   // same build as the Python page, so the browser cache is shared
const INDEX_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
const pyodideModule = import(`${INDEX_URL}pyodide.mjs`);

const TRACER = String.raw`
import sys, io, json, types, builtins

MAX_STEPS = 1000
FILE = "<visualized>"

class _StepLimit(Exception):
    pass

def _short(text, n):
    return text if len(text) <= n else text[: n - 1] + "…"

def _value(v, depth=0):
    t = type(v).__name__
    if v is None or isinstance(v, (bool, int, float, complex)):
        return {"t": t, "v": repr(v)}
    if isinstance(v, str):
        return {"t": "str", "v": _short(repr(v), 80)}
    if isinstance(v, types.FunctionType):
        return {"t": "function", "v": f"function {v.__name__}({', '.join(v.__code__.co_varnames[: v.__code__.co_argcount])})"}
    if isinstance(v, type):
        return {"t": "class", "v": f"class {v.__name__}"}
    if isinstance(v, types.ModuleType):
        return {"t": "module", "v": f"module {v.__name__}"}
    if isinstance(v, (list, tuple, set, frozenset)) and depth < 2:
        items = list(v)
        if isinstance(v, (set, frozenset)):
            try:
                items = sorted(items)
            except Exception:
                pass
        return {"t": t, "items": [_value(x, depth + 1) for x in items[:30]], "more": max(0, len(items) - 30)}
    if isinstance(v, dict) and depth < 2:
        pairs = list(v.items())
        return {"t": "dict", "pairs": [[_short(repr(k), 40), _value(x, depth + 1)] for k, x in pairs[:30]], "more": max(0, len(pairs) - 30)}
    if hasattr(v, "__dict__") and not callable(v) and depth < 2:
        attrs = [[k, _value(x, depth + 1)] for k, x in list(vars(v).items())[:20] if not k.startswith("__")]
        return {"t": t, "obj": True, "pairs": attrs, "more": 0}
    try:
        text = repr(v)
    except Exception:
        text = f"<{t}>"
    return {"t": t, "v": _short(text, 80)}

def run(source, stdin_text):
    steps = []
    out = io.StringIO()
    stdin = stdin_text.splitlines()
    call_ids = {}   # id(frame) -> call number; frame addresses can be reused by later calls, numbers are not
    calls_made = [0]

    def fake_input(prompt=""):
        out.write(str(prompt))
        if not stdin:
            raise EOFError("input() needs a value: type one in the Program input box (one line per input() call).")
        answer = stdin.pop(0)
        out.write(answer + "\n")
        return answer

    def frames_of(frame):
        stack = []
        f = frame
        while f is not None:
            if f.f_code.co_filename == FILE:
                stack.append(f)
            f = f.f_back
        stack.reverse()
        result = []
        for f in stack:
            code = f.f_code
            if code.co_name == "<module>":
                names = [k for k in f.f_globals if not k.startswith("__")]
                result.append({"id": 0, "name": "Main block", "fn": False, "vars": [[k, _value(f.f_globals[k])] for k in names]})
            else:
                loc = f.f_locals
                argnames = code.co_varnames[: code.co_argcount + code.co_kwonlyargcount]
                args = ", ".join(_short(repr(loc[a]), 24) for a in argnames if a in loc)
                result.append({"id": call_ids.get(id(f), id(f)), "name": f"{code.co_name}({args})", "fn": True, "vars": [[k, _value(v)] for k, v in loc.items()]})
        return result

    def record(frame, event, extra=None):
        if len(steps) >= MAX_STEPS:
            raise _StepLimit()
        steps.append({"line": frame.f_lineno, "event": event, "frames": frames_of(frame), "out": out.getvalue(), **(extra or {})})

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != FILE:
            return None
        if event == "call":
            if frame.f_code.co_name != "<module>":
                calls_made[0] += 1
                call_ids[id(frame)] = calls_made[0]
                record(frame, "call", {"fn": frame.f_code.co_name})
        elif event == "line":
            record(frame, "line")
        elif event == "return":
            if frame.f_code.co_name != "<module>":
                record(frame, "return", {"fn": frame.f_code.co_name, "ret": _value(arg)})
        elif event == "exception":
            pass
        return tracer

    try:
        code = compile(source, FILE, "exec")
    except SyntaxError as e:
        return json.dumps({"steps": [], "error": {"type": "SyntaxError", "msg": e.msg, "line": e.lineno or 1}})

    env = {"__name__": "__main__", "__builtins__": builtins}
    real_input, real_stdout = builtins.input, sys.stdout
    builtins.input, sys.stdout = fake_input, out
    error = None
    limited = False
    sys.settrace(tracer)
    try:
        exec(code, env)
    except _StepLimit:
        limited = True
    except BaseException as e:
        tb = e.__traceback__
        line = None
        while tb is not None:
            if tb.tb_frame.f_code.co_filename == FILE:
                line = tb.tb_lineno
            tb = tb.tb_next
        error = {"type": type(e).__name__, "msg": str(e), "line": line}
    finally:
        sys.settrace(None)
        builtins.input, sys.stdout = real_input, real_stdout
    if error and steps:
        steps.append({**steps[-1], "event": "error", "line": error["line"] or steps[-1]["line"], "out": out.getvalue(), "error": error})
    elif steps:
        main = {"id": 0, "name": "Main block", "fn": False, "vars": [[k, _value(v)] for k, v in env.items() if not k.startswith("__")]}
        last = next((st["line"] for st in reversed(steps) if len(st["frames"]) == 1), steps[-1]["line"])
        steps.append({"line": last, "event": "end", "frames": [main], "out": out.getvalue()})
    return json.dumps({"steps": steps, "error": error, "limited": limited, "max": MAX_STEPS})
`;

let pyodide = null;
let runTrace = null;

async function init() {
  self.postMessage({ type: "status", state: "busy", text: "Loading Python…" });
  const { loadPyodide } = await pyodideModule;
  pyodide = await loadPyodide({ indexURL: INDEX_URL });
  const ns = pyodide.globals.get("dict")();
  pyodide.runPython(TRACER, { globals: ns });
  runTrace = ns.get("run");
  self.postMessage({ type: "status", state: "ready", text: "Python ready" });
}
const ready = init().catch((err) => {
  self.postMessage({ type: "status", state: "error", text: "Python could not load. Check your connection and reload." });
  throw err;
});

self.onmessage = async ({ data }) => {
  if (data.type !== "trace") return;
  try {
    await ready;
    // Modules the program imports are loaded first (numpy, etc.), so the trace isn't cut short by a download.
    await pyodide.loadPackagesFromImports(data.code).catch(() => {});
    const result = JSON.parse(runTrace(data.code, data.stdin || ""));
    self.postMessage({ type: "trace", id: data.id, ...result });
  } catch (err) {
    self.postMessage({ type: "trace", id: data.id, steps: [], error: { type: "Error", msg: String(err?.message || err), line: null } });
  }
};
