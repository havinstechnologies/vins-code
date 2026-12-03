import { h } from "../jsx";

export default () => (
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="robots" content="noindex" />
      <meta name="theme-color" content="#000000" />
      <link rel="icon" type="image/png" sizes="64x64" href="/assets/favicon.png" id="favicon" />
      <title>Page not found — Vins Code</title>
      {/* Everything is in this one file, so the page still works if other files are missing. */}
      <link rel="stylesheet" href="/not-found.css" />
      <link rel="stylesheet" href="/assets/ui.css" />
      <script src="/assets/glass.js" defer></script>
    </head>
    <body>
      <main>
        <img id="logo" src="/assets/vins-code-logo.png" alt="Vins Code" onerror="this.remove()" />
        {" "}
        <span class="code">Error 404 · Page not found</span>
        <h1>You have been <span>lost.</span></h1>
        <p>This page does not exist, or the link was mistyped. Head back to the main page and carry on from there.</p>
        <div class="actions">
          <a class="primary" id="home-link" href="/">Go to the main page <span aria-hidden="true">→</span></a>
          {" "}
          <a class="secondary" id="dashboard-link" href="/dashboard/">Open your dashboard</a>
        </div>
        <p class="path" id="requested-path"></p>
      </main>
      <script src="/not-found.js"></script>
    </body>
  </html>
);
