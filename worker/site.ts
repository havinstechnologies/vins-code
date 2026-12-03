// Vins Code site Worker.
// Static files (compiled JS, CSS, images) are served straight from dist/ by Cloudflare;
// every page is a TSX component under worker/pages, rendered here (the site has no .html files).
// While MAINTENANCE is "on" (wrangler.json vars), every request gets the "under construction"
// page instead (503 + Retry-After, so search engines treat it as temporary).
// Owner preview: opening any page once with ?preview=<PREVIEW_KEY> (a Worker secret) sets a cookie that
// lets that browser see the real site for PREVIEW_DAYS; everyone else still gets the maintenance page.
// Changing or deleting the secret signs every preview browser out.

import { renderDocument } from "./jsx";
import { notFound, pageHeaders, pages, redirects } from "./routes";
import { maintenancePage } from "./maintenance";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  MAINTENANCE?: string;
  PREVIEW_KEY?: string;
}

// Files the maintenance page itself needs.
const MAINTENANCE_FILES = new Set(["/vins-code-logo.png", "/assets/favicon.png", "/assets/apple-touch-icon.png"]);

const PREVIEW_COOKIE = "ci_preview";
const PREVIEW_DAYS = 30;

const rendered = new Map<string, string>();

async function sha256(text: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Constant-time compare, so response timing can't reveal the preview pass.
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const cookie = (request: Request, name: string) =>
  request.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(name + "="))?.slice(name.length + 1) ?? "";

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
      // The cookie holds a hash of the key, never the key itself.
      const pass = env.PREVIEW_KEY ? await sha256(`vinscode-preview:${env.PREVIEW_KEY}`) : "";
      const given = url.searchParams.get("preview");
      if (pass && given !== null && same(await sha256(`vinscode-preview:${given}`), pass)) {
        url.searchParams.delete("preview");
        return new Response(null, {
          status: 302,
          headers: {
            location: url.pathname + url.search,
            "set-cookie": `${PREVIEW_COOKIE}=${pass}; Max-Age=${PREVIEW_DAYS * 86400}; Path=/; Secure; HttpOnly; SameSite=Lax`,
            "cache-control": "no-store",
          },
        });
      }
      if (!pass || !same(cookie(request, PREVIEW_COOKIE), pass)) {
        return html(maintenancePage, 503, { "cache-control": "no-store", "retry-after": "86400" }, head);
      }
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
