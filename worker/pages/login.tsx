import { h } from "../jsx";

export default () => (
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <meta name="theme-color" content="#000000" />
      <meta name="description" content="Sign in to Code Init — notes, tasks, tests, games and the leaderboard." />
      <link rel="icon" type="image/png" sizes="64x64" href="/assets/favicon.png" />
      <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />
      <title>Sign in | Code Init</title>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
      <link rel="stylesheet" href={"https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap"} />
      <link rel="stylesheet" href="/login/login.css" />
      <link rel="stylesheet" href="/assets/ui.css" />
      <script src="/assets/glass.js" defer></script>
    </head>
    <body>
      <div class="bg" aria-hidden="true">
        <div class="bg-grid"></div>
        <div class="orb orb-1"></div>
        <div class="orb orb-2"></div>
        <div class="orb orb-3"></div>
        <div id="spot"></div>
      </div>
      <div class="wrapper">
        <aside class="brand">
          <a class="brand-top" href="/">
            <img src="/assets/code-init-logo.png" alt="" width="44" height="44" />
            {" "}
            <span>
              <strong>Code Init</strong>
              <small>AI Engineering Academy</small>
            </span>
          </a>
          {" "}
          <span class="eyebrow"><i class="live"></i>Learner workspace</span>
          <h1>Welcome back.<br /><em>Keep building.</em></h1>
          <p class="brand-lead">Pick up right where you left off: your notes, tasks, tests and streak are saved to your account and waiting for you.</p>
          <ul class="features">
            <li>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"></path>
                <path d="M8 7h8M8 11h6"></path>
              </svg>
              {" "}
              <span><b>AI-summarised notes</b>Every lesson explained in 7 languages</span>
            </li>
            <li>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="m9 11 3 3L22 4"></path>
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
              </svg>
              {" "}
              <span><b>Tasks &amp; tests</b>Practice with instant feedback</span>
            </li>
            <li>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="6" width="20" height="12" rx="4"></rect>
                <path d="M6 12h4M8 10v4M15 11h.01M18 13h.01"></path>
              </svg>
              {" "}
              <span><b>Coding games</b>Learn Python while you play</span>
            </li>
            <li>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"></path>
                <path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"></path>
              </svg>
              {" "}
              <span><b>Live leaderboard</b>Earn points, climb the ranks</span>
            </li>
          </ul>
          <div class="code" aria-hidden="true">
            <div class="code-bar">
              <i></i>
              <i></i>
              <i></i>
              <span>welcome.py</span>
            </div>
            <pre id="typer"></pre>
          </div>
        </aside>
        <form class="login_box" action="#" method="post" novalidate>
          <div class="login-header">
            <div class="badge" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2"></rect>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
              </svg>
            </div>
            <h2 id="greeting">Sign in to your account</h2>
            <p>Use the email and password from your Code Init enrolment.</p>
          </div>
          <div class="field" id="email-field">
            <div class="field-top">
              <label for="user" class="label">Email address</label>
            </div>
            <div class="input_box">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="2" y="4" width="20" height="16" rx="2"></rect>
                <path d="m22 7-10 6L2 7"></path>
              </svg>
              {" "}
              <input type="email" id="user" name="email" class="input-field" placeholder="you@example.com" autocomplete="username email" inputmode="email" autocapitalize="none" spellcheck="false" aria-describedby="email-hint" required autofocus />
              {" "}
              <svg class="check-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M20 6 9 17l-5-5"></path>
              </svg>
            </div>
            <p class="hint" id="email-hint" aria-live="polite"></p>
          </div>
          <div class="field" id="pass-field">
            <div class="field-top">
              <label for="pass" class="label">Password</label>
              {" "}
              <span class="forgot">
                <a href="#" id="forgot-password">Forgot password?</a>
              </span>
            </div>
            <div class="input_box">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2"></rect>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
              </svg>
              {" "}
              <input type="password" id="pass" name="password" class="input-field" placeholder="Enter your password" autocomplete="current-password" aria-describedby="pass-hint" required />
              {" "}
              <button type="button" class="toggle-pass" id="toggle-pass" aria-label="Show password" aria-pressed="false" aria-controls="pass">
                <svg class="eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
                {" "}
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
              {" "}
              <label for="remember">Keep me signed in on this device</label>
            </div>
            <small class="remember-note" id="remember-note" aria-live="polite"></small>
          </div>
          <div class="submit-wrap">
            <input type="submit" class="input-submit" value="Sign in" />
            {" "}
            <span class="spinner" aria-hidden="true"><i></i>Signing in…</span>
          </div>
          <p id="auth-status" class="auth-status" role="status" aria-live="polite"></p>
          <div class="divider">Secure sign-in</div>
          <div class="trust">
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>Encrypted connection</span>
            {" "}
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6l4 2"></path></svg>Auto sign-out after 12 h</span>
          </div>
          <p class="login-foot">New to Code Init? <a href="/#contact">Talk to us about enrolling</a></p>
        </form>
      </div>
      <div class="reset-modal" id="reset-modal" hidden>
        <form class="reset-dialog" id="reset-form" role="dialog" aria-modal="true" aria-labelledby="reset-title" aria-describedby="reset-description reset-status" novalidate>
          <button class="reset-close" type="button" aria-label="Close password reset">×</button>
          {" "}
          <span class="reset-kicker">Account recovery</span>
          <h2 id="reset-title">Reset your password</h2>
          <p class="reset-description" id="reset-description">Enter your email address. A reset link will be sent only if that email is registered with Code Init.</p>
          <label class="reset-label" for="reset-email">Email address</label>
          {" "}
          <input class="reset-input" type="email" id="reset-email" name="reset-email" placeholder="you@example.com" autocomplete="email" inputmode="email" required />
          <p class="reset-status" id="reset-status" role="status" aria-live="polite"></p>
          <div class="reset-actions">
            <button class="reset-button reset-cancel" type="button">Cancel</button>
            {" "}
            <button class="reset-button reset-submit" type="submit">Send reset link</button>
          </div>
        </form>
      </div>
      <script type="module" src="/login/login-ui.js"></script>
      <script type="module" src="/login/firebase-auth.js"></script>
      <script type="module" src="/shared/session-limit.js"></script>
    </body>
  </html>
);
