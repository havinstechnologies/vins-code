// The site may be served from the domain root or from a subfolder
// (for example a GitHub Pages project site), so work out the base first.
const segments = window.location.pathname.split("/").filter(Boolean);
const base = window.location.hostname.endsWith("github.io") && segments.length
  ? `/${segments[0]}/`
  : "/";
const set = (id, attr, value) => {
  const el = document.querySelector(id);
  if (el) el.setAttribute(attr, value);
};
set("#home-link", "href", base);
set("#dashboard-link", "href", `${base}dashboard/`);
set("#logo", "src", `${base}assets/vins-code-logo.png`);
set("#favicon", "href", `${base}assets/favicon.png`);

// Shows the address that was not found, so the visitor can see the mistake.
const path = document.querySelector("#requested-path");
if (path) path.textContent = `Not found: ${window.location.pathname}${window.location.search}`;
