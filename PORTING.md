# CodeInit rewrite: progress

Goal (2026-12-02): no HTML anywhere. The site is TypeScript + CSS, generators are Go, there's a Flutter (Dart)
app, and everything is dark-themed. Java isn't used. The live site shows an "under construction" page until the
owner says it can go live (`MAINTENANCE` in `wrangler.json`).

## Layout

| Path | What |
| --- | --- |
| `worker/site.ts` | Cloudflare Worker: renders pages, redirects, maintenance mode, falls back to static files |
| `worker/pages/**/*.tsx` | One TSX component per page (URL → file in `worker/routes.ts`) |
| `worker/layouts/dashboard.tsx` | Shared shell of every signed-in dashboard page |
| `worker/jsx.ts` | Tiny JSX runtime that renders straight to an HTML string |
| `site/` | Everything served as a static file, same paths as the URLs. `.ts` → obfuscated `.js` |
| `build.mjs` | `site/` → `dist/` (esbuild + javascript-obfuscator). Runs on every deploy via `wrangler.json` `build` |
| `apps/ai-resume/` | Magic Resume source (TypeScript); its build is vendored in `site/ai-resume/` |
| `workers/` | Separate Cloudflare Workers (genai, jobfinder, freellm) |

Local: `npm install`, then `npm run dev` (fast build, maintenance off) → http://localhost:8787.

## Status

- [x] Maintenance page live (2026-12-02)
- [x] Served files moved into `site/`; Worker + build pipeline; `dist/` built on deploy
- [x] All 43 HTML pages → TSX (`worker/pages`), DOM-checked against the originals; inline scripts/styles → `.ts`/`.css`
- [x] Obfuscated JS → readable TypeScript (from the last readable commits: `c17acaa^`, `f3810b3^`)
- [x] Re-apply the changes made after obfuscation: `5e3a027` (login device + location), `8f61dea` (Tests/Games removed), `bd5086f` (faster Python start, no Show solution)
- [x] Dark theme only: drop `theme-light.css`, the theme toggle, `account-theme`, `theme-init`, `theme-transition`
- [x] Type-check clean (`npm run typecheck`)
- [x] AI disconnected (2026-12-03): Gemini, Groq, Workers AI and the gemini-web2api proxy removed from every Worker; AI routes answer 503 "AI isn't connected yet." The new backend plugs into `workers/jobfinder/src/ai.js` and `workers/genai/src/ai.js`
- [ ] Python generators (`scripts/`) → Go; regenerate `tasks-data` + `subtopics` as TypeScript
- [ ] `workers/*` JavaScript → TypeScript
- [ ] Tests updated to the new paths
- [ ] Flutter app (`mobile/`), dark theme
- [ ] Go live: `MAINTENANCE` → "off" and `run_worker_first` → false (only when the owner says so)
