// Site-wide UX polish for dashboard pages (loaded from avatar-nav.js):
//  - fades the page in once sign-in is confirmed (the "Securing your workspace" gate only shows if it is slow)
//  - a slim top progress bar when navigating, and prefetching pages on hover for faster loads
//  - gentle reveal of cards as they scroll into view
//  - long names in the big welcome heading are scaled down instead of wrapping onto 3 lines
const root = document.documentElement;
const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// ---------- page fade-in once signed in ----------
const watchAuth = () => {
  const sync = () => { if (document.body?.dataset.auth === "ready") root.classList.add("ci-ready"); };
  sync();
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["data-auth"] });
};

// ---------- navigation progress bar + prefetch ----------
const bar = document.createElement("div");
bar.className = "ci-progress";
bar.setAttribute("aria-hidden", "true");
const startProgress = () => {
  if (!bar.isConnected) document.body.append(bar);
  bar.classList.remove("ci-progress-done");
  void bar.offsetWidth;            // restart the animation
  bar.classList.add("ci-progress-run");
};
const prefetched = new Set();
const prefetch = (href) => {
  if (prefetched.has(href) || prefetched.size > 40) return;
  prefetched.add(href);
  const link = document.createElement("link");
  link.rel = "prefetch";
  link.href = href;
  document.head.append(link);
};
const internalLink = (a) => {
  if (!a || a.target === "_blank" || a.hasAttribute("download")) return null;
  let url;
  try { url = new URL(a.href, location.href); } catch { return null; }
  if (url.origin !== location.origin || url.hash && url.pathname === location.pathname) return null;
  if (!/\/(dashboard|notes-admin)\//.test(url.pathname)) return null;
  return url;
};
document.addEventListener("pointerover", (e) => {
  const url = internalLink(e.target.closest?.("a[href]"));
  if (url && url.pathname !== location.pathname) prefetch(url.href);
}, { passive: true });
document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const url = internalLink(e.target.closest?.("a[href]"));
  if (url && url.pathname !== location.pathname) startProgress();
});
window.addEventListener("pageshow", () => bar.classList.remove("ci-progress-run"));

// ---------- reveal on scroll ----------
const REVEAL = ".workspace-card, .progress-tile, .ins-card, .insight-card, .track, .tool-mini, .pf-card, .course-card";
const revealCards = () => {
  if (reduceMotion || typeof IntersectionObserver !== "function") return;
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("ci-in");
      io.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.04 });
  const scan = () => {
    let i = 0;
    for (const el of document.querySelectorAll(REVEAL)) {
      if (el.dataset.ciReveal) continue;
      el.dataset.ciReveal = "1";
      // Already visible on load: no hidden-then-shown flicker, just a short stagger.
      const box = el.getBoundingClientRect();
      el.style.setProperty("--ci-delay", `${Math.min(i++, 8) * 40}ms`);
      if (box.top < innerHeight) el.classList.add("ci-in");
      else { el.classList.add("ci-reveal"); io.observe(el); }
    }
  };
  scan();
  new MutationObserver(() => requestAnimationFrame(scan)).observe(document.body, { childList: true, subtree: true });
};

// ---------- tidy long names in the welcome heading ----------
const fitHeading = () => {
  const name = document.getElementById("user-name");
  if (!name) return;
  const fit = () => {
    const len = (name.textContent || "").trim().length;
    name.closest("h1")?.setAttribute("data-long", len > 26 ? "xl" : len > 16 ? "l" : "");
  };
  fit();
  new MutationObserver(fit).observe(name, { childList: true, characterData: true, subtree: true });
};

const start = () => { watchAuth(); revealCards(); fitHeading(); };
if (document.body) start(); else document.addEventListener("DOMContentLoaded", start, { once: true });
