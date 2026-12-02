// protect.js — loaded first on every page. Makes the page's source harder to look at:
//   - blocks F12, view-source (Ctrl/Cmd+U), DevTools shortcuts, Save page (Ctrl/Cmd+S) and the right-click menu
//     (right-click still works inside inputs, text areas and code editors, so copy / paste keeps working);
//   - if DevTools is opened anyway, the page is wiped and only a loading spinner is left; it reloads itself
//     once DevTools is closed.
// This is a deterrent, not real secrecy: anything a browser runs can still be read by someone determined.
// Plain classic script (no module) so it runs before everything else. Skipped on localhost for development.
(function () {
  if (location.hostname === "localhost") return;

  var editable = function (el) {
    return !!(el && el.closest && el.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], .cm-editor, .CodeMirror, .monaco-editor"));
  };

  document.addEventListener("contextmenu", function (e) {
    if (!editable(e.target)) e.preventDefault();
  }, { capture: true });

  window.addEventListener("keydown", function (e) {
    var key = (e.key || "").toLowerCase();
    var mod = e.ctrlKey || e.metaKey;
    var devtools = key === "f12"
      || (mod && !e.shiftKey && !e.altKey && key === "u")             // view source
      || (mod && e.shiftKey && ["i", "j", "c", "k"].indexOf(key) > -1)  // Chrome / Firefox / Edge DevTools
      || (e.metaKey && e.altKey && ["i", "j", "c", "u"].indexOf(key) > -1); // Mac
    if (devtools) {
      e.preventDefault();
      e.stopImmediatePropagation();
    } else if (mod && !e.shiftKey && !e.altKey && key === "s") {
      e.preventDefault();   // no "Save page as"; pages with their own Ctrl+S (the Python editor) still get the key
    }
  }, { capture: true });

  // DevTools detection: a `debugger` statement only pauses while DevTools is open, so a slow tick means it's open.
  var LOADER = '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Loading…</title></head>'
    + '<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#090705;font-family:system-ui,sans-serif;color:#7d6f62">'
    + '<div style="display:grid;justify-items:center;gap:16px"><span style="width:38px;height:38px;border:3px solid rgba(255,92,0,.2);border-top-color:#ff5c00;border-radius:50%;animation:s .8s linear infinite"></span>'
    + '<span style="font-size:13px;letter-spacing:.08em">Loading…</span></div><style>@keyframes s{to{transform:rotate(360deg)}}</style></body>';
  var wiped = false;
  function wipe() {
    wiped = true;
    try { window.stop(); } catch (_) { /* nothing to stop */ }
    document.documentElement.innerHTML = LOADER;
  }
  function check() {
    var start = performance.now();
    // eslint-disable-next-line no-debugger
    debugger;
    var open = performance.now() - start > 120;
    if (open && !wiped) wipe();
    else if (!open && wiped) location.reload();
    setTimeout(check, 1000);
  }
  setTimeout(check, 500);
})();
