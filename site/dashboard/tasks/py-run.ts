// Runs learner code in the browser with the Python page's Pyodide worker (shared by the Static and Dynamic task pages).
const RUN_LIMIT_MS = 10000;

let worker = null, ready = null;
// While Python is starting, every caller waiting on it sees the loading status (the idle
// warm-up below usually starts it before the first Run, with no status line of its own).
const waiting = new Set<(text: string) => void>();
let lastStatus = "", starting = false;
function python(onStatus?: (text: string) => void) {
  if (onStatus && (starting || !ready)) {
    waiting.add(onStatus);
    if (lastStatus) onStatus(lastStatus);
  }
  if (ready) return ready;
  starting = true;
  worker = new Worker(new URL("../python/py-worker.js", import.meta.url), { type: "module" });
  const done = () => { worker.removeEventListener("message", listen); waiting.clear(); lastStatus = ""; starting = false; };
  const listen = ({ data }) => {
    if (data.type === "status") { lastStatus = data.text; waiting.forEach((fn) => fn(data.text)); }
    else if (data.type === "ready") { done(); resolveReady(worker); }
    else if (data.type === "fatal") { done(); rejectReady(new Error(data.text)); }
  };
  let resolveReady, rejectReady;
  ready = new Promise<any>((resolve, reject) => { resolveReady = resolve; rejectReady = reject; });
  worker.addEventListener("message", listen);
  worker.postMessage({ type: "init", packages: [] });
  ready.catch(() => resetPython());
  return ready;
}
function resetPython() { worker?.terminate(); worker = null; ready = null; }

// Start Python as soon as the page is idle, so it is usually ready before the learner presses Run.
const warmUp = () => { python().catch(() => {}); };
if ("requestIdleCallback" in window) requestIdleCallback(warmUp, { timeout: 4000 });
else setTimeout(warmUp, 1500);

// Runs code; resolves { ok, out, err, ms }. Stops a program that runs too long (e.g. an endless loop).
export async function runPython(code: string, { stdin = "", onOutput, onStatus }: { stdin?: string; onOutput?: (stream: string, text: string) => void; onStatus?: (text: string) => void } = {}) {
  const w = await python(onStatus);
  return new Promise<any>((resolve) => {
    let out = "", err = "";
    const finish = (result) => { clearTimeout(timer); w.removeEventListener("message", listen); resolve({ out, err, ...result }); };
    const fail = (text) => { err += text; onOutput?.("err", text); finish({ ok: false }); };
    const timer = setTimeout(() => {
      resetPython();
      fail(`Stopped: the program ran for more than ${RUN_LIMIT_MS / 1000} seconds (an endless loop?).\n`);
    }, RUN_LIMIT_MS);
    const listen = ({ data }) => {
      if (data.type === "output") { if (data.stream === "out") out += data.text; else err += data.text; onOutput?.(data.stream, data.text); }
      else if (data.type === "echo") { out += data.text; onOutput?.("out", data.text); }
      else if (data.type === "status") onStatus?.(data.text);
      else if (data.type === "needInput") fail(stdin ? "The program asked for more input() than this task gives it.\n" : "This task doesn't need input() — remove it and try again.\n");
      else if (data.type === "done") finish({ ok: data.ok, ms: data.ms });
      else if (data.type === "fatal") fail(`${data.text}\n`);
    };
    w.addEventListener("message", listen);
    w.postMessage({ type: "run", code, filename: "main.py", files: {}, stdin });
  });
}
