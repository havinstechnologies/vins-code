# Vins Code rewrite: progress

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
| `workers/backend/` | Worker `vins-code-backend`: AI (`src/ai`), Gen AI routes (`src/genai`) and Job Finder routes (`src/jobfinder`) in one |
| `workers/freellm/` | Free LLM APIs Worker (not deployed) |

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
- [x] Vins Code's own AI backend (2026-12-03): `workers/ai` (Worker `vins-code-ai`, TypeScript) holds a pool of Groq keys (`GROQ_API_KEYS` secret) with per-key, per-model rate-limit failover. genai and jobfinder call it over a Service Binding (`AI_BACKEND`). Pages only know Vins Code models (`pro`, `fast`, `code`), named in Firestore `content/ai`; no Groq in the frontend
- [x] Live (2026-12-03): `GROQ_API_KEYS` set (10 keys, separate Groq accounts) and `workers/ai`, `workers/genai`, `workers/jobfinder` deployed in that order. Redeploy them by hand (`npx wrangler deploy` in each folder); git push only deploys the site
- [ ] Python generators (`scripts/`) → Go; regenerate `tasks-data` + `subtopics` as TypeScript
- [ ] `workers/*` JavaScript → TypeScript
- [ ] Tests updated to the new paths
- [ ] Flutter app (`mobile/`), dark theme
- [x] Rebrand (2026-12-03): CodeInit → Vins Code, developed by Havins Technologies. Firebase project `vins-code` (Firestore `(default)`), Workers `vins-code` (site) and `vins-code-backend` on the havinstechnologies Cloudflare account, site at https://vins-code.havinstechnologies.workers.dev, repo `havinstechnologies/vins-code`
- [x] One backend (2026-12-03): `vins-code-ai`, `vins-code-genai` and `vins-code-jobfinder` merged into `workers/backend` (Worker `vins-code-backend`, https://vins-code-backend.havinstechnologies.workers.dev). genai and jobfinder call the AI in-process through `env.AI_BACKEND`; one `QUOTA` KV namespace (key prefixes don't overlap). Needs the `GROQ_API_KEYS` secret. Redeploy by hand: `cd workers/backend && npx wrangler deploy`; git push only deploys the site. Tests: `npm test` in that folder
- [x] Live (2026-12-03): `MAINTENANCE` → "off" and `run_worker_first` → false. To close the site again set both back ("on", true)
