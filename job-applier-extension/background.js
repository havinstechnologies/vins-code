// Code Init Job Applier — background service worker.
// - Opens the side panel when the toolbar icon is clicked.
// - Receives the account link from codeinit.site (Tools → Job Applier) and stores it.
const SITE_ORIGINS = ["https://codeinit.site", "https://codeinit.cloudgcp08.workers.dev"];

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});
chrome.runtime.onStartup.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});

// Messages from the Code Init website (only the origins in manifest "externally_connectable").
chrome.runtime.onMessageExternal.addListener((msg, sender, sendResponse) => {
  const origin = sender.origin || (sender.url ? new URL(sender.url).origin : "");
  if (!SITE_ORIGINS.includes(origin)) { sendResponse({ ok: false, error: "Not allowed." }); return; }

  if (msg?.type === "ping") {
    chrome.storage.local.get(["token", "email", "profileName"]).then((s) =>
      sendResponse({ ok: true, version: chrome.runtime.getManifest().version, linked: Boolean(s.token), email: s.email || null, profileName: s.profileName || null }));
    return true;
  }
  if (msg?.type === "link") {
    if (typeof msg.token !== "string" || !/^cija_[0-9a-f]{64}$/.test(msg.token)) { sendResponse({ ok: false, error: "Bad token." }); return; }
    const data = { token: msg.token, email: typeof msg.email === "string" ? msg.email.slice(0, 200) : null, linkedAt: Date.now() };
    if (typeof msg.profile === "string") { data.profile = msg.profile.slice(0, 20000); data.profileName = String(msg.profileName || "Resume").slice(0, 120); }
    chrome.storage.local.set(data).then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg?.type === "unlink") {
    chrome.storage.local.remove(["token", "email", "linkedAt"]).then(() => sendResponse({ ok: true }));
    return true;
  }
  sendResponse({ ok: false, error: "Unknown message." });
});
