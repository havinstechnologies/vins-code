// Runs learner code in the browser with the Python page's Pyodide worker (shared by the Static and Dynamic task pages).
const RUN_LIMIT_MS = 10000;

let worker = null, ready = null;
function python(onStatus) {
  if (ready) return ready;
  worker = new Worker(new URL("../python/py-worker.js", import.meta.url), { type: "module" });
  ready = new Promise((resolve, reject) => {
    const listen = ({ data }) => {
      if (data.type === "status") onStatus?.(data.text);
      else if (data.type === "ready") { worker.removeEventListener("message", listen); resolve(worker); }
      else if (data.type === "fatal") { worker.removeEventListener("message", listen); reject(new Error(data.text)); }
    };
    worker.addEventListener("message", listen);
    worker.postMessage({ type: "init", packages: [] });
  });
  ready.catch(() => resetPython());
  return ready;
}
function resetPython() { worker?.terminate(); worker = null; ready = null; }

// Runs code; resolves { ok, out, err, ms }. Stops a program that runs too long (e.g. an endless loop).
export async function runPython(code, { stdin = "", onOutput, onStatus } = {}) {
  const w = await python(onStatus);
  return new Promise((resolve) => {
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
