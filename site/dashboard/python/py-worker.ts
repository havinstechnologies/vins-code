// Python runtime for the Code Init Python page.
// Runs Pyodide (CPython compiled to WebAssembly) in a Web Worker so the page stays responsive.
// The page owns the files (stored per account in Firestore); before each run they are written
// into the worker's virtual disk, and any files the program creates or changes are sent back.

const PYODIDE_VERSION = "314.0.7";
const INDEX_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
const HOME = "/home/pyodide";
const MAX_FILE_CHARS = 300000;

// Module worker: Pyodide is loaded as an ES module. Started now, awaited in init() so the
// message handler below is registered immediately and no early message is lost.
const pyodideModule = import(`${INDEX_URL}pyodide.mjs`);

let pyodide = null;
// Shared with the page: [0] state (0 waiting, 1 answered, 2 cancelled), [1] byte length, then UTF-8 text.
let inputCtrl: Int32Array | null = null;
let inputData = null;

const readInput = (prompt) => {
  flush();
  if (!inputCtrl) {
    // No shared memory (page not cross-origin isolated): stop here, the page asks the user and
    // re-runs the program with every answer so far queued up.
    if (replayEOF) return undefined;
    self._codeinit_pending_prompt = prompt;
    return NEED_INPUT;
  }
  Atomics.store(inputCtrl, 0, 0);
  post({ type: "input", prompt });
  Atomics.wait(inputCtrl, 0, 0);
  if (Atomics.load(inputCtrl, 0) === 2) return undefined; // undefined -> Python None (null would be jsnull)
  const length = Atomics.load(inputCtrl, 1);
  return new TextDecoder().decode(inputData.slice(0, length));
};
let stdinLines = [];
let replayEOF = false;          // replay mode: input was cancelled, so further input() gets EOF
let echoAnswers = false;        // replay mode: show queued answers in the output
const NEED_INPUT = "__CODEINIT_NEED_INPUT__7f3a__";
let outBuffer = { out: "", err: "" };
let flushTimer = 0;

const post = (msg) => self.postMessage(msg);

// Batch output so print() in a loop does not flood the page with messages.
const queue = (stream, text) => {
  outBuffer[stream] += text;
  if (!flushTimer) flushTimer = setTimeout(flush, 30);
};
const flush = () => {
  flushTimer = 0;
  for (const stream of ["out", "err"]) {
    if (outBuffer[stream]) {
      post({ type: "output", stream, text: outBuffer[stream] });
      outBuffer[stream] = "";
    }
  }
};

const snapshot = () => {
  // name -> content for every text file in HOME (flat folder).
  const files: Record<string, string> = {};
  for (const name of pyodide.FS.readdir(HOME)) {
    if (name === "." || name === ".." || name.startsWith(".")) continue;
    const path = `${HOME}/${name}`;
    const st = pyodide.FS.stat(path);
    if (pyodide.FS.isDir(st.mode) || st.size > MAX_FILE_CHARS * 4) continue;
    try {
      files[name] = new TextDecoder("utf-8", { fatal: true }).decode(pyodide.FS.readFile(path));
    } catch {
      /* binary file: kept only for this session */
    }
  }
  return files;
};

const writeFiles = (files) => {
  // Replace the folder contents with the account's saved files.
  for (const name of pyodide.FS.readdir(HOME)) {
    if (name === "." || name === "..") continue;
    const path = `${HOME}/${name}`;
    if (!pyodide.FS.isDir(pyodide.FS.stat(path).mode)) pyodide.FS.unlink(path);
  }
  for (const [name, content] of Object.entries(files)) pyodide.FS.writeFile(`${HOME}/${name}`, content);
};

const SETUP = `
import os, sys, io, base64, builtins
os.environ["MPLBACKEND"] = "AGG"
os.chdir("${HOME}")
if "${HOME}" not in sys.path:
    sys.path.insert(0, "${HOME}")

def _codeinit_show_figures():
    plt = sys.modules.get("matplotlib.pyplot")
    if plt is None:
        return
    from js import _codeinit_image
    import warnings
    for num in plt.get_fignums():
        buf = io.BytesIO()
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            plt.figure(num).savefig(buf, format="png", bbox_inches="tight", dpi=110)
        _codeinit_image(base64.b64encode(buf.getvalue()).decode())
    plt.close("all")

class _CodeinitNeedInput(BaseException):
    """Internal: pauses the program until the page has an answer (not catchable by except Exception)."""

def _codeinit_input(prompt=""):
    # Shows the input pop-up on the page and waits for the answer.
    from js import _codeinit_read
    answer = _codeinit_read(str(prompt))
    if answer is None:
        raise EOFError("input() was cancelled")
    if answer == "__CODEINIT_NEED_INPUT__7f3a__":
        raise _CodeinitNeedInput()
    return answer
builtins.input = _codeinit_input

def _codeinit_reset_modules():
    # Forget modules imported from the account's own files so edits take effect on the next run.
    for name, mod in list(sys.modules.items()):
        if (getattr(mod, "__file__", None) or "").startswith("${HOME}/"):
            del sys.modules[name]
    import importlib
    importlib.invalidate_caches()

def _codeinit_patch_matplotlib():
    plt = sys.modules.get("matplotlib.pyplot")
    if plt is not None and getattr(plt.show, "__name__", "") != "_codeinit_show":
        def _codeinit_show(*args, **kwargs):
            _codeinit_show_figures()
        plt.show = _codeinit_show
`;

