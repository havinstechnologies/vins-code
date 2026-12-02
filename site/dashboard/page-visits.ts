// Records the dashboard page the learner opened, for "Recently visited" in Recent activity (activity-plus.js).
// One document per page, overwritten on each visit: users/{uid}/pageVisits/{page} { path, title, at }.
// Loaded on every dashboard page through avatar-nav.js (the Test page loads it directly). The dashboard home isn't recorded.
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseApp, DB_NAME } from "./notes/notes-shared.js";

const raw = location.pathname.replace(/index\.html$/, "");
const path = /\.html$/.test(raw) ? raw : raw.replace(/\/?$/, "/");
const id = path.replace(/^\/|\/$/g, "").replace(/[^A-Za-z0-9-]+/g, "-").slice(0, 100);
const title = (document.title || "").replace(/\s*[—|-]\s*Code ?Init\s*$/i, "").trim().slice(0, 120);

if (path.startsWith("/dashboard/") && path !== "/dashboard/" && id && title) {
  const app = firebaseApp();
  const stop = onAuthStateChanged(getAuth(app), (user) => {
    if (!user) return;
    stop();
    setDoc(doc(getFirestore(app, DB_NAME), "users", user.uid, "pageVisits", id), { path, title, at: serverTimestamp() })
      .catch((error) => console.warn("[visits]", error.code || error));
  });
}
