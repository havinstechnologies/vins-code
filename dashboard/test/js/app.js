// App shell: single sign-on from the batch portal, session, hash router, navigation.
import { get, post, auth, setUnauthorizedHandler } from './api.js';
import { esc, render, toast, loading, $ } from './ui.js';
import { sessionToken, signIn, syncResults } from './fde-sync.js';
import { PORTAL } from './portal-config.js';
import { prefs, setPrefs } from '../../../shared/account-store.js';
let autoTried = false;
const IS_ADMIN_PAGE = /\/admin(\/|\/index\.html)?$/.test(location.pathname);
// Folder the app lives in (e.g. "/assessment/"), so links work inside any portal site.
const BASE = location.pathname.replace(/admin(\/|\/index\.html)?$/, '').replace(/index\.html$/, '');
// The last batch picked is saved on the account (users/{uid}/prefs/test), never in the browser.
const lastSlot = () => Promise.race([prefs('test', { ci_last_batch: 'lastSlot' }).then((d) => d.lastSlot || ''), new Promise((r) => setTimeout(() => r(''), 1500))]);
const inPortal = () => BASE !== '/';

export const session = { user: null };

// ---------------- Student profile (round picture + card) ----------------
let profileCache = null;
// One global listener: clicking outside the profile card or pressing Escape closes it.
const closeProfile = () => { const c = document.getElementById('pf-card'); if (c && !c.hidden) { c.hidden = true; document.getElementById('pf-btn')?.setAttribute('aria-expanded', 'false'); } };
document.addEventListener('click', (ev) => { if (!ev.target.closest?.('.profile')) closeProfile(); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeProfile(); });
const initialsOf = (n) => String(n || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
function profileAvatar(u, p, size = '') {
  return p?.photo
    ? `<img class="pf-av ${size}" src="${esc(p.photo)}" alt="" referrerpolicy="no-referrer">`
    : `<span class="pf-av ${size}" aria-hidden="true">${esc(initialsOf(u.name))}</span>`;
}
function profileCard(u, p, switcher) {
  const s = u.student;
  const stat = (label, value) => `<div class="pf-stat"><strong>${value}</strong><span>${esc(label)}</span></div>`;
  return `<div class="pf-head">${profileAvatar(u, p, 'lg')}<div><strong class="pf-name">${esc(u.name)}</strong>
      <div class="pf-email">${esc(u.email)}</div><div class="small muted">${esc(s.batch.name)} · ${esc(s.mode === 'online' ? 'Online' : 'Offline')}</div></div></div>
    ${p ? `<div class="pf-stats">${stat('Points this month', p.points)}${stat('Tests taken', p.tests)}${stat('Rank', p.rank ? `#${p.rank}` : '-')}${stat('Accuracy', `${Math.round(p.accuracy)}%`)}</div>
      <p class="small muted pf-note">${p.correct}/${p.total} correct answers · 1 point per correct answer${p.streak ? ` · 🔥 ${p.streak} day streak` : ''}</p>`
    : '<div class="pf-stats"><div class="spinner sm"></div></div>'}
    ${s.enrollments?.length > 1 ? `<div class="pf-switch">${switcher}</div>` : ''}
    <div class="pf-actions"><a class="btn ghost sm" href="#/results">My tests</a><a class="btn ghost sm" href="#/leaderboard">Leaderboard</a><button class="btn sm danger" id="logout" type="button">Sign out</button></div>`;
}

// 1) Portal hand-off: "#sso=<Firebase ID token>". Remove it from the URL before anything else.
const ssoToken = location.hash.startsWith('#sso=') ? decodeURIComponent(location.hash.slice(5)) : null;
if (ssoToken) history.replaceState(null, '', location.pathname + location.search);

const routes = [];
export function route(pattern, role, load) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ re, keys, role, load });
}

