// Shared bits: the Firebase app used across the dashboard, plus small DOM helpers for the Notes page.
import { initializeApp, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

const firebaseConfig = {
  apiKey: "AIzaSyAIJgNt0nogwrrZMXCikLxmxH-w5NA-eA4",
  authDomain: "vins-code.firebaseapp.com",
  projectId: "vins-code",
  storageBucket: "vins-code.firebasestorage.app",
  messagingSenderId: "581062302779",
  appId: "1:581062302779:web:c3ab1f51c0e3d04d95d01e",
  measurementId: "G-0DBVT391NB",
};
export function firebaseApp() {
  try { return getApp(); } catch { return initializeApp(firebaseConfig); }
}
export const DB_NAME = "(default)";

export const h = (tag, cls?, text?) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

export const safeHttpUrl = (value) => {
  try {
    const url = new URL(String(value).trim());
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch { return null; }
};

export const timeAgo = (date) => {
  if (!date) return "";
  const s = Math.max(0, (Date.now() - date.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};
