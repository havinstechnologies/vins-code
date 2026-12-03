import { h, renderDocument } from "./jsx";

// Shown for every request while the site is in maintenance mode (see site.ts).
const css = `
  :root { color-scheme: dark; --fg: #f5f5f7; --muted: rgba(235, 235, 245, 0.6); --accent: #ff83b9; }
  * { box-sizing: border-box; margin: 0; }
  html, body { height: 100%; }
  body {
    display: grid; place-items: center; padding: 24px 16px;
    background:
      radial-gradient(40rem 30rem at 18% 8%, rgba(100, 211, 255, 0.28), transparent 65%),
      radial-gradient(36rem 30rem at 90% 92%, rgba(94, 92, 230, 0.2), transparent 65%),
      #000000;
    color: var(--fg);
    font: 17px/1.5 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "Segoe UI", system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  /* Liquid Glass card: translucent fill, light on the top edge */
  main {
    width: 100%; max-width: 30rem; padding: 40px 32px 32px; text-align: center;
    border-radius: 32px; background: rgba(255, 255, 255, 0.05);
    -webkit-backdrop-filter: blur(30px) saturate(180%); backdrop-filter: blur(30px) saturate(180%);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), inset 0 0 0 1px rgba(255, 255, 255, 0.07), 0 40px 90px -30px rgba(0, 0, 0, 0.9);
    animation: materialize 800ms cubic-bezier(.25, 1, .5, 1) backwards;
  }
  img { display: block; width: 72px; height: 72px; margin: 0 auto; object-fit: contain; }
  .pill {
    display: inline-flex; align-items: center; gap: 8px; margin: 24px 0 16px;
    padding: 6px 14px; border-radius: 999px; background: rgba(255, 255, 255, 0.07);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
    color: var(--accent); font-size: 13px; font-weight: 600;
  }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); }
  h1 { font-size: clamp(1.75rem, 6vw, 2.4rem); line-height: 1.1; letter-spacing: -.025em; text-wrap: balance; }
  p { margin-top: 12px; color: var(--muted); text-wrap: pretty; }
  /* Apple activity indicator: 12 spokes, turned in 12 steps */
  .activity {
    width: 26px; height: 26px; margin: 28px auto 0; background: rgba(235, 235, 245, 0.7);
    -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='1.00' transform='rotate(0 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.93' transform='rotate(-30 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.86' transform='rotate(-60 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.79' transform='rotate(-90 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.72' transform='rotate(-120 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.65' transform='rotate(-150 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.58' transform='rotate(-180 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.51' transform='rotate(-210 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.44' transform='rotate(-240 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.37' transform='rotate(-270 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.30' transform='rotate(-300 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.23' transform='rotate(-330 60 60)'/%3E%3C/svg%3E") center / contain no-repeat; mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='1.00' transform='rotate(0 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.93' transform='rotate(-30 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.86' transform='rotate(-60 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.79' transform='rotate(-90 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.72' transform='rotate(-120 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.65' transform='rotate(-150 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.58' transform='rotate(-180 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.51' transform='rotate(-210 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.44' transform='rotate(-240 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.37' transform='rotate(-270 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.30' transform='rotate(-300 60 60)'/%3E%3Crect x='53' y='4' width='14' height='34' rx='7' opacity='0.23' transform='rotate(-330 60 60)'/%3E%3C/svg%3E") center / contain no-repeat;
    animation: spin 1s steps(12, end) infinite;
  }
  footer { margin-top: 28px; color: rgba(235, 235, 245, 0.3); font-size: 13px; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes materialize { from { opacity: 0; filter: blur(12px); transform: scale(.97); } }
  @media (prefers-reduced-motion: reduce) { main { animation: none; } }
  @media (prefers-reduced-transparency: reduce) { main { background: #1c1c1e; -webkit-backdrop-filter: none; backdrop-filter: none; } }
`;

export const maintenancePage = renderDocument(
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="theme-color" content="#000000" />
      <title>Vins Code is under construction</title>
      <link rel="icon" type="image/png" sizes="64x64" href="/assets/favicon.png" />
      <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />
      <style>{css}</style>
    </head>
    <body>
      <main>
        <img src="/vins-code-logo.png" alt="Vins Code" />
        <div class="pill">
          <span class="dot"></span>Under construction
        </div>
        <h1>Vins Code is under construction</h1>
        <p>The site is down for now while we rebuild it. Please check back soon.</p>
        <div class="activity" aria-hidden="true"></div>
        <footer>© Vins Code · Developed by Havins Technologies</footer>
      </main>
    </body>
  </html>,
);
