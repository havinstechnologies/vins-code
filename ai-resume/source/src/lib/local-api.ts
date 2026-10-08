// Code Init: Magic Resume normally runs /api/* routes on a server. Here the app is
// served as static files, so those same handlers run in the browser instead.
// The user's own AI key goes straight from their browser to the AI provider.
import { handleTextRequest } from "./server/ai-text";
import { handleModelsRequest } from "./server/ai-models";
import { handleResumeImport } from "./server/resume-import";
import { CODEINIT_AI_BASE_URL } from "@/config/ai-models";

// Code Init AI: the host page (dashboard/resume/, signed in with Firebase) lends the
// user's current login token. The Worker checks it; the Gemini API key stays on the Worker.
type HostWindow = Window & { codeinitGetIdToken?: (forceRefresh?: boolean) => Promise<string> };

async function getLoginToken(forceRefresh = false): Promise<string> {
  let host: HostWindow | null = null;
  try {
    host = (window.parent !== window ? window.parent : window) as HostWindow;
    void host.location.href; // throws if the host page is on another site
  } catch {
    host = null;
  }
  // The host page sets this once the user's login is ready; wait briefly for it.
  for (let i = 0; i < 50 && host && typeof host.codeinitGetIdToken !== "function"; i++) {
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!host || typeof host.codeinitGetIdToken !== "function") {
    throw new Error("Open the resume builder from Tools → AI Resume Builder on your Code Init dashboard.");
  }
  return host.codeinitGetIdToken(forceRefresh);
}

function withCodeInitAuth(nativeFetch: typeof fetch): typeof fetch {
  return async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith(CODEINIT_AI_BASE_URL + "/")) return nativeFetch(input, init);
    const send = async (fresh: boolean) => {
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      headers.delete("x-goog-api-key");   // placeholder from the editor, never sent
      headers.set("Authorization", `Bearer ${await getLoginToken(fresh)}`);
      return nativeFetch(input, { ...init, headers });
    };
    const res = await send(false);
    // Login token expired or was revoked: get a fresh one and try once more.
    // (Only safe to repeat when the body can be re-sent: strings or no body.)
    if (res.status === 401 && (init?.body === undefined || typeof init.body === "string")) return send(true);
    return res;
  };
}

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
  const aiFetch = withCodeInitAuth(nativeFetch);

  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(raw, window.location.href);
    if (url.origin === window.location.origin) {
      // Match "/api/..." with or without the /ai-resume/ prefix.
      const path = url.pathname.replace(/^\/ai-resume(?=\/)/, "");
      const handler = ROUTES[path];
      if (handler) {
        const request = input instanceof Request ? new Request(input, init) : new Request(url, init);
        return handler(request, aiFetch);
      }
    }
    return aiFetch(input, init);
  };
}