let leaveGuard = null;
/** A view can register a guard (e.g. test in progress). Return a message to block navigation. */
export const setLeaveGuard = (fn) => { leaveGuard = fn; };

const STUDENT_NAV = [['#/', 'Dashboard'], ['#/results', 'My tests'], ['#/progress', 'Progress'], ['#/leaderboard', 'Leaderboard']];
const ADMIN_NAV = [['#/admin', 'Dashboard'], ['#/admin/generate', 'AI Generator'],
  ['#/admin/students', 'Students'], ['#/admin/results', 'Results'], ['#/admin/leaderboard', 'Leaderboard'], ['#/admin/analytics', 'Analytics'], ['#/admin/settings', 'Settings']];

function renderChrome() {
  const bar = document.getElementById('topbar');
  const u = session.user;
  bar.hidden = !u;
  if (!u) return;
  const items = u.role === 'admin' ? ADMIN_NAV : STUDENT_NAV;
  const cur = location.hash || '#/';
  document.getElementById('nav').innerHTML = items.map(([h, l]) => {
    const active = h === '#/' || h === '#/admin' ? cur === h || cur === `${h}/` || (h === '#/' && cur === '') : cur.startsWith(h);
    return `<a href="${h}" ${active ? 'aria-current="page"' : ''}>${esc(l)}</a>`;
  }).join('');
  const s = u.student;
  const switcher = s && s.enrollments?.length > 1
    ? `<label class="sr-only" for="enr">Batch</label><select id="enr" class="enr">${s.enrollments.map((e) => `<option value="${esc(e.id)}" ${e.id === s.id ? 'selected' : ''}>${esc(e.batch.name)} · ${esc(e.mode)}</option>`).join('')}</select>`
    : s ? `<span class="chip">${esc(s.batch.name)} · ${esc(s.mode)}</span>` : '<span class="chip admin">Admin</span>';
  const portalLink = u.role === 'student' && inPortal() ? `<a class="btn ghost sm" href="${esc(new URL('../', location.origin + BASE).pathname)}">← Dashboard</a>` : '';
  if (u.role === 'student') {
    // Round profile picture + name; click opens the profile card (email, points, tests, rank).
    document.getElementById('me').innerHTML = `${portalLink}
      <div class="profile">
        <button class="pf-btn" id="pf-btn" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="pf-card" title="Your profile">
          ${profileAvatar(u, profileCache)}</button>
        <span class="me-name">${esc(u.name)}</span>
        <div class="pf-card" id="pf-card" role="dialog" aria-label="Your profile" hidden></div>
      </div>`;
    const btn = $('#pf-btn'); const card = $('#pf-card');
    const close = () => { card.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!card.hidden) return close();
      card.hidden = false; btn.setAttribute('aria-expanded', 'true');
      card.innerHTML = profileCard(u, profileCache, switcher);
      bindCard();
      try {
        profileCache = (await get('/student/profile')).profile;
        if (!card.hidden) { card.innerHTML = profileCard(u, profileCache, switcher); bindCard(); }
        btn.innerHTML = profileAvatar(u, profileCache);
      } catch { /* keep basic card */ }
    });
    function bindCard() {
      $('#logout')?.addEventListener('click', logout);
      $('#enr')?.addEventListener('change', async (ev) => {
        try { const r = await post('/auth/switch-batch', { enrollmentId: ev.target.value }); session.user = r.user; profileCache = null; toast('Switched batch.'); navigate(); } catch (err) { toast(err.message, 'error'); }
      });
    }
    // Load the photo for the small avatar once per session.
    if (!profileCache) get('/student/profile').then((r) => { profileCache = r.profile; if ($('#pf-btn')) $('#pf-btn').innerHTML = profileAvatar(u, profileCache); }).catch(() => {});
    return;
  }
  document.getElementById('me').innerHTML = `${portalLink}${switcher}<span class="me-name" title="${esc(u.email)}">${esc(u.name)}</span>
    <button class="btn ghost sm" id="logout">Sign out</button>`;
  $('#logout').addEventListener('click', logout);
  $('#enr')?.addEventListener('change', async (e) => {
    try { const r = await post('/auth/switch-batch', { enrollmentId: e.target.value }); session.user = r.user; toast('Switched batch.'); navigate(); } catch (err) { toast(err.message, 'error'); }
  });
}

