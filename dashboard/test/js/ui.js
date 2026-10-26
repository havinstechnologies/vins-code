// Small DOM helpers. All dynamic text goes through esc() or textContent.
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const main = () => document.getElementById('main');
export function render(html) {
  const m = main();
  m.innerHTML = html;
  m.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  return m;
}

export function toast(message, tone = 'info') {
  const box = document.getElementById('toasts');
  const t = document.createElement('div');
  t.className = `toast ${tone}`;
  t.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  t.textContent = message;
  box.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, tone === 'error' ? 6000 : 3500);
}

/** Modal dialog. Returns a promise resolving to true (confirm) / false. */
export function confirmDialog({ title, body, confirm = 'Confirm', cancel = 'Cancel', tone = 'primary' }) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    const prev = document.activeElement;
    root.innerHTML = `<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt">
      <h2 id="mt">${esc(title)}</h2><div class="modal-body">${body}</div>
      <div class="modal-actions"><button class="btn ghost" data-v="0">${esc(cancel)}</button>
      <button class="btn ${tone}" data-v="1">${esc(confirm)}</button></div></div></div>`;
    const done = (v) => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); prev?.focus?.(); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') done(false); };
    document.addEventListener('keydown', onKey);
    root.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => done(b.dataset.v === '1')));
    root.querySelector('.modal-backdrop').addEventListener('click', (e) => { if (e.target.classList.contains('modal-backdrop')) done(false); });
    // Enter inside a form in the dialog = confirm (never a real form submission).
    root.querySelector('form')?.addEventListener('submit', (e) => { e.preventDefault(); root.querySelector('[data-v="1"]').click(); });
    (root.querySelector('.modal-body input, .modal-body textarea') || root.querySelector('[data-v="1"]')).focus();
  });
}

export const loading = (label = 'Loading…') => `<div class="state"><div class="spinner" aria-hidden="true"></div><p>${esc(label)}</p></div>`;
export const empty = (icon, title, text = '') => `<div class="state empty"><div class="state-icon" aria-hidden="true">${icon}</div><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}</div>`;
export const errorState = (err) => `<div class="state error"><div class="state-icon" aria-hidden="true">⚠️</div><h3>Something went wrong</h3><p>${esc(err?.message || err)}</p><button class="btn" data-retry>Try again</button></div>`;

export function bindRetry(root, fn) { root.querySelector('[data-retry]')?.addEventListener('click', fn); }

export const fmtDate = (s) => (s ? new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
export const fmtDateTime = (s) => (s ? new Date(s).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '-');
export const fmtDuration = (sec) => {
  sec = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(sec / 3600); const m = Math.floor((sec % 3600) / 60); const s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
};
export const pct = (v) => `${Math.round((v || 0) * 10) / 10}%`;
export const scoreTone = (p) => (p >= 85 ? 'good' : p >= 60 ? 'ok' : 'bad');
export const cap = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

/** Read a form into an object (checkbox groups with same name -> array). */
export function formData(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    if (el.type === 'checkbox') {
      if (form.querySelectorAll(`[name="${el.name}"]`).length > 1) { (out[el.name] ||= []); if (el.checked) out[el.name].push(el.value); } else out[el.name] = el.checked;
    } else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; } else out[el.name] = el.value;
  }
  return out;
}

export async function withBusy(btn, fn) {
  const label = btn.innerHTML; btn.disabled = true; btn.classList.add('busy');
  try { return await fn(); } finally { btn.disabled = false; btn.classList.remove('busy'); btn.innerHTML = label; }
}
