// Backend API (Cloudflare Worker). Local development uses `wrangler dev` on port 8799.
export const API_BASE = ['localhost', '127.0.0.1'].includes(location.hostname)
  ? 'http://localhost:8799'
  : 'https://test-app.cloudgcp08.workers.dev';