const init = async (packages, inputBuffer) => {
  if (inputBuffer) {
    inputCtrl = new Int32Array(inputBuffer, 0, 2);
    inputData = new Uint8Array(inputBuffer, 8);
  }
  post({ type: "status", text: "Loading Python…" });
  const { loadPyodide } = await pyodideModule;
  pyodide = await loadPyodide({
    indexURL: INDEX_URL,
    stdout: (line) => queue("out", line + "\n"),
    stderr: (line) => queue("err", line + "\n"),
  });
  // input() reads from the "Program input" box, one line per call.
  // sys.stdin reads use the same pop-up as input().
  pyodide.setStdin({
    stdin: () => (stdinLines.length ? stdinLines.shift() : readInput("")),
    autoEOF: true,
  });
  self._codeinit_read = (prompt) => {
    if (!stdinLines.length) return readInput(prompt);
    const answer = stdinLines.shift();
    if (echoAnswers) {
      if (prompt) queue("out", prompt);
      flush();
      post({ type: "echo", text: answer + "\n" });
    }
    return answer;
  };
  self._codeinit_image = (b64) => { flush(); post({ type: "image", data: b64 }); };
  pyodide.runPython(SETUP);
  if (packages.length) await install(packages);
  const version = pyodide.runPython("import sys; sys.version.split()[0]");
  post({ type: "ready", version });
};

// micropip is only downloaded the first time a package is installed.
let micropipLoaded = null;
const install = async (packages) => {
  const results = [];
  for (const pkg of packages) {
    post({ type: "status", text: `Installing ${pkg}…` });
    try {
      micropipLoaded ??= pyodide.loadPackage("micropip", { messageCallback: () => {} }).catch((error) => { micropipLoaded = null; throw error; });
      await micropipLoaded;
      // Pyodide's own builds first (numpy, pandas, scipy, …), then PyPI wheels via micropip.
      const micropip = pyodide.pyimport("micropip");
      await micropip.install(pkg);
      results.push({ pkg, ok: true });
    } catch (error) {
      results.push({ pkg, ok: false, error: String(error.message || error).split("\n").slice(-2).join(" ") });
    }
  }
  post({ type: "installed", results });
  return results;
};

// Hide Pyodide's own frames so tracebacks look like normal `python file.py` output.
const cleanTraceback = (text) => {
  const out = [];
  let skipping = false;
  for (const line of text.replace(/^PythonError: /, "").split("\n")) {
    if (/^  File "\/lib\/python/.test(line)) { skipping = true; continue; }
    if (skipping && /^\s{3,}/.test(line)) continue;
    skipping = false;
    out.push(line);
  }
  return out.join("\n").trimEnd();
};

const run = async ({ code, filename, files, stdin, answers, eof }) => {
  writeFiles(files);
  const before = snapshot();
  stdinLines = Array.isArray(answers) ? [...answers] : (stdin ? stdin.split("\n") : []);
  if (!answers && stdinLines.length && stdinLines[stdinLines.length - 1] === "") stdinLines.pop();
  echoAnswers = Array.isArray(answers);
  replayEOF = Boolean(eof);
  const started = performance.now();
  let ok = true;
  try {
    post({ type: "status", text: "Loading imports…" });
    await pyodide.loadPackagesFromImports(code, { messageCallback: () => {} });
    if (/\bmatplotlib\b|\bseaborn\b|\bpandas\b.*\.plot/s.test(code) && pyodide.loadedPackages.matplotlib) {
      pyodide.runPython("import matplotlib; matplotlib.use('AGG'); import matplotlib.pyplot");
    }
    pyodide.globals.get("_codeinit_reset_modules")();
    post({ type: "status", text: "Running…" });
    // Run like `python <file>`: fresh globals, __name__ == "__main__", tracebacks show the file name.
    const globals = pyodide.toPy({ __name__: "__main__", __file__: filename });
    pyodide.globals.get("_codeinit_patch_matplotlib")();
    try {
      await pyodide.runPythonAsync(code, { globals, filename });
    } finally {
      pyodide.globals.get("_codeinit_patch_matplotlib")();
      pyodide.globals.get("_codeinit_show_figures")();
      globals.destroy();
    }
  } catch (error) {
    if (error && error.type === "_CodeinitNeedInput") {
      // Ask the page for input; this partial run's output and file changes are discarded.
      outBuffer = { out: "", err: "" };
      clearTimeout(flushTimer); flushTimer = 0;
      post({ type: "needInput", prompt: self._codeinit_pending_prompt || "" });
      return;
    }
    ok = false;
    queue("err", cleanTraceback(String(error.message || error)) + "\n");
  }
  flush();
  // Report files the program created or changed so the page can save them to the account.
  const after = snapshot();
  const changed = {};
  for (const [name, content] of Object.entries(after)) {
    if (before[name] !== content && content.length <= MAX_FILE_CHARS) changed[name] = content;
  }
  const deleted = Object.keys(before).filter((name) => !(name in after));
  post({ type: "done", ok, ms: Math.round(performance.now() - started), changed, deleted });
};

self.onmessage = async ({ data }) => {
  try {
    if (data.type === "init") await init(data.packages || [], data.inputBuffer);
    else if (data.type === "run") await run(data);
    else if (data.type === "install") await install(data.packages || []);
  } catch (error) {
    flush();
    post({ type: "fatal", text: String(error.message || error) });
  }
};