async function logout() {
  try { await post('/auth/logout'); } catch { /* ignore */ }
  auth.clear(); session.user = null; leaveGuard = null; profileCache = null;
  location.hash = '';
  signedOut();
}

export async function navigate() {
  const hash = (location.hash || '#/').slice(1).split('?')[0] || '/';
  if (!session.user) return signedOut();
  renderChrome();
  for (const r of routes) {
    const m = r.re.exec(hash);
    if (!m) continue;
    if (r.role !== session.user.role) break;
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    render(loading());
    try { await r.load(params); } catch (e) { render(`<div class="state error"><h3>Could not load this page</h3><p>${esc(e.message)}</p></div>`); }
    return;
  }
  location.replace(session.user.role === 'admin' ? '#/admin' : '#/');
}

let lastHash = location.hash;
window.addEventListener('hashchange', () => {
  // Portal re-used an already-open window: only the fragment changed, so handle SSO here too.
  if (location.hash.startsWith('#sso=')) {
    const t = decodeURIComponent(location.hash.slice(5));
    history.replaceState(null, '', location.pathname + location.search);
    leaveGuard = null;
    ssoSignIn(t);
    return;
  }
  if (leaveGuard) {
    const msg = leaveGuard(location.hash);
    if (msg && !confirm(msg)) { history.replaceState(null, '', lastHash || '#/'); return; }
  }
  lastHash = location.hash;
  navigate();
});

// ---------------- Signed-out screens ----------------

async function signedOut(message) {
  renderChrome();
  let portals = [];
  try { portals = (await get('/auth/portals', { quiet401: true })).portals; } catch { /* offline */ }
  if (IS_ADMIN_PAGE) return adminLogin(message);
  const all = portals.filter((p) => p.firebase);
  // This repo's own Firebase (js/portal-config.js) decides the batch; otherwise match by site.
  const fromRepo = PORTAL ? [{ batch: { id: PORTAL.batchId, name: PORTAL.batchName }, mode: PORTAL.mode, firebase: PORTAL.firebase }] : [];
  const own = fromRepo.length ? fromRepo : all.filter((p) => { try { return new URL(p.url).origin === location.origin; } catch { return false; } });
  const slots = own.length ? own : all;
  const locked = own.length === 1 ? own[0] : null;
  // Already signed in on this portal? Sign in here automatically (once per page load).
  if (locked && !message && !autoTried) {
    autoTried = true;
    render(loading('Signing you in with your portal account…'));
    const tok = await sessionToken();
    if (tok) return ssoSignIn(tok);
  }
  const key = (p) => `${p.batch.id}:${p.mode}`;
  const last = await lastSlot();
  const opts = (mode) => slots.filter((p) => p.mode === mode)
    .map((p) => `<option value="${esc(key(p))}" ${key(p) === last ? 'selected' : ''}>${esc(p.batch.name)} · ${esc(mode === 'online' ? 'Online' : 'Offline')}</option>`).join('');
  render(`<section class="auth">
    <div class="auth-card">
      <div class="auth-brand"><img class="brand-mark lg logo" src="/assets/code-init-logo.png" alt="Code Init" width="96" height="96"><h1>Code Init</h1><p class="tag">Learn. Practice. Assess. Improve.</p></div>
      ${message ? `<div class="alert error" role="alert">${esc(message)}</div>` : ''}
      <form id="slogin" class="form" novalidate>
        ${locked ? `<input type="hidden" name="slot" value="${esc(key(locked))}"><p class="batch-lock">Batch: <strong>${esc(locked.batch.name)} · ${esc(locked.mode === 'online' ? 'Online' : 'Offline')}</strong></p>`
    : `<label>Your batch<select name="slot" required><option value="">Select your batch</option>
          <optgroup label="Online">${opts('online')}</optgroup><optgroup label="Offline">${opts('offline')}</optgroup></select></label>`}
        <label>Email<input name="email" type="email" autocomplete="username" required></label>
        <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
        <p class="form-error" id="serr" role="alert"></p>
        <button class="btn primary block lg">Sign in</button>
      </form>
      <p class="small muted center admin-link"><a href="${esc(BASE)}admin/index.html">Admin sign in</a></p>
    </div></section>`);
  const form = $('#slogin');
  const slotOf = () => slots.find((p) => key(p) === form.slot.value);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button.primary'); const slot = slotOf();
    $('#serr').textContent = '';
    if (!slot) { $('#serr').textContent = 'Please select your batch.'; return; }
    if (!form.email.value.trim() || !form.password.value) { $('#serr').textContent = 'Enter your email and password.'; return; }
    btn.disabled = true;
    try {
      const idToken = await signIn(form.email.value.trim(), form.password.value);
      setPrefs('test', { lastSlot: key(slot) });
      await ssoSignIn(idToken);
    } catch (err) { $('#serr').textContent = err.message; btn.disabled = false; }
  });
}

