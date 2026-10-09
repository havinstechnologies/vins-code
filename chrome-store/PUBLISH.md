# Publishing the Job Applier to the Chrome Web Store

This gives users a one-click **"Add to Chrome"** instead of download + Load unpacked.
I can't upload it for you (it needs your own Google account and a one-time fee), but everything is ready.

## What to upload
`chrome-store/code-init-job-applier-chrome-store.zip` (built from `job-applier-extension/`).

It keeps the `"key"` field in `manifest.json`, so the published extension ID stays
`lfbhifanemiohahpkeebdffjbiimgflo` — the same ID the `jobfinder-codeinti` Worker trusts. Do not remove it.

## Steps (about 10 minutes + Google review)
1. Go to the Chrome Web Store Developer Dashboard: https://chrome.google.com/webstore/devconsole
2. Sign in with the Google account you want to own the listing.
3. Pay the one-time US$5 developer registration fee (first time only).
4. Click **Add new item** and upload the zip above.
5. Fill in the listing:
   - Name: Code Init Job Applier
   - Summary: AI helper for LinkedIn & Naukri — reads the page, fills applications, you approve every Submit.
   - Category: Productivity
   - Screenshots: 1280×800 (take a few of the side panel on a job page).
   - Privacy: single purpose = "assist job applications on LinkedIn and Naukri".
   - Permissions justification: `tabs`/`activeTab`/content scripts = read the current job page to act on it;
     `storage` = save the account link and profile; host permissions limited to linkedin.com, naukri.com and the Code Init API.
   - Data use: it sends the current page's text and the user's chosen resume to Code Init's own API for AI steps; no selling of data.
6. Submit for review. Google usually approves in a few hours to a few days.

## After it's published
1. Copy the listing URL, e.g. `https://chromewebstore.google.com/detail/<your-id>`.
2. In `dashboard/job-applier/job-applier.js`, set `STORE_URL` to that URL (it's empty now).
   The "Add to Chrome" button then opens the store listing (true one-click install) instead of downloading the zip.
3. Commit and push. Cloudflare redeploys the site.

## Updating later
Bump `"version"` in `job-applier-extension/manifest.json`, rebuild the zip
(`chrome-store/…`), and upload the new zip in the dashboard. Users auto-update.
