// The dashboard theme is saved on the learner's account (shared/account-theme.js applies it once the account
// loads). Dark is the default; the toggle lives in the header profile menu (avatar-nav.js).
// Loading the account takes a moment, so this tiny classic script paints the right theme first: account-theme.js
// keeps a one-word copy of the account's theme in this browser ("ci-theme-hint"), read here before any CSS loads.
// The canvas colour is set too, so a dark page never flashes white (and a light one never flashes black).
(() => {
  const root = document.documentElement;
  root.dataset.themeSource = "account";
  let hint = null;
  try { hint = localStorage.getItem("ci-theme-hint"); } catch { /* storage blocked */ }
  if (hint === "light") root.dataset.theme = "light";
  const style = document.createElement("style");
  style.textContent = 'html{color-scheme:dark;background-color:#090705}html[data-theme="light"]{color-scheme:light;background-color:#f4f3f1}';
  document.head.append(style);
})();