function adminLogin(message) {
  render(`<section class="auth">
    <div class="auth-card">
      <div class="auth-brand"><img class="brand-mark lg logo" src="/assets/code-init-logo.png" alt="Code Init" width="96" height="96"><h1>Admin panel</h1><p class="tag">Code Init</p></div>
      ${message ? `<div class="alert error" role="alert">${esc(message)}</div>` : ''}
      <form id="login" class="form" novalidate>
        <label>Username or email<input name="email" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
        <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
        <p class="form-error" id="lerr" role="alert"></p>
        <button class="btn primary block lg">Sign in</button>
      </form>
      <p class="small muted center admin-link"><a href="${esc(BASE)}index.html">Student sign in</a></p>
    </div></section>`);
  $('#login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target; const btn = f.querySelector('button');
    btn.disabled = true; $('#lerr').textContent = '';
    try {
      const r = await post('/auth/login', { email: f.email.value.trim(), password: f.password.value });
      session.user = r.user; location.hash = '#/admin'; navigate();
    } catch (err) { $('#lerr').textContent = err.message; btn.disabled = false; }
  });
}

async function ssoSignIn(token) {
  render(loading('Signing you in from your batch portal…'));
  try {
    auth.clear();
    const r = await post('/auth/sso', { idToken: token });
    session.user = r.user;
    syncResults(r.user.name);
    history.replaceState(null, '', '#/');
    lastHash = '#/';
    return navigate();
  } catch (e) {
    auth.clear(); session.user = null;
    return signedOut(e.message);
  }
}

async function start() {
  setUnauthorizedHandler(() => { session.user = null; leaveGuard = null; signedOut('Your session ended. Please open Code Init again from your batch portal.'); });
  await Promise.all([import('./views/student.js'), import('./views/admin.js')]);
  if (ssoToken) return ssoSignIn(ssoToken);
  if (auth.token) {
    try { session.user = (await get('/auth/me', { quiet401: true })).user; } catch { auth.clear(); }
  }
  navigate();
}

start().catch((e) => { auth.clear(); session.user = null; signedOut(`Could not start: ${e?.message || e}`); });
// Last resort: if the screen is still just a spinner after 25 s, show the sign-in screen with a message.
setTimeout(() => {
  const m = document.getElementById('main');
  if (m && m.querySelector('.spinner') && !m.querySelector('form, .card, .auth-card')) {
    signedOut('This is taking longer than expected. Please check your connection and try again.');
  }
}, 25000);
