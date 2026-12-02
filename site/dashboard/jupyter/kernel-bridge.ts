// Keeps every open notebook/console kernel set up: runs `setup(kernel)` once when a kernel first
// becomes idle, again after a restart, and when the learner switches kernels.
// JupyterLite keeps the same kernel id across restarts and fires no "running" change, so this
// listens on each document's own session, which does report "restarting".

// Python run before anything else in every kernel: lets `import mymodule` find .py files that
// sit next to the notebook (uploaded, created, or edited after the kernel started).
export const LOCAL_IMPORTS_PY = [
  "def _ci_sync_imports(*_a):",
  "    import os, sys, importlib",
  "    try:",
  "        cwd = os.getcwd()",
  "        if cwd not in sys.path: sys.path.insert(0, cwd)",
  "        sys.path_importer_cache.pop('', None)",
  "        importlib.invalidate_caches()",
  "    except Exception: pass",
  "_ci_sync_imports()",
  "try:",
  "    _ip = get_ipython()",
  "    for _f in list(_ip.events.callbacks.get('pre_run_cell', [])):",
  "        if getattr(_f, '__name__', '') == '_ci_sync_imports': _ip.events.unregister('pre_run_cell', _f)",
  "    _ip.events.register('pre_run_cell', _ci_sync_imports)",
  "    _f = None; del _ip, _f",
  "except Exception: pass",
  "del _ci_sync_imports",
].join("\n");

const POLL_MS = 1500;

export function watchDocumentKernels(app, setup, { poll = POLL_MS } = {}) {
  const seen = new Set<any>();              // session contexts already being watched
  let done = new WeakSet();            // kernel connections already set up (cleared on restart)
  let stopped = false;

  const prepare = (kernel) => {
    if (!kernel || done.has(kernel)) return;
    done.add(kernel);
    Promise.resolve(setup(kernel)).catch(() => done.delete(kernel));
  };

  const watch = (ctx) => {
    if (!ctx || seen.has(ctx)) return;
    seen.add(ctx);
    let restarting = false;
    ctx.statusChanged?.connect?.((_, status) => {
      if (status === "restarting" || status === "autorestarting") { restarting = true; return; }
      const kernel = ctx.session?.kernel;
      if (status === "idle" && kernel) {
        if (restarting) { restarting = false; done.delete(kernel); }
        prepare(kernel);
      }
    });
    ctx.kernelChanged?.connect?.((_, change) => { if (change?.newValue) setTimeout(() => prepare(ctx.session?.kernel), 50); });
    if (ctx.session?.kernel?.status === "idle") prepare(ctx.session.kernel);
  };

  const scan = () => {
    if (stopped) return;
    try {
      for (const w of app.shell?.widgets?.("main") || []) watch(w.sessionContext || w.context?.sessionContext);
    } catch { /* shell not ready yet */ }
  };
  scan();
  const timer = setInterval(scan, poll);
  app.shell?.layoutModified?.connect?.(scan);
  app.shell?.currentChanged?.connect?.(scan);
  return {
    stop() { stopped = true; clearInterval(timer); },
    // Set up every open kernel again (e.g. to hand it a fresh login token).
    refresh() { done = new WeakSet(); for (const ctx of seen) if (ctx.session?.kernel?.status === "idle") prepare(ctx.session.kernel); },
  };
}
