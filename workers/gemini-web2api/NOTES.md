# gemini-web2api-codeinti

Vendored from https://github.com/sophomoresty/gemini-web2api (MIT), file `cloudflare/worker.js`.
Deployed as the Cloudflare Worker `gemini-web2api-codeinti`. It exposes an OpenAI-compatible
`/v1/chat/completions` backed by Google's Gemini **web** interface (anonymous — no Google cookie set).

Used by the `jobfinder-codeinti` Worker (service binding `WEB2API`) for the Job Applier AI features
(match / cover / find). The official Gemini API key remains the fallback if the binding is removed.

Secrets/vars on this Worker:
- `API_KEYS` (secret): JSON array with one random key; the same key is set as `WEB2API_KEY` on jobfinder.
  Key copy saved locally at ~/.codeinit-secrets/web2api-key.txt (NOT in git).

Caveats: proxies Google's consumer web endpoint against Google's ToS; rotates browser fingerprints;
can be rate-limited/blocked or break when Google changes the site; `gemini-3.1-pro` falls back to Flash.
Redeploy: cd workers/gemini-web2api && CLOUDFLARE_ACCOUNT_ID=... npx wrangler deploy
