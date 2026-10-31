// Login page extras. Sign-in itself stays in firebase-auth.js; this file only adds:
//   - show / hide password, Caps Lock warning, live email check
//   - remembers the last email on this device (only when "Keep me signed in" is ticked) and greets by time of day
//   - shakes the card on a failed sign-in, Ctrl/Cmd+Enter to submit
//   - copies the typed email into the reset dialog, typing code window, cursor spotlight
const $ = (s) => document.querySelector(s);
const form = $(".login_box");
const email = $("#user");
const pass = $("#pass");
const remember = $("#remember");
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LAST = "codeinit:last-email";
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* storage blocked */ } },
};
const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const WARN = icon('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>');

// Greeting
const hour = new Date().getHours();
$("#greeting").textContent = hour < 5 ? "Burning the midnight oil?" : hour < 12 ? "Good morning 👋" : hour < 17 ? "Good afternoon 👋" : "Good evening 👋";

// Remembered email
const last = store.get(LAST);
if (last && !email.value) {
  email.value = last;   // the box stays unticked: staying signed in is always the learner's own choice
  queueMicrotask(() => pass.focus());
}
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
form.addEventListener("submit", () => store.set(LAST, remember.checked && EMAIL.test(email.value.trim()) ? email.value.trim() : ""), true);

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

// Show / hide password
const toggle = $("#toggle-pass");
toggle.addEventListener("click", () => {
  const show = pass.type === "password";
  pass.type = show ? "text" : "password";
  toggle.setAttribute("aria-pressed", String(show));
  toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
  pass.focus({ preventScroll: true });
  const end = pass.value.length;
  try { pass.setSelectionRange(end, end); } catch { /* not supported for this type */ }
});
// Never submit a visible password field (keeps password managers happy).
form.addEventListener("submit", () => { if (pass.type === "text") toggle.click(); });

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

// Decorative code window, typed out once.
const typer = $("#typer");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const CODE = [
  ["c", "# your learning journey continues\n"],
  ["k", "from"], ["", " codeinit "], ["k", "import"], ["", " Learner\n\n"],
  ["", "me = "], ["f", "Learner"], ["", "("], ["s", "\"you\""], ["", ")\n"],
  ["", "me."], ["f", "resume"], ["", "(track="], ["s", "\"AI Engineering\""], ["", ")\n"],
  ["f", "print"], ["", "(me.streak, me.points)  "], ["c", "# 🔥 keep going"],
];
if (typer && getComputedStyle(typer.closest(".code")).display !== "none") {
  const caret = Object.assign(document.createElement("span"), { className: "caret" });
  typer.append(caret);
  let part = 0, ch = 0, span = null;
  const step = () => {
    if (part >= CODE.length) return;
    const [cls, text] = CODE[part];
    if (!span) { span = document.createElement("span"); if (cls) span.className = cls; typer.insertBefore(span, caret); }
    span.textContent = text.slice(0, ++ch);
    if (ch >= text.length) { part++; ch = 0; span = null; }
    setTimeout(step, reduced ? 0 : text[ch - 1] === "\n" ? 220 : 26 + Math.random() * 40);
  };
  setTimeout(step, reduced ? 0 : 600);
}

// Soft spotlight that follows the cursor.
const spot = $("#spot");
if (spot && !reduced && matchMedia("(pointer: fine)").matches) {
  let raf = 0;
  addEventListener("pointermove", (e) => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => { spot.style.left = `${e.clientX}px`; spot.style.top = `${e.clientY}px`; });
  }, { passive: true });
}
