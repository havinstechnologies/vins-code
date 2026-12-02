// The dashboard theme (dark by default, or light), saved on the learner's account: users/{uid}/prefs/ui.theme.
// Importing this module applies the saved theme as soon as the account loads; saveTheme() stores a new choice.
// An older version kept the choice in this browser ("ci-theme"); it is moved to the account once and deleted.
// "ci-theme-hint" is only a first-paint copy for dashboard/theme-init.js; the account stays the source of truth.
import { prefs, setPrefs } from "./account-store.js";

export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === "light") root.dataset.theme = "light"; else delete root.dataset.theme;
  try { localStorage.setItem("ci-theme-hint", theme === "light" ? "light" : "dark"); } catch { /* storage blocked */ }
  window.dispatchEvent(new CustomEvent("theme:changed", { detail: { theme: theme === "light" ? "light" : "dark" } }));
}
export function saveTheme(theme) {
  try { localStorage.setItem("ci-theme-hint", theme === "light" ? "light" : "dark"); } catch { /* storage blocked */ }
  return setPrefs("ui", { theme: theme === "light" ? "light" : "dark" });
}

export const themeReady = prefs("ui", { "ci-theme": "theme" }).then((ui) => { applyTheme(ui.theme); return ui; });
