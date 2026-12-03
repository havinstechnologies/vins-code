// Service worker globals: importScripts and the Firebase compat SDK it loads.
declare const importScripts: (...urls: string[]) => void;
declare const firebase: any;

// Firebase Cloud Messaging service worker for Vins Code.
// Shows push notifications when the site is closed or in the background.
// It must live at the site root so it can control every page.
importScripts("https://www.gstatic.com/firebasejs/12.19.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyAIJgNt0nogwrrZMXCikLxmxH-w5NA-eA4",
  authDomain: "vins-code.firebaseapp.com",
  projectId: "vins-code",
  storageBucket: "vins-code.firebasestorage.app",
  messagingSenderId: "581062302779",
  appId: "1:581062302779:web:c3ab1f51c0e3d04d95d01e",
});

const messaging = firebase.messaging();
const scopeUrl = new URL("./", self.registration.scope);
const dashboardUrl = new URL("dashboard/", scopeUrl).href;
const iconUrl = new URL("assets/apple-touch-icon.png", scopeUrl).href;

// Messages with a "notification" part (for example, campaigns from the Firebase console)
// are shown by Firebase automatically. Data-only messages are shown here.
messaging.onBackgroundMessage((payload) => {
  if (payload.notification) return;
  const data = payload.data || {};
  return self.registration.showNotification(data.title || "Vins Code", {
    body: data.body || "",
    icon: iconUrl,
    badge: iconUrl,
    data: { link: data.link || dashboardUrl },
  });
});

// Clicking a notification opens its link, or the dashboard.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.link
    || event.notification.data?.FCM_MSG?.notification?.click_action
    || dashboardUrl;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((client) => client.url === target);
    if (existing) return existing.focus();
    return self.clients.openWindow(target);
  })());
});
