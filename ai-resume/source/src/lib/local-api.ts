// Code Init: Magic Resume normally runs /api/* routes on a server. Here the app is
// served as static files, so those same handlers run in the browser instead.
// The user's own AI key goes straight from their browser to the AI provider.
import { handleTextRequest } from "./server/ai-text";
import { handleModelsRequest } from "./server/ai-models";
import { handleResumeImport } from "./server/resume-import";

type Handler = (request: Request, fetcher: typeof fetch) => Promise<Response>;

const ROUTES: Record<string, Handler> = {
  "/api/polish": (req, f) => handleTextRequest(req, "polish", f),
  "/api/grammar": (req, f) => handleTextRequest(req, "grammar", f),
  "/api/ai-test": (req, f) => handleTextRequest(req, "test", f),
  "/api/models": (req, f) => handleModelsRequest(req, f),
  "/api/resume-import": (req, f) => handleResumeImport(req, f),
  // No server to proxy through: fetch the image directly (works when the host allows CORS).
  "/api/proxy/image": async (req, f) => {
    const target = new URL(req.url).searchParams.get("url") || "";
    if (!/^https?:\/\//i.test(target)) {
      return Response.json({ error: "Only HTTP and HTTPS image URLs are supported" }, { status: 400 });
    }
    return f(target);
  }
};

let installed = false;

export function installLocalApi() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const nativeFetch = window.fetch.bind(window);

  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(raw, window.location.href);
    if (url.origin === window.location.origin) {
      // Match "/api/..." with or without the /ai-resume/ prefix.
      const path = url.pathname.replace(/^\/ai-resume(?=\/)/, "");
      const handler = ROUTES[path];
      if (handler) {
        const request = input instanceof Request ? new Request(input, init) : new Request(url, init);
        return handler(request, nativeFetch);
      }
    }
    return nativeFetch(input, init);
  };
}
