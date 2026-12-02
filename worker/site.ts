// CodeInit site Worker.
// While MAINTENANCE is on, every request gets the "under construction" page
// (503 + Retry-After, so search engines treat it as temporary). Only the logo
// and icons pass through to the static assets.

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const MAINTENANCE = true;

const PASS_THROUGH = new Set([
  "/code-init-logo.png",
  "/assets/favicon.png",
  "/assets/apple-touch-icon.png",
]);

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#090705">
<title>CodeInit is under construction</title>
<link rel="icon" type="image/png" sizes="64x64" href="/assets/favicon.png">
<link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png">
<style>
  :root { color-scheme: dark; --bg: #090705; --fg: #f3efe9; --muted: #a69e94; --line: #2a241e; --accent: #f5a524; }
  * { box-sizing: border-box; margin: 0; }
  html, body { height: 100%; }
  body {
    display: grid; place-items: center; padding: 24px 16px;
    background: radial-gradient(60rem 40rem at 50% -10%, #2a1a0a 0%, transparent 60%), var(--bg);
    color: var(--fg); font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  main { width: 100%; max-width: 30rem; text-align: center; }
  img { width: 72px; height: 72px; border-radius: 18px; }
  .pill {
    display: inline-flex; align-items: center; gap: 8px; margin: 28px 0 18px;
    padding: 6px 14px; border: 1px solid var(--line); border-radius: 999px;
    color: var(--accent); font-size: 13px; font-weight: 600; letter-spacing: .02em;
  }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); animation: pulse 1.6s ease-in-out infinite; }
  h1 { font-size: clamp(1.75rem, 6vw, 2.5rem); line-height: 1.15; letter-spacing: -.02em; text-wrap: balance; }
  p { margin-top: 14px; color: var(--muted); text-wrap: pretty; }
  .bar { height: 6px; margin: 32px auto 0; max-width: 14rem; border-radius: 999px; background: repeating-linear-gradient(-45deg, var(--accent) 0 10px, #1a140e 10px 20px); background-size: 28px 28px; animation: slide 1s linear infinite; opacity: .85; }
  footer { margin-top: 40px; color: #6b6259; font-size: 13px; }
  @keyframes pulse { 50% { opacity: .35; } }
  @keyframes slide { to { background-position: 28px 0; } }
  @media (prefers-reduced-motion: reduce) { .dot, .bar { animation: none; } }
</style>
</head>
<body>
<main>
  <img src="/code-init-logo.png" alt="CodeInit">
  <div class="pill"><span class="dot"></span>Under construction</div>
  <h1>CodeInit is under construction</h1>
  <p>The site is down for now while we rebuild it. Please check back soon.</p>
  <div class="bar" aria-hidden="true"></div>
  <footer>&copy; CodeInit</footer>
</main>
</body>
</html>`;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (!MAINTENANCE || PASS_THROUGH.has(pathname)) return env.ASSETS.fetch(request);
    return new Response(request.method === "HEAD" ? null : PAGE, {
      status: 503,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "retry-after": "86400",
      },
    });
  },
};
