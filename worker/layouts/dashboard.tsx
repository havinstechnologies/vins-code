import { h, type Child } from "../jsx";

// Shared shell for every signed-in dashboard page: head, auth gate, header slot
// (filled by dashboard.js), status banner, main content, footer and page scripts.
type Props = {
  title: string;
  description?: string;
  /** Highlights the matching item in the top nav (body data-page). */
  page: string;
  bodyClass?: string;
  /** Text shown while the session is checked. */
  gate?: string;
  /** Text of the "skip to content" link. */
  skip?: string;
  footer?: boolean;
  head?: Child;
  /** Inside the app shell, right after <main> (dialogs, pop-ups). */
  afterMain?: Child;
  /** After the app shell, before the scripts. */
  afterShell?: Child;
  scripts: Child;
  children?: Child;
};

export function DashboardPage(p: Props) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {p.description && <meta name="description" content={p.description} />}
        <meta name="theme-color" content="#000000" />
        <link rel="icon" type="image/png" sizes="64x64" href="/assets/favicon.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />
        <title>{p.title}</title>
        <link rel="stylesheet" href="/dashboard/base.css" />
        <link rel="stylesheet" href="/dashboard/dashboard.css" />
        <link rel="stylesheet" href="/assets/ui.css" />
        {p.head}
      </head>
      <body class={p.bodyClass} data-auth="checking" data-page={p.page}>
        <div class="auth-gate" role="status" aria-live="polite">
          <div class="gate-content">
            <img class="gate-logo" src="/assets/vins-code-logo.png" alt="Vins Code" />
            <span class="gate-spinner" aria-hidden="true"></span>
            <strong>Securing your workspace</strong>
            <p id="auth-gate-message">{p.gate ?? "Checking your Vins Code session before opening the dashboard."}</p>
            <a class="gate-login" href="/login/">Return to login</a>
          </div>
        </div>
        <a class="skip-link" href="#main-content">{p.skip ?? "Skip to page content"}</a>
        <div class="app-shell">
          <header id="app-header"></header>
          <p class="site-banner" id="site-banner" role="status" hidden></p>
          <main id="main-content" tabindex="-1">
            {p.children}
          </main>
          {p.afterMain}
          {p.footer !== false && (
            <footer>
              <div class="container footer-inner">
                <span>Vins Code — Learn. Build. Deploy. Innovate.</span>
                <span>Developed by <a href="https://havins.in" target="_blank" rel="noopener">Havins Technologies</a></span>
                <span>Support: <a href="mailto:info@havins.in">info@havins.in</a></span>
                <a href="/">Return to main site</a>
              </div>
            </footer>
          )}
        </div>
        {p.afterShell}
        {p.scripts}
      </body>
    </html>
  );
}
