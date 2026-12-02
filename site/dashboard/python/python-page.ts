    // Per-account Python environment.
    // Code runs in the browser (Pyodide in a Web Worker). Files and the package list are saved in
    // Firestore under users/{uid}/pythonFiles and users/{uid}/pythonEnv/config, readable only by that account.
    import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
    import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
    import {
      getFirestore, collection, doc, getDocs, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp,
    } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

    const firebaseConfig = {
      apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
      authDomain: "codeinit-bf520.firebaseapp.com",
      projectId: "codeinit-bf520",
      storageBucket: "codeinit-bf520.firebasestorage.app",
      messagingSenderId: "85108962011",
      appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
      measurementId: "G-MQR44G1QYQ",
    };
    const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getFirestore(app, "default");

    const MAX_CHARS = 300000;
    const NAME_RE = /^[A-Za-z0-9_][A-Za-z0-9_. -]{0,79}$/;
    const PKG_RE = /^[A-Za-z0-9][A-Za-z0-9._\-\[\],<>=!~ ]{0,79}$/;
    const STARTER = `# Your own Python environment — saved to your account.
# Press Run (or Ctrl/⌘ + Enter). Files you create with open() are saved too.

import sys
print("Hello from Python", sys.version.split()[0])

name = input("What is your name? ")   # a pop-up asks you
print(f"Nice to meet you, {name or 'friend'}!")

# Charts show up in Output:
# import matplotlib.pyplot as plt
# plt.plot([1, 4, 9, 16]); plt.title("Squares"); plt.show()
`;

    const $ = (id) => document.getElementById(id);
    const els = {
      env: $("py-env"), envText: $("py-env-text"), save: $("py-save"), run: $("py-run"), stop: $("py-stop"),
      files: $("py-files"), code: $("py-code"), gutter: $("py-gutter"), tab: $("py-tab"), out: $("py-out"),
      clear: $("py-clear"), newBtn: $("py-new"), upload: $("py-upload"),
      pkgForm: $("py-pkg-form"), pkgInput: $("py-pkg-input"), pkgs: $("py-pkgs"),
    };

    let uid = null;
    let files = new Map();        // id -> { id, name, content, saved }
    let currentId = null;
    let packages = [];
    let worker = null;
    let ready = false;
    let running = false;
    let saveTimer = 0;
    let inputCtrl = null;
    let inputData = null;
    let runState = null;          // { file, payload, answers, mark } for the replay fallback

    // ---------- Firestore ----------
    const filesCol = () => collection(db, "users", uid, "pythonFiles");
    const envDoc = () => doc(db, "users", uid, "pythonEnv", "config");
    const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 20);

    const setSave = (text, isError = false) => {
      els.save.textContent = text;
      els.save.dataset.error = String(isError);
    };

    const loadAccount = async () => {
      const [snap, env] = await Promise.all([getDocs(filesCol()), getDoc(envDoc())]);
      files = new Map();
      snap.forEach((d) => {
        const data = d.data();
        files.set(d.id, { id: d.id, name: data.name, content: data.content, saved: data.content });
      });
      packages = env.exists() ? (env.data().packages || []).filter((p) => typeof p === "string") : [];
      if (!files.size) await createFile("main.py", STARTER);
    };

    const createFile = async (name, content = "") => {
      const id = newId();
      await setDoc(doc(filesCol(), id), { name, content, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      files.set(id, { id, name, content, saved: content });
      return id;
    };

    const saveFile = async (file) => {
      if (file.content === file.saved) return;
      if (file.content.length > MAX_CHARS) { setSave(`${file.name} is too large to save (max ${MAX_CHARS.toLocaleString()} characters)`, true); return; }
      const content = file.content;
      await updateDoc(doc(filesCol(), file.id), { name: file.name, content, updatedAt: serverTimestamp() });
      file.saved = content;
    };

    const saveAll = async () => {
      clearTimeout(saveTimer);
      const dirty = [...files.values()].filter((f) => f.content !== f.saved);
      if (!dirty.length) return;
      setSave("Saving…");
      try {
        await Promise.all(dirty.map(saveFile));
        setSave("Saved");
      } catch (error) {
        console.error(error);
        setSave("Could not save. Check your connection.", true);
      }
    };
    const scheduleSave = () => { clearTimeout(saveTimer); setSave("Unsaved changes"); saveTimer = setTimeout(saveAll, 1200); };

    const savePackages = () => setDoc(envDoc(), { packages, updatedAt: serverTimestamp() })
      .catch((e) => { console.error(e); setSave("Could not save the package list.", true); });

    // ---------- Files UI ----------
    const sortedFiles = () => [...files.values()].sort((a, b) => a.name.localeCompare(b.name));
    const byName = (name) => [...files.values()].find((f) => f.name === name);

    const renderFiles = () => {
      els.files.replaceChildren(...sortedFiles().map((file) => {
        const li = document.createElement("li");
        li.className = "py-file";
        if (file.id === currentId) li.setAttribute("aria-current", "true");
        const open = document.createElement("button");
        open.type = "button";
        open.className = "py-file-open";
        open.textContent = file.name;
        open.title = file.name.endsWith(".py") ? "Open (double-click to run)" : "Open";
        open.addEventListener("click", () => openFile(file.id));
        open.addEventListener("dblclick", () => { openFile(file.id); if (file.name.endsWith(".py")) runCurrent(); });
        const actions = document.createElement("span");
        actions.className = "py-file-actions";
        actions.append(
          iconButton("Rename", "M4 20h4L19 9l-4-4L4 16zM13 7l4 4", () => renameFile(file.id)),
          iconButton("Download", "M12 4v12M7 11l5 5 5-5M4 20h16", () => downloadFile(file)),
          iconButton("Delete", "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3", () => removeFile(file.id)),
        );
        li.append(open, actions);
        return li;
      }));
    };

    function iconButton(label, path, onClick) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "py-icon py-icon-sm";
      b.title = label;
      b.setAttribute("aria-label", label);
      b.innerHTML = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
      b.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
      return b;
    }

    const openFile = (id) => {
      const file = files.get(id);
      if (!file) return;
      currentId = id;
      els.code.value = file.content;
      els.tab.textContent = file.name;
      els.run.title = file.name.endsWith(".py") ? "Run (Ctrl/⌘ + Enter)" : "Only .py files can be run";
      updateGutter();
      renderFiles();
      updateButtons();
    };

    const askName = (message, fallback) => {
      const name = (window.prompt(message, fallback) || "").trim();
      if (!name) return null;
      if (!NAME_RE.test(name)) { alert("Use letters, numbers, spaces, dots, dashes or underscores (max 80 characters)."); return null; }
      return name;
    };

    const newFile = async () => {
      let n = 1; while (byName(`script${n}.py`)) n++;
      const name = askName("New file name", `script${n}.py`);
      if (!name) return;
      if (byName(name)) { alert("A file with that name already exists."); return; }
      try { openFile(await createFile(name, "")); setSave("Saved"); els.code.focus(); }
      catch (e) { console.error(e); setSave("Could not create the file.", true); }
    };

    const renameFile = async (id) => {
      const file = files.get(id);
      const name = askName("Rename file", file.name);
      if (!name || name === file.name) return;
      if (byName(name)) { alert("A file with that name already exists."); return; }
      const old = file.name;
      file.name = name;
      try { await updateDoc(doc(filesCol(), id), { name, content: file.content, updatedAt: serverTimestamp() }); file.saved = file.content; }
      catch (e) { console.error(e); file.name = old; setSave("Could not rename the file.", true); }
      if (id === currentId) els.tab.textContent = file.name;
      renderFiles(); updateButtons();
    };

    const removeFile = async (id) => {
      const file = files.get(id);
      if (!window.confirm(`Delete ${file.name}? This cannot be undone.`)) return;
      try { await deleteDoc(doc(filesCol(), id)); } catch (e) { console.error(e); setSave("Could not delete the file.", true); return; }
      files.delete(id);
      if (!files.size) await createFile("main.py", "");
      if (id === currentId) openFile(sortedFiles()[0].id); else renderFiles();
    };

    const downloadFile = (file) => {
      const url = URL.createObjectURL(new Blob([file.content], { type: "text/plain" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: file.name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const uploadFiles = async (list) => {
      for (const f of list) {
        const name = f.name.replace(/[^A-Za-z0-9_. -]/g, "_").slice(0, 80);
        const text = await f.text();
        if (text.length > MAX_CHARS) { appendOut("err", `${f.name} is too large (max ${MAX_CHARS.toLocaleString()} characters).\n`); continue; }
        const existing = byName(name);
        try {
          if (existing) { existing.content = text; await saveFile(existing); if (existing.id === currentId) els.code.value = text; }
          else await createFile(name, text);
        } catch (e) { console.error(e); appendOut("err", `Could not upload ${f.name}.\n`); }
      }
      renderFiles(); updateGutter(); setSave("Saved");
    };

    // ---------- Editor ----------
    const updateGutter = () => {
      const lines = els.code.value.split("\n").length;
      els.gutter.textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
      els.gutter.scrollTop = els.code.scrollTop;
    };

    els.code.addEventListener("input", () => {
      const file = files.get(currentId);
      if (file) { file.content = els.code.value; scheduleSave(); }
      updateGutter();
    });
    els.code.addEventListener("scroll", () => { els.gutter.scrollTop = els.code.scrollTop; });
    els.code.addEventListener("keydown", (e) => {
      const ta = els.code;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); runCurrent(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); saveAll(); return; }
      if (e.key === "Tab" && !e.altKey) {
        // Tab / Shift+Tab indent with 4 spaces (Esc then Tab leaves the editor for keyboard users).
        e.preventDefault();
        const { selectionStart: s, selectionEnd: end, value } = ta;
        if (!e.shiftKey && s === end) { ta.setRangeText("    ", s, end, "end"); }
        else {
          const lineStart = value.lastIndexOf("\n", s - 1) + 1;
          const block = value.slice(lineStart, end);
          const next = e.shiftKey ? block.replace(/^ {1,4}/gm, "") : block.replace(/^/gm, "    ");
          ta.setRangeText(next, lineStart, end, "select");
        }
        ta.dispatchEvent(new Event("input"));
      }
      if (e.key === "Escape") ta.blur();
      if (e.key === "Enter" && !e.shiftKey) {
        // Keep indentation, and indent after a line ending with ":".
        e.preventDefault();
        const { selectionStart: s, value } = ta;
        const line = value.slice(value.lastIndexOf("\n", s - 1) + 1, s);
        const indent = (line.match(/^\s*/) || [""])[0] + (/:\s*$/.test(line) ? "    " : "");
        ta.setRangeText("\n" + indent, s, ta.selectionEnd, "end");
        ta.dispatchEvent(new Event("input"));
      }
    });

    // ---------- Output ----------
    const appendOut = (stream, text) => {
      const atBottom = els.out.scrollHeight - els.out.scrollTop - els.out.clientHeight < 40;
      const last = els.out.lastElementChild;
      if (last && last.dataset.stream === stream && last.tagName === "PRE") last.textContent += text;
      else {
        const pre = document.createElement("pre");
        pre.className = `py-line py-s-${stream}`;
        pre.dataset.stream = stream;
        pre.textContent = text;
        els.out.append(pre);
      }
      if (atBottom) els.out.scrollTop = els.out.scrollHeight;
    };
    const appendImage = (b64) => {
      const img = new Image();
      img.className = "py-img";
      img.alt = "Chart from your program";
      img.src = `data:image/png;base64,${b64}`;
      els.out.append(img);
      img.addEventListener("load", () => { els.out.scrollTop = els.out.scrollHeight; });
    };
    els.clear.addEventListener("click", () => els.out.replaceChildren());

    // ---------- Python runtime ----------
    const setEnv = (state, text) => { els.env.dataset.state = state; els.envText.textContent = text; };
    const updateButtons = () => {
      const file = files.get(currentId);
      els.run.disabled = !ready || running || !file || !file.name.endsWith(".py");
      els.stop.disabled = !running;
    };

    const startWorker = () => {
      ready = false; running = false; updateButtons();
      worker = new Worker("./py-worker.js", { type: "module" });
      worker.onmessage = ({ data }) => onWorker(data);
      worker.onerror = (e) => { setEnv("error", "Python failed to start"); appendOut("err", `${e.message || "Python failed to start."}\n`); };
      inputCtrl = null; inputData = null;
      let inputBuffer = null;
      if (self.crossOriginIsolated && typeof SharedArrayBuffer === "function") {
        inputBuffer = new SharedArrayBuffer(8 + 16384);
        inputCtrl = new Int32Array(inputBuffer, 0, 2);
        inputData = new Uint8Array(inputBuffer, 8);
      }
      worker.postMessage({ type: "init", packages, inputBuffer });
    };

    const onWorker = async (msg) => {
      switch (msg.type) {
        case "status": setEnv("busy", msg.text); break;
        case "ready": ready = true; setEnv("ready", `Python ${msg.version} ready`); updateButtons(); break;
        case "output": appendOut(msg.stream, msg.text); break;
        case "image": appendImage(msg.data); break;
        case "input": askInput(msg.prompt); break;
        case "needInput": askInput(msg.prompt, true); break;
        case "echo": appendOut("in", msg.text); break;
        case "installed":
          msg.results.filter((r) => !r.ok).forEach((r) => appendOut("err", `Could not install ${r.pkg}: ${r.error}\n`));
          renderPackages(msg.results);
          if (ready && !running) setEnv("ready", "Ready");
          break;
        case "done":
          running = false;
          setEnv("ready", "Ready");
          appendOut("info", `\n[${msg.ok ? "Finished" : "Stopped with an error"} in ${(msg.ms / 1000).toFixed(2)}s]\n`);
          await syncBack(msg.changed, msg.deleted);
          updateButtons();
          break;
        case "fatal": running = false; setEnv("error", "Error"); appendOut("err", msg.text + "\n"); updateButtons(); break;
      }
    };

    // Save files the program wrote (open(..., "w")) to the account.
    const syncBack = async (changed, deleted) => {
      const names = Object.keys(changed);
      if (!names.length && !deleted.length) return;
      try {
        for (const name of names) {
          if (!NAME_RE.test(name)) continue;
          const existing = byName(name);
          if (existing) {
            existing.content = changed[name];
            await saveFile(existing);
            if (existing.id === currentId) { els.code.value = existing.content; updateGutter(); }
          } else await createFile(name, changed[name]);
        }
        for (const name of deleted) {
          const f = byName(name);
          if (f && f.id !== currentId) { await deleteDoc(doc(filesCol(), f.id)); files.delete(f.id); }
        }
        renderFiles();
        if (names.length) appendOut("info", `[Saved ${names.length} file${names.length > 1 ? "s" : ""} to your account: ${names.join(", ")}]\n`);
      } catch (e) { console.error(e); appendOut("err", "Could not save files your program created.\n"); }
    };

    const runCurrent = async () => {
      const file = files.get(currentId);
      if (!ready || running || !file || !file.name.endsWith(".py")) return;
      await saveAll();
      running = true; updateButtons();
      if (els.out.childElementCount) appendOut("info", "\n");
      appendOut("info", `$ python ${file.name}\n`);
      const payload = Object.fromEntries([...files.values()].map((f) => [f.name, f.content]));
      runState = { code: file.content, filename: file.name, payload, answers: [], mark: els.out.childElementCount };
      worker.postMessage({ type: "run", code: file.content, filename: file.name, files: payload, stdin: "" });
    };

    const stop = () => {
      if (!running) return;
      worker.terminate();
      closeInput();
      appendOut("err", "\n[Stopped]\n");
      startWorker();
    };

    // ---------- input() pop-up ----------
    const dlg = $("py-input-dialog"), dlgForm = $("py-input-form"), dlgField = $("py-input-field"), dlgPrompt = $("py-input-prompt");
    let waiting = false;
    let replayMode = false;
    const askInput = (prompt, replay = false) => {
      replayMode = replay;
      if (prompt) appendOut("out", prompt);
      waiting = true;
      setEnv("busy", "Waiting for input…");
      dlgPrompt.textContent = prompt || "Type a value and press Enter";
      dlgField.value = "";
      if (!dlg.open) dlg.showModal();
      dlgField.focus();
    };
    // Replay fallback: rewind the output to the start of the run and run again with all answers so far.
    const replay = (eof) => {
      while (els.out.childElementCount > runState.mark) els.out.lastElementChild.remove();
      worker.postMessage({ type: "run", code: runState.code, filename: runState.filename, files: runState.payload, answers: runState.answers, eof });
    };
    const answerInput = (value) => {
      if (!waiting) return;
      if (replayMode) {
        waiting = false;
        if (value !== null) runState.answers.push(value);
        closeInput();
        setEnv("busy", "Running…");
        replay(value === null);
        return;
      }
      if (!inputCtrl) return;
      waiting = false;
      if (value === null) {
        Atomics.store(inputCtrl, 0, 2);
      } else {
        let bytes = new TextEncoder().encode(value);
        if (bytes.length > inputData.length) bytes = bytes.slice(0, inputData.length);
        inputData.set(bytes);
        Atomics.store(inputCtrl, 1, bytes.length);
        Atomics.store(inputCtrl, 0, 1);
        appendOut("in", value + "\n");
      }
      Atomics.notify(inputCtrl, 0);
      setEnv("busy", "Running…");
      closeInput();
    };
    function closeInput() { waiting = false; if (dlg.open) dlg.close(); }
    dlgForm.addEventListener("submit", (e) => { e.preventDefault(); answerInput(dlgField.value); });
    $("py-input-cancel").addEventListener("click", () => answerInput(null));
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); answerInput(null); }); // Esc = cancel

    // ---------- Packages ----------
    const renderPackages = (results = []) => {
      const failed = new Set(results.filter((r) => !r.ok).map((r) => r.pkg));
      els.pkgs.replaceChildren(...packages.map((pkg) => {
        const li = document.createElement("li");
        li.className = "py-pkg";
        if (failed.has(pkg)) li.dataset.failed = "true";
        const span = document.createElement("span");
        span.textContent = pkg;
        li.append(span, iconButton(`Remove ${pkg}`, "M6 6l12 12M18 6L6 18", async () => {
          packages = packages.filter((p) => p !== pkg);
          renderPackages(); await savePackages();
          appendOut("info", `[Removed ${pkg}. It stays loaded until you reload the page.]\n`);
        }));
        return li;
      }));
    };

    els.pkgForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const pkg = els.pkgInput.value.trim();
      if (!pkg) return;
      if (!PKG_RE.test(pkg)) { appendOut("err", `"${pkg}" is not a valid package name.\n`); return; }
      if (packages.includes(pkg)) { els.pkgInput.value = ""; return; }
      if (packages.length >= 50) { appendOut("err", "You can save up to 50 packages.\n"); return; }
      if (!ready || running) { appendOut("err", "Wait for Python to be ready, then install.\n"); return; }
      packages.push(pkg); els.pkgInput.value = "";
      renderPackages(); await savePackages();
      appendOut("info", `$ pip install ${pkg}\n`);
      worker.postMessage({ type: "install", packages: [pkg] });
    });

    // ---------- Wiring ----------
    els.run.addEventListener("click", runCurrent);
    els.stop.addEventListener("click", stop);
    els.newBtn.addEventListener("click", newFile);
    els.upload.addEventListener("change", () => { uploadFiles([...els.upload.files]); els.upload.value = ""; });
    window.addEventListener("beforeunload", (e) => {
      if ([...files.values()].some((f) => f.content !== f.saved)) { saveAll(); e.preventDefault(); }
    });

    // Full screen for the whole Python workspace (Esc exits).
    (() => {
      const stage = $("lab-stage"), btn = $("lab-fullscreen"), label = $("lab-fullscreen-label");
      if (!document.fullscreenEnabled) { btn.hidden = true; return; }
      btn.addEventListener("click", () => document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen().catch(() => {}));
      document.addEventListener("fullscreenchange", () => {
        const on = document.fullscreenElement === stage;
        btn.setAttribute("aria-pressed", String(on));
        label.textContent = on ? "Exit full screen" : "Full screen";
      });
    })();

    // Each account gets its own files and packages; switching account reloads them.
    onAuthStateChanged(auth, async (user) => {
      if (!user) return; // dashboard.js handles the sign-in gate
      if (uid === user.uid) return;
      uid = user.uid;
      try {
        setEnv("busy", "Loading your files…");
        await loadAccount();
        renderPackages();
        els.code.disabled = false;
        openFile((byName("main.py") || sortedFiles()[0]).id);
        if (worker) worker.terminate();
        startWorker();
      } catch (error) {
        console.error(error);
        setEnv("error", "Could not load your files");
        appendOut("err", "Could not load your Python files. Check your connection and refresh.\n");
      }
    });
