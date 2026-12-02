(() => {
  const stage = document.getElementById("ats-stage");
  const button = document.getElementById("ats-fullscreen");
  const label = document.getElementById("ats-fullscreen-label");
  if (!stage || !button) return;
  if (!document.fullscreenEnabled) { button.hidden = true; return; }
  button.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else stage.requestFullscreen().catch(() => {});
  });
  document.addEventListener("fullscreenchange", () => {
    const active = document.fullscreenElement === stage;
    button.setAttribute("aria-pressed", String(active));
    label.textContent = active ? "Exit full screen" : "Full screen";
  });
})();
