// session-limit.js
// Signs the user out 12 hours after they signed in, even with "Remember me".
// Plain (un-obfuscated) module kept outside src/ so build.mjs never overwrites it.
// Load it after the page's own Firebase modules so the app is initialized.

import { getApps } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

const MAX_SESSION_MS = 12 * 60 * 60 * 1000;
const LOGIN_PATH = "/login/";

let expiryTimer = null;

function expire(auth) {
  signOut(auth).finally(() => {
    if (!location.pathname.startsWith(LOGIN_PATH)) location.replace(LOGIN_PATH);
  });
}

function watch(app) {
  const auth = getAuth(app);
  onAuthStateChanged(auth, (user) => {
    clearTimeout(expiryTimer);
    if (!user) return;
    const signedInAt = Date.parse(user.metadata.lastSignInTime);
    if (Number.isNaN(signedInAt)) return;
    const remaining = signedInAt + MAX_SESSION_MS - Date.now();
    if (remaining <= 0) expire(auth);
    else expiryTimer = setTimeout(() => expire(auth), remaining);
  });
}

// Pages initialize Firebase inside their own modules; wait for that to happen.
let attempts = 0;
(function waitForApp() {
  const [app] = getApps();
  if (app) return watch(app);
  if (++attempts < 100) setTimeout(waitForApp, 100);
})();
