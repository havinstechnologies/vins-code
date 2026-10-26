// Adds the "Tools" item (before Leaderboard) and the "Test" item (after Leaderboard, with Practice moved beside it) to the dashboard's
// top menu (the menu itself is drawn by dashboard.js).
const ITEMS = [
  {
    key: "tools",
    label: "Tools",
    url: new URL("./tools/", import.meta.url).href,
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/></svg>',
    place: "before",
  },
  {
    key: "test",
    label: "Test",
    url: new URL("../fde-test.html", import.meta.url).href,
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="m9 13 2 2 4-4"/></svg>',
    place: "after",
  },
];

const addItems = () => {
  const nav = document.querySelector(".workspace-top-nav");
  if (!nav) return false;
  const leaderboard = [...nav.children].find((x) => /\/leaderboard\/$/.test(x.getAttribute("href") || ""));
  for (const item of ITEMS) {
    if (nav.querySelector(`[data-nav-extra="${item.key}"]`)) continue;
    const a = document.createElement("a");
    a.className = "workspace-top-link";
    a.href = item.url;
    a.dataset.navExtra = item.key;
    if (document.body.dataset.page === item.key) a.setAttribute("aria-current", "page");
    a.innerHTML = `<span class="workspace-top-icon" aria-hidden="true">${item.icon}</span><span>${item.label}</span>`;
    if (!leaderboard) nav.append(a);
    else if (item.place === "before") leaderboard.before(a);
    else leaderboard.after(a);
  }
  // Practice sits right beside Test.
  const practice = [...nav.children].find((x) => /\/practice\/$/.test(x.getAttribute("href") || ""));
  const test = nav.querySelector('[data-nav-extra="test"]');
  if (practice && test && test.previousElementSibling !== practice) test.before(practice);
  return true;
};

if (!addItems()) {
  const mo = new MutationObserver(() => { if (addItems()) mo.disconnect(); });
  mo.observe(document.body, { childList: true, subtree: true });
}
