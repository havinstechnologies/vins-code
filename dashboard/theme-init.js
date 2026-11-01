// The dashboard theme is saved on the learner's account (shared/account-theme.js applies it once the account
// loads), never in the browser. Dark is the default; the toggle lives in the header profile menu (avatar-nav.js).
// Kept as a tiny classic script so every page's <head> include still resolves.
document.documentElement.dataset.themeSource = "account";
