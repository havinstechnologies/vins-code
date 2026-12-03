// Page loading bar: a thin blue-to-pink line crawls along the top while the next page loads after a link click.
// Styles live in /assets/ui.css (.ci-loadbar, html.ci-navigating). Plain script, loaded with defer on every page.
(() => {
  const root = document.documentElement;
  const bar = document.createElement("div");
  bar.className = "ci-loadbar";
  bar.setAttribute("aria-hidden", "true");
  document.body.append(bar);

  // Same-origin link to another page, opened in this tab, and not already handled by the page's own script.
  function leavesPage(event: MouseEvent): boolean {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return false;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return false;
    return url.pathname !== location.pathname || url.search !== location.search;
  }

  document.addEventListener("click", (event) => {
    if (leavesPage(event)) root.classList.add("ci-navigating");
  });
  // Back/forward restores this page from the cache with the bar still running: reset it.
  addEventListener("pageshow", (event) => {
    if (event.persisted) root.classList.remove("ci-navigating");
  });
})();
