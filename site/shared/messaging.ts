// Firebase Cloud Messaging (push notifications) for Vins Code.
// Each browser that turns notifications on gets a token, saved under the signed-in
// user's own folder: users/{uid}/devices/{deviceId}. The security rules keep it private.
import {
  deleteToken,
  getMessaging,
  getToken,
  isSupported,
  onMessage,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging.js";
import {
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { FIRESTORE_DATABASE } from "./user-data.js";

// Optional: the public "Web Push certificate" key from
// Firebase console → Project settings → Cloud Messaging → Web configuration.
// When empty, Firebase's default key is used.
export const VAPID_KEY = "";

const SERVICE_WORKER_URL = new URL("../firebase-messaging-sw.js", import.meta.url);
const SITE_SCOPE = new URL("../", import.meta.url);

const sha256Hex = async (text) => {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

export const createMessaging = async (app, user) => {
  const supported = "Notification" in window
    && "serviceWorker" in navigator
    && window.isSecureContext
    && await isSupported().catch(() => false);

  const db = getFirestore(app, FIRESTORE_DATABASE);
  const devicesPath = ["users", user.uid, "devices"];
  let messaging = null;
  let registration = null;
  let foregroundListener = null;

  const ensureMessaging = async () => {
    if (!registration) {
      registration = await navigator.serviceWorker.register(SERVICE_WORKER_URL.href, { scope: SITE_SCOPE.href });
    }
    if (!messaging) messaging = getMessaging(app);
    return messaging;
  };

  // Gets this browser's token and saves it to the account if it is new.
  const syncToken = async () => {
    const instance = await ensureMessaging();
    const options: { serviceWorkerRegistration: any; vapidKey?: string } = { serviceWorkerRegistration: registration };
    if (VAPID_KEY) options.vapidKey = VAPID_KEY;
    const token = await getToken(instance, options);
    if (!token) throw new Error("No notification token was issued.");
    const deviceRef = doc(db, ...devicesPath, await sha256Hex(token));
    const existing = await getDoc(deviceRef);
    const userAgent = (navigator.userAgent || "unknown").slice(0, 300);
    if (existing.exists()) {
      await updateDoc(deviceRef, { userAgent, updatedAt: serverTimestamp() });
    } else {
      await setDoc(deviceRef, { token, userAgent, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    return token;
  };

  const startForeground = (onForegroundMessage) => {
    if (foregroundListener || !messaging) return;
    foregroundListener = onMessage(messaging, (payload) => {
      const notification = payload.notification || {};
      const data = payload.data || {};
      onForegroundMessage({
        title: notification.title || data.title || "Vins Code",
        body: notification.body || data.body || "",
        link: payload.fcmOptions?.link || data.link || "",
      });
    });
  };

  return {
    supported,

    // "on", "off", "blocked" (the user denied permission), or "unsupported".
    // enabledForAccount is the on/off choice saved in the account profile.
    status(enabledForAccount) {
      if (!supported) return "unsupported";
      if (Notification.permission === "denied") return "blocked";
      return Notification.permission === "granted" && enabledForAccount ? "on" : "off";
    },

    // Call on every page load: if notifications are already allowed, refresh the token
    // and listen for messages that arrive while the page is open.
    async resume(enabledForAccount, onForegroundMessage) {
      if (this.status(enabledForAccount) !== "on") return false;
      await syncToken();
      startForeground(onForegroundMessage);
      return true;
    },

    // Must be called from a click, because it asks the browser for permission.
    async enable(onForegroundMessage) {
      if (!supported) return "unsupported";
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return permission === "denied" ? "blocked" : "off";
      await syncToken();
      startForeground(onForegroundMessage);
      return "on";
    },

    // Stops notifications on this browser and removes its token from the account.
    async disable() {
      if (!supported) return "unsupported";
      const instance = await ensureMessaging();
      const options: { serviceWorkerRegistration: any; vapidKey?: string } = { serviceWorkerRegistration: registration };
      if (VAPID_KEY) options.vapidKey = VAPID_KEY;
      const token = await getToken(instance, options).catch(() => null);
      if (token) await deleteDoc(doc(db, ...devicesPath, await sha256Hex(token))).catch(() => {});
      await deleteToken(instance).catch(() => {});
      foregroundListener?.();
      foregroundListener = null;
      return "off";
    },
  };
};
