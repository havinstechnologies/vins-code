// Applies the saved dashboard theme before first paint so light mode never flashes dark.
// Dark is the default; the toggle lives in the header profile menu (dashboard/avatar-nav.js).
try {
  if (localStorage.getItem("ci-theme") === "light") document.documentElement.dataset.theme = "light";
} catch { /* storage blocked: stay dark */ }
