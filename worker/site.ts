// CodeInit site Worker.
// Static files (compiled JS, CSS, images) are served straight from dist/ by Cloudflare;
// every page is a TSX component under worker/pages, rendered here (the site has no .html files).
// While MAINTENANCE is "on" (wrangler.json vars), every request gets the "under construction"
// page instead (503 + Retry-After, so search engines treat it as temporary).

import { renderDocument } from "./jsx";
import { notFound, pageHeaders, pages, redirects } from "./routes";
import { maintenancePage } from "./maintenance";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  MAINTENANCE?: string;
}

// Files the maintenance page itself needs.
const MAINTENANCE_FILES = new Set(["/code-init-logo.png", "/assets/favicon.png", "/assets/apple-touch-icon.png"]);

const rendered = new Map<string, string>();

function html(body: string, status: number, extra: Record<string, string> = {}, head = false): Response {
  return new Response(head ? null : body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, must-revalidate", ...extra },
  });
}

function render(path: string, page: () => Parameters<typeof renderDocument>[0]): string {
  let doc = rendered.get(path);
  if (doc === undefined) rendered.set(path, (doc = renderDocument(page())));
  return doc;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const head = request.method === "HEAD";
    let path = url.pathname;

    if (env.MAINTENANCE === "on") {
      if (MAINTENANCE_FILES.has(path)) return env.ASSETS.fetch(request);
      return html(maintenancePage, 503, { "cache-control": "no-store", "retry-after": "86400" }, head);
    }

    // Coarse location of the visitor (saved with each login record): what Cloudflare sees for the request.
    if (path === "/api/whereami") {
      const cf = (request as Request & { cf?: Record<string, unknown> }).cf ?? {};
      const where = { country: cf.country ?? null, region: cf.region ?? null, city: cf.city ?? null, timeZone: cf.timezone ?? null };
      return Response.json(where, { headers: { "cache-control": "no-store" } });
    }

    if (path.endsWith("/index.html")) path = path.slice(0, -"index.html".length);
    const slashed = path.endsWith("/") ? path : path + "/";

    const moved = redirects[slashed] ?? Object.entries(redirects).find(([from]) => path.startsWith(from))?.[1];
    if (moved) return Response.redirect(new URL(moved + url.search, url).href, 301);

    const page = pages[path];
    if (page) return html(render(path, page), 200, pageHeaders[path], head);
    if (pages[slashed]) return Response.redirect(new URL(slashed + url.search, url).href, 301);

    // Anything else is a static file (when the Worker runs first) or a missing page.
    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 404) return asset;
    return html(render("404", notFound), 404, {}, head);
  },
};
