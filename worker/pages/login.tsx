import { h } from "../jsx";

// Sign-in page. Ids and classes the scripts rely on stay as they were: firebase-auth.js reads .wrapper,
// .login_box, #user, #pass, #remember, .input-submit, #forgot-password, #auth-status and the reset dialog;
// login-ui.js adds the email check, show password, Caps Lock warning and the shake on a failed sign-in.
// No browser suggestions: autocomplete is off on the form and every field, the fields have neutral names, and
// the data-*ignore attributes keep 1Password, LastPass and Bitwarden from offering saved logins here.
// Browsers' own password managers ignore all of that on a type="password" field, so the password is sent as a
// text field masked with CSS (.is-masked); login-ui.js turns it back into a real password field on phones and in
// browsers that can't mask text.

const SUPPORT = "info@havins.in";

export default () => (
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <meta name="theme-color" content="#000000" />
      <meta name="description" content="Sign in to Vins Code to continue your courses, labs, multi-cloud sandbox and AI career tools." />
      <link rel="icon" type="image/png" sizes="64x64" href="/assets/favicon.png" />
      <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />
      <title>Sign in | Vins Code</title>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
      <link rel="stylesheet" href={"https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"} />
      <link rel="stylesheet" href="/login/login.css" />
      <link rel="stylesheet" href="/assets/ui.css" />
      <script src="/assets/glass.js" defer></script>
    </head>
    <body>
      <div class="wrapper">
        <aside class="auth-aside">
          <a class="brand-top" href="/">
            <img src="/assets/vins-code-logo.png" alt="" width="40" height="40" />
            <span>
              <strong>Vins Code</strong>
              <small>by Havins Technologies</small>
            </span>
          </a>
          <div class="auth-aside-body">
            <h2>Learn, build and get hired, <em>in one place.</em></h2>
            <p class="auth-lead">Courses, hands-on labs, a multi-cloud sandbox and AI career tools, all in your Vins Code account.</p>
            <ul class="auth-points">
              <li>
                <span class="auth-point-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M8 7h8M8 11h6" /></svg>
                </span>
                <span><b>Courses and certificates</b>Learn at your own pace and earn a certificate for every course you finish.</span>
              </li>
              <li>
                <span class="auth-point-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19a4.5 4.5 0 1 0-1.4-8.78A6 6 0 0 0 4.5 12.5 3.5 3.5 0 0 0 6 19z" /></svg>
                </span>
                <span><b>Labs and the multi-cloud sandbox</b>Jupyter, Colab and Python in the browser, plus AWS, Azure and Google Cloud sandboxes.</span>
              </li>
              <li>
                <span class="auth-point-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" /></svg>
                </span>
                <span><b>AI career tools</b>AI mock interview, resume builder, ATS check and job finder.</span>
              </li>
            </ul>
          </div>
          <div class="auth-aside-foot">
            <span>© 2023 Havins Technologies</span>
            <a href={`mailto:${SUPPORT}`}>Support: {SUPPORT}</a>
          </div>
        </aside>
        <main class="auth-main">
          <a class="auth-mobile-brand" href="/">
            <img src="/assets/vins-code-logo.png" alt="" width="32" height="32" />
            <strong>Vins Code</strong>
          </a>
          <form class="login_box" action="#" method="post" autocomplete="off" novalidate>
            <div class="login-header">
              <h1>Sign in</h1>
              <p>Enter the email and password for your Vins Code account.</p>
            </div>
            <div class="field" id="email-field">
              <div class="field-top">
                <label for="user" class="label">Email address</label>
              </div>
              <div class="input_box">
                <input type="text" id="user" name="vc-id" class="input-field" placeholder="you@example.com" autocomplete="off" data-1p-ignore data-lpignore="true" data-bwignore data-form-type="other" inputmode="email" autocapitalize="none" spellcheck="false" aria-describedby="email-hint" required autofocus />
                <svg class="check-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M20 6 9 17l-5-5"></path>
                </svg>
              </div>
              <p class="hint" id="email-hint" aria-live="polite"></p>
            </div>
            <div class="field" id="pass-field">
              <div class="field-top">
                <label for="pass" class="label">Password</label>
                <span class="forgot">
                  <a href="#" id="forgot-password">Forgot password?</a>
                </span>
              </div>
              <div class="input_box">
                <input type="text" id="pass" name="vc-key" class="input-field is-masked" placeholder="Enter your password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" data-1p-ignore data-lpignore="true" data-bwignore data-form-type="other" aria-describedby="pass-hint" required />
                <button type="button" class="toggle-pass" id="toggle-pass" aria-label="Show password" aria-pressed="false" aria-controls="pass">
                  <svg class="eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                  <svg class="eye-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9.9 4.2A10 10 0 0 1 12 4c6.4 0 10 8 10 8a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.6 8 10 8a9.7 9.7 0 0 0 5.4-1.6"></path>
                    <path d="M14.1 14.1a3 3 0 1 1-4.2-4.2M2 2l20 20"></path>
                  </svg>
                </button>
              </div>
              <p class="hint warn" id="pass-hint" aria-live="polite"></p>
            </div>
            <div class="remember-forgot">
              <div class="remember-me">
                <input type="checkbox" id="remember" name="remember" aria-describedby="remember-note" />
                <label for="remember">Keep me signed in on this device</label>
              </div>
              <small class="remember-note" id="remember-note" aria-live="polite"></small>
            </div>
            <div class="submit-wrap">
              <input type="submit" class="input-submit" value="Sign in" />
              <span class="spinner" aria-hidden="true"><i></i>Signing in…</span>
            </div>
            <p id="auth-status" class="auth-status" role="status" aria-live="polite"></p>
            <p class="auth-secure">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
              Encrypted connection · Signed out automatically after 12 hours
            </p>
            <div class="login-foot">
              <p>New to Vins Code? <a href="/#pricing">View plans</a></p>
              <p>Trouble signing in? <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a></p>
            </div>
          </form>
          <p class="auth-mobile-foot">© 2023 Havins Technologies · <a href={`mailto:${SUPPORT}`}>Support</a></p>
        </main>
      </div>
      <div class="reset-modal" id="reset-modal" hidden>
        <form class="reset-dialog" id="reset-form" role="dialog" aria-modal="true" aria-labelledby="reset-title" aria-describedby="reset-description reset-status" autocomplete="off" novalidate>
          <button class="reset-close" type="button" aria-label="Close password reset">×</button>
          <span class="reset-kicker">Account recovery</span>
          <h2 id="reset-title">Reset your password</h2>
          <p class="reset-description" id="reset-description">Enter your email address. A reset link will be sent only if that email is registered with Vins Code.</p>
          <label class="reset-label" for="reset-email">Email address</label>
          <input class="reset-input" type="email" id="reset-email" name="vc-reset" placeholder="you@example.com" autocomplete="off" data-1p-ignore data-lpignore="true" data-bwignore data-form-type="other" inputmode="email" required />
          <p class="reset-status" id="reset-status" role="status" aria-live="polite"></p>
          <div class="reset-actions">
            <button class="reset-button reset-cancel" type="button">Cancel</button>
            <button class="reset-button reset-submit" type="submit">Send reset link</button>
          </div>
          <p class="reset-help">No email after a few minutes? Write to <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a></p>
        </form>
      </div>
      <script type="module" src="/login/login-ui.js"></script>
      <script type="module" src="/login/firebase-auth.js"></script>
      <script type="module" src="/shared/session-limit.js"></script>
    </body>
  </html>
);
