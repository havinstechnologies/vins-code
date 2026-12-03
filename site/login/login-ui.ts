// Login page extras. Sign-in itself stays in firebase-auth.js; this file only adds:
//   - show / hide password, Caps Lock warning, live email check
//   - shakes the card on a failed sign-in, Ctrl/Cmd+Enter to submit
//   - copies the typed email into the reset dialog
const $ = (s) => document.querySelector(s);
const form = $(".login_box");
const email = $("#user");
const pass = $("#pass");
const remember = $("#remember");
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Older versions remembered the last email in this browser; that copy is deleted.
try { localStorage.removeItem("vinscode:last-email"); } catch { /* storage blocked */ }
const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const WARN = icon('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>');

// What the box does: ticked = Firebase keeps the sign-in on this device (LOCAL), so next visit opens straight in;
// unticked = this tab only (SESSION), signed out when it closes. firebase-auth.js picks the persistence.
const rememberNote = $("#remember-note");
const noteRemember = () => {
  rememberNote.textContent = remember.checked
    ? "You'll open straight into your dashboard next time (up to 12 hours)."
    : "You'll be signed out when you close this tab.";
};
remember.addEventListener("change", noteRemember);
noteRemember();

// Live email check: quiet while typing, explains once the field is left.
const emailField = $("#email-field");
const emailHint = $("#email-hint");
function checkEmail(final) {
  const v = email.value.trim();
  const ok = EMAIL.test(v);
  emailField.dataset.valid = !v ? "" : ok ? "true" : final ? "false" : "";
  emailHint.innerHTML = v && !ok && final ? `${WARN}Enter a full email address, like name@example.com.` : "";
  email.setAttribute("aria-invalid", String(Boolean(v && !ok && final)));
  return ok;
}
email.addEventListener("input", () => checkEmail(emailField.dataset.valid === "false"));
email.addEventListener("blur", () => checkEmail(true));
if (email.value) checkEmail(false);

// Block an obviously bad submit before firebase-auth.js sends it.
form.addEventListener("submit", (e) => {
  const okEmail = checkEmail(true);
  if (!okEmail || !pass.value) {
    e.preventDefault();
    e.stopImmediatePropagation();
    (okEmail ? pass : email).focus();
    if (okEmail) passHint("Enter your password.", false);
    shake();
  }
}, true);

// No password-manager suggestions: browsers offer saved logins on any type="password" field whatever autocomplete
// says, so on desktop the password stays a text field hidden with CSS (-webkit-text-security, .is-masked) and the
// browser doesn't see a login form. Phones get a real password field back, since their keyboards learn words typed
// into text fields, and so do browsers that can't mask text.
const cssMask = CSS.supports("-webkit-text-security", "disc") && matchMedia("(hover: hover) and (pointer: fine)").matches;
if (!cssMask) { pass.type = "password"; pass.classList.remove("is-masked"); }
const passShown = () => (cssMask ? !pass.classList.contains("is-masked") : pass.type === "text");

// Show / hide password
const toggle = $("#toggle-pass");
toggle.addEventListener("click", () => {
  const show = !passShown();
  if (cssMask) pass.classList.toggle("is-masked", !show);
  else pass.type = show ? "text" : "password";
  toggle.setAttribute("aria-pressed", String(show));
  toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
  pass.focus({ preventScroll: true });
  const end = pass.value.length;
  try { pass.setSelectionRange(end, end); } catch { /* not supported for this type */ }
});
// Never submit while the password is shown as plain text.
form.addEventListener("submit", () => { if (passShown()) toggle.click(); });

// Caps Lock warning
const passHintEl = $("#pass-hint");
function passHint(text, warn = true) {
  passHintEl.classList.toggle("warn", warn);
  passHintEl.innerHTML = text ? `${WARN}${text}` : "";
}
const caps = (e) => {
  if (typeof e.getModifierState !== "function") return;
  passHint(e.getModifierState("CapsLock") ? "Caps Lock is on." : "");
};
pass.addEventListener("keydown", caps);
pass.addEventListener("keyup", caps);
pass.addEventListener("blur", () => passHint(""));

// Shake on a failed sign-in (firebase-auth.js sets data-state="error" on #auth-status).
const status = $("#auth-status");
function shake() {
  form.classList.remove("shake");
  void form.offsetWidth;
  form.classList.add("shake");
}
form.addEventListener("animationend", () => form.classList.remove("shake"));
new MutationObserver(() => {
  if (status.dataset.state === "error") { shake(); pass.select(); }
}).observe(status, { attributes: true, attributeFilter: ["data-state"], childList: true });

// Ctrl/Cmd + Enter submits from anywhere on the card.
form.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); form.requestSubmit(); }
});


// Copy the typed email into the reset dialog when it opens.
$("#forgot-password").addEventListener("click", () => {
  const v = email.value.trim();
  setTimeout(() => { const r = $("#reset-email"); if (v && !r.value) r.value = v; }, 0);
});
