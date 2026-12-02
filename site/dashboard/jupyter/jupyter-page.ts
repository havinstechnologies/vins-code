// Full screen toggle for the JupyterLab workspace (Esc also exits).
(() => {
  const stage = document.getElementById("lab-stage");
  const btn = document.getElementById("lab-fullscreen");
  const label = document.getElementById("lab-fullscreen-label");
  if (!stage || !btn) return;
  if (!document.fullscreenEnabled) { btn.hidden = true; return; }
  btn.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else stage.requestFullscreen().catch(() => {});
  });
  document.addEventListener("fullscreenchange", () => {
    const on = document.fullscreenElement === stage;
    btn.setAttribute("aria-pressed", String(on));
    label.textContent = on ? "Exit full screen" : "Full screen";
  });
})();
