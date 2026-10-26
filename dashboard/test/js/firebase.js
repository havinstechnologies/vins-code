// Student sign-in directly with the batch's Firebase project (Identity Toolkit REST, no SDK).
// The Firebase ID token is then exchanged at the backend (POST /api/auth/sso), which verifies it.
const IDT = 'https://identitytoolkit.googleapis.com/v1/accounts:';

const MESSAGES = {
  INVALID_LOGIN_CREDENTIALS: 'Incorrect email or password for this batch.',
  INVALID_PASSWORD: 'Incorrect email or password for this batch.',
  EMAIL_NOT_FOUND: 'Incorrect email or password for this batch.',
  INVALID_EMAIL: 'Please enter a valid email address.',
  USER_DISABLED: 'Your account is disabled. Please contact your trainer.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many attempts. Please wait a few minutes and try again.',
};

async function call(cfg, method, body) {
  let res;
  try {
    res = await fetch(`${IDT}${method}?key=${encodeURIComponent(cfg.apiKey)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit',
    });
  } catch { throw new Error('Could not reach Firebase. Please check your connection.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = String(data?.error?.message || '').split(/[\s:]/)[0];
    throw new Error(MESSAGES[code] || `Sign-in failed (${code || res.status}).`);
  }
  return data;
}

/** @returns {Promise<string>} Firebase ID token */
export async function firebaseSignIn(cfg, email, password) {
  const d = await call(cfg, 'signInWithPassword', { email, password, returnSecureToken: true });
  return d.idToken;
}

export async function firebaseResetPassword(cfg, email) {
  await call(cfg, 'sendOobCode', { requestType: 'PASSWORD_RESET', email });
}

/**
 * Same-site portal session: the portal's Firebase SDK keeps the signed-in user in this origin's
 * IndexedDB (firebaseLocalStorageDb). If present for this batch's project, exchange its refresh
 * token for a fresh ID token, so a student already signed in on the portal needs no second login.
 * @returns {Promise<string|null>} ID token or null
 */
export async function portalSessionToken(cfg) {
  // Never let a slow network keep the page on the loading screen: give up after 6 s.
  return Promise.race([portalSessionTokenInner(cfg), new Promise((r) => setTimeout(() => r(null), 6000))]);
}

async function portalSessionTokenInner(cfg) {
  const key = `firebase:authUser:${cfg.apiKey}:[DEFAULT]`;
  const read = () => new Promise((resolve) => {
    let req;
    try { req = indexedDB.open('firebaseLocalStorageDb'); } catch { resolve(null); return; }
    req.onerror = () => resolve(null);
    req.onupgradeneeded = () => { req.transaction.abort(); resolve(null); }; // no portal DB: don't create one
    req.onsuccess = () => {
      const db = req.result;
      try {
        const g = db.transaction('firebaseLocalStorage', 'readonly').objectStore('firebaseLocalStorage').get(key);
        g.onsuccess = () => { db.close(); resolve(g.result?.value || null); };
        g.onerror = () => { db.close(); resolve(null); };
      } catch { db.close(); resolve(null); }
    };
  });
  const user = await read();
  const refresh = user?.stsTokenManager?.refreshToken;
  if (!refresh) return null;
  try {
    const res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(cfg.apiKey)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh }), credentials: 'omit',
    });
    if (!res.ok) return null;
    return (await res.json()).id_token || null;
  } catch { return null; }
}
