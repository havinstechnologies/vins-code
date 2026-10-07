// Adds the "Tools" item (before Leaderboard) to the dashboard's top menu (the menu itself is drawn by dashboard.js).
const TOOLS_URL = new URL("./tools/", import.meta.url).href;
const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/></svg>';

const addTools = () => {
  const nav = document.querySelector(".workspace-top-nav");
  if (!nav || nav.querySelector("[data-nav-tools]")) return Boolean(nav);
  const a = document.createElement("a");
  a.className = "workspace-top-link";
  a.href = TOOLS_URL;
  a.dataset.navTools = "true";
  if (document.body.dataset.page === "tools") a.setAttribute("aria-current", "page");
  a.innerHTML = `<span class="workspace-top-icon" aria-hidden="true">${ICON}</span><span>Tools</span>`;
  const leaderboard = [...nav.children].find((x) => /\/leaderboard\/$/.test(x.getAttribute("href") || ""));
  leaderboard ? leaderboard.before(a) : nav.append(a);   // Tools comes before Leaderboard
  return true;
};

if (!addTools()) {
  const mo = new MutationObserver(() => { if (addTools()) mo.disconnect(); });
  mo.observe(document.body, { childList: true, subtree: true });
}
