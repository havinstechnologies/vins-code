import { createHashHistory, createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { installLocalApi } from "./lib/local-api";

// Code Init: the app is served as static files from /ai-resume/ on the main site,
// so routing uses the URL hash (/ai-resume/#/app/dashboard) and needs no server fallback.
export function getRouter() {
  const isBrowser = typeof window !== "undefined";
  if (isBrowser) installLocalApi();

  const router = createRouter({
    routeTree,
    scrollRestoration: true,
    ...(isBrowser ? { history: createHashHistory() } : {})
  });

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
