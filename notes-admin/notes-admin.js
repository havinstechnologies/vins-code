// Notes admin panel: create, edit, publish/unpublish, pin and delete notes, and upload any files.
// Everything saved here appears live on every learner's Notes page (dashboard/notes/).
// Security is enforced by firestore.rules / storage.rules (isNotesAdmin); this page only hides the UI.
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, updatePassword, reauthenticateWithCredential, EmailAuthProvider,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { getStorage, ref, uploadBytesResumable, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-storage.js";
import {
  adminFirebaseApp, DB_NAME, isAdminUser, toAdminEmail, LIMITS, h, fileKind, KIND_ICON, formatBytes, timeAgo, safeHttpUrl, noteFromDoc, sortNotes,
} from "../dashboard/notes/notes-shared.js";

const $ = (id) => document.getElementById(id);
const els = {
  panel: $("na-panel"), list: $("na-list"), form: $("na-form"), formTitle: $("na-form-title"),
  title: $("na-title"), category: $("na-category"), categories: $("na-categories"), body: $("na-body"),
  links: $("na-links"), addLink: $("na-add-link"), drop: $("na-drop"), fileInput: $("na-file-input"), files: $("na-files"),
  pinned: $("na-pinned"), published: $("na-published"), save: $("na-save"), reset: $("na-new"), status: $("na-status"),
  del: $("na-delete"), delDialog: $("na-del-dialog"), delTitle: $("na-del-title-note"), delInfo: $("na-del-info"),
  delConfirm: $("na-del-confirm"), delCancel: $("na-del-cancel"), delStatus: $("na-del-status"),
  login: $("na-login"), loginForm: $("na-login-form"), email: $("na-email"), password: $("na-password"),
  passToggle: $("na-pass-toggle"), loginBtn: $("na-login-btn"), loginStatus: $("na-login-status"),
  passDialog: $("na-pass-dialog"), passForm: $("na-pass-form"), passCurrent: $("na-pass-current"), passNew: $("na-pass-new"),
  passRepeat: $("na-pass-repeat"), passSave: $("na-pass-save"), passCancel: $("na-pass-cancel"), passStatus: $("na-pass-status"), changePass: $("na-change-pass"),
  app: $("na-app"), account: $("na-account"), accountEmail: $("na-account-email"), signout: $("na-signout"),
};

const app = adminFirebaseApp();
const auth = getAuth(app);
const db = getFirestore(app, DB_NAME);
const storage = getStorage(app);
let notes = [];
let editing = null;        // note id being edited, or null for a new note
let keptFiles = [];        // already-uploaded files kept on the note
let removedFiles = [];     // uploaded files to delete from Storage on save
let pending = [];          // { file, progress } new files to upload on save
let busy = false;

const setStatus = (text, kind = "") => { els.status.textContent = text; els.status.dataset.kind = kind; };
const safeName = (name) => name.normalize("NFKD").replace(/[^\w.\-]+/g, "_").replace(/_+/g, "_").slice(-90) || "file";

// ---------- links ----------
function linkRow(link = { label: "", url: "" }) {
  const row = h("div", "na-link-row");
  const label = h("input"); label.type = "text"; label.placeholder = "Label (optional)"; label.maxLength = 80; label.value = link.label || "";
  const url = h("input"); url.type = "url"; url.placeholder = "https://…"; url.maxLength = 1000; url.value = link.url || "";
  label.setAttribute("aria-label", "Link label"); url.setAttribute("aria-label", "Link URL");
  const rm = h("button", "na-icon-btn", "×"); rm.type = "button"; rm.setAttribute("aria-label", "Remove link");
  rm.addEventListener("click", () => row.remove());
  row.append(label, url, rm);
  return row;
}
els.addLink.addEventListener("click", () => {
  if (els.links.children.length >= LIMITS.links) return setStatus(`Up to ${LIMITS.links} links per note.`, "error");
  const row = linkRow(); els.links.append(row); row.querySelector('input[type="url"]').focus();
});

// ---------- files ----------
function renderFiles() {
  const items = [
    ...keptFiles.map((f, i) => ({ name: f.name, size: f.size, kind: fileKind(f.type, f.name), remove: () => { removedFiles.push(f); keptFiles.splice(i, 1); renderFiles(); }, state: "Uploaded" })),
    ...pending.map((p, i) => ({ name: p.file.name, size: p.file.size, kind: fileKind(p.file.type, p.file.name), remove: () => { pending.splice(i, 1); renderFiles(); }, progress: p.progress, state: p.progress == null ? "Ready to upload" : `${Math.round(p.progress)}%` })),
  ];
  els.files.replaceChildren(...items.map((it) => {
    const li = h("li", "na-file");
    li.append(h("span", "na-file-icon", KIND_ICON[it.kind]));
    const info = h("span", "na-file-info");
    info.append(h("strong", "", it.name), h("small", "", `${formatBytes(it.size)} · ${it.state}`));
    if (it.progress != null) { const bar = h("span", "na-progress"); const fill = h("span"); fill.style.width = `${it.progress}%`; bar.append(fill); info.append(bar); }
    const rm = h("button", "na-icon-btn", "×"); rm.type = "button"; rm.disabled = busy; rm.setAttribute("aria-label", `Remove ${it.name}`);
    rm.addEventListener("click", it.remove);
    li.append(info, rm);
    return li;
  }));
}
function addFiles(list) {
  for (const file of list) {
    if (keptFiles.length + pending.length >= LIMITS.files) { setStatus(`Up to ${LIMITS.files} files per note.`, "error"); break; }
    if (file.size > LIMITS.fileBytes) { setStatus(`${file.name} is larger than ${formatBytes(LIMITS.fileBytes)}.`, "error"); continue; }
    pending.push({ file, progress: null });
  }
  renderFiles();
}
els.fileInput.addEventListener("change", () => { addFiles(els.fileInput.files); els.fileInput.value = ""; });
els.drop.addEventListener("click", () => els.fileInput.click());
els.drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); els.fileInput.click(); } });
["dragenter", "dragover"].forEach((t) => els.drop.addEventListener(t, (e) => { e.preventDefault(); els.drop.dataset.over = "true"; }));
["dragleave", "drop"].forEach((t) => els.drop.addEventListener(t, (e) => { e.preventDefault(); delete els.drop.dataset.over; }));
els.drop.addEventListener("drop", (e) => addFiles(e.dataTransfer.files));
document.addEventListener("paste", (e) => { if (!els.app.hidden && e.clipboardData?.files?.length) addFiles(e.clipboardData.files); });

// ---------- form ----------
function resetForm(note = null) {
  editing = note?.id || null;
  els.formTitle.textContent = note ? "Edit note" : "New note";
  els.title.value = note?.title || "";
  els.category.value = note?.category || "";
  els.body.value = note?.body || "";
  els.links.replaceChildren(...(note?.links || []).map(linkRow));
  keptFiles = [...(note?.files || [])];
  removedFiles = [];
  pending = [];
  els.pinned.checked = note?.pinned || false;
  els.published.checked = note ? note.published : true;
  els.del.hidden = !note;
  els.save.textContent = note ? "Save changes" : "Publish note";
  renderFiles();
  renderList();
  setStatus("");
}
els.reset.addEventListener("click", () => { resetForm(); els.title.focus(); });

function uploadOne(noteId, item) {
  const path = `notes/${noteId}/${Date.now()}-${safeName(item.file.name)}`;
  const task = uploadBytesResumable(ref(storage, path), item.file, { contentType: item.file.type || "application/octet-stream" });
  return new Promise((resolve, reject) => {
    task.on("state_changed", (s) => { item.progress = (s.bytesTransferred / Math.max(1, s.totalBytes)) * 100; renderFiles(); }, reject, async () => {
      resolve({ name: item.file.name.slice(0, 200), path, url: await getDownloadURL(task.snapshot.ref), type: (item.file.type || "").slice(0, 120), size: item.file.size });
    });
  });
}

els.form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  const title = els.title.value.trim();
  if (!title) { setStatus("Add a title.", "error"); els.title.focus(); return; }
  const links = [];
  for (const row of els.links.children) {
    const [label, url] = row.querySelectorAll("input");
    if (!url.value.trim()) continue;
    const safe = safeHttpUrl(url.value);
    if (!safe) { setStatus(`"${url.value}" is not a valid web link.`, "error"); url.focus(); return; }
    links.push({ label: label.value.trim().slice(0, 80), url: safe.slice(0, 1000) });
  }
  busy = true; els.save.disabled = true; renderFiles();
  const id = editing || doc(collection(db, "notes")).id;
  const existing = notes.find((n) => n.id === id);
  try {
    setStatus(pending.length ? "Uploading files…" : "Saving…");
    const uploaded = [];
    for (const item of pending) uploaded.push(await uploadOne(id, item));
    await setDoc(doc(db, "notes", id), {
      title: title.slice(0, LIMITS.title),
      body: els.body.value.slice(0, LIMITS.body),
      category: els.category.value.trim().slice(0, LIMITS.category),
      links,
      files: [...keptFiles, ...uploaded],
      pinned: els.pinned.checked,
      published: els.published.checked,
      author: auth.currentUser.email,
      createdAt: existing?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await Promise.allSettled(removedFiles.map((f) => deleteObject(ref(storage, f.path))));
    const wasNew = !editing;
    busy = false; els.save.disabled = false;
    resetForm();
    setStatus(wasNew ? "Published — learners can see it now." : "Saved.", "ok");
  } catch (error) {
    console.error(error);
    busy = false; els.save.disabled = false; renderFiles();
    setStatus(error?.code === "permission-denied" || error?.code === "storage/unauthorized"
      ? "Permission denied: this account is not a notes admin in the security rules."
      : "Could not save. Check your connection and try again.", "error");
  }
});

// ---------- delete (from the list or the edit form, with a confirmation dialog) ----------
let deleting = null;
function askDelete(note) {
  if (busy || !note) return;
  deleting = note;
  els.delTitle.textContent = note.title;
  const parts = [note.files.length && `${note.files.length} file${note.files.length > 1 ? "s" : ""}`, note.links.length && `${note.links.length} link${note.links.length > 1 ? "s" : ""}`].filter(Boolean);
  els.delInfo.textContent = `${parts.length ? `This also removes ${parts.join(" and ")}. ` : ""}Learners will no longer see it. This cannot be undone.`;
  els.delStatus.textContent = "";
  els.delDialog.showModal();
  els.delCancel.focus();
}
els.del.addEventListener("click", () => askDelete(notes.find((n) => n.id === editing)));
els.delCancel.addEventListener("click", () => els.delDialog.close());
els.delDialog.addEventListener("close", () => { deleting = null; });
els.delConfirm.addEventListener("click", async () => {
  const note = deleting;
  if (!note) return;
  els.delConfirm.disabled = true;
  els.delStatus.textContent = "Deleting…";
  try {
    await deleteDoc(doc(db, "notes", note.id));
    await Promise.allSettled(note.files.map((f) => deleteObject(ref(storage, f.path))));
    els.delDialog.close();
    if (editing === note.id) resetForm();
    setStatus(`Deleted "${note.title}".`, "ok");
  } catch (error) {
    console.error(error);
    els.delStatus.textContent = "Could not delete the note. Try again.";
  } finally {
    els.delConfirm.disabled = false;
  }
});

// ---------- list ----------
function renderList() {
  els.categories.replaceChildren(...[...new Set(notes.map((n) => n.category).filter(Boolean))].map((c) => { const o = h("option"); o.value = c; return o; }));
  if (!notes.length) { els.list.replaceChildren(h("li", "na-empty", "No notes yet. Create the first one.")); return; }
  els.list.replaceChildren(...sortNotes(notes).map((n) => {
    const li = h("li", "na-item");
    if (n.id === editing) li.dataset.active = "true";
    const b = h("button", "na-item-btn"); b.type = "button";
    const top = h("span", "na-item-top");
    top.append(h("span", n.published ? "na-tag na-tag-live" : "na-tag", n.published ? "Live" : "Draft"));
    if (n.pinned) top.append(h("span", "na-tag", "📌"));
    if (n.category) top.append(h("span", "na-tag", n.category));
    b.append(top, h("strong", "", n.title), h("small", "", `${n.files.length} file${n.files.length === 1 ? "" : "s"} · ${timeAgo(n.updatedAt) || "saving…"}`));
    b.addEventListener("click", () => { if (!busy) { resetForm(n); els.title.focus(); } });
    const trash = h("button", "na-item-del");
    trash.type = "button";
    trash.title = "Delete note";
    trash.setAttribute("aria-label", `Delete ${n.title}`);
    trash.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
    trash.addEventListener("click", () => askDelete(n));
    li.append(b, trash);
    return li;
  }));
}

// ---------- admin login (separate session from the learner login) ----------
const loginMsg = (text, kind = "") => { els.loginStatus.textContent = text; els.loginStatus.dataset.kind = kind; };
const AUTH_ERRORS = {
  "auth/invalid-credential": "Wrong username or password.",
  "auth/wrong-password": "Wrong username or password.",
  "auth/user-not-found": "Wrong username or password.",
  "auth/invalid-email": "Enter a valid username.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/weak-password": "Choose a stronger password.",
  "auth/password-does-not-meet-requirements": "Password must be 10–15 characters and meet the site password rules.",
  "auth/requires-recent-login": "Please sign in again, then change the password.",
  "auth/network-request-failed": "No connection. Check your internet and try again.",
  "auth/user-disabled": "This account has been disabled.",
};
els.passToggle.addEventListener("click", () => {
  const show = els.password.type === "password";
  els.password.type = show ? "text" : "password";
  els.passToggle.textContent = show ? "Hide" : "Show";
  els.passToggle.setAttribute("aria-pressed", String(show));
  els.passToggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
});
els.loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = els.email.value.trim();
  if (!username || !els.password.value) { loginMsg("Enter the username and password.", "error"); return; }
  const email = toAdminEmail(username);
  // Front-site learner accounts are never admins: refuse before sending their password anywhere.
  if (!isAdminUser({ email })) { loginMsg("Wrong username or password.", "error"); return; }
  els.loginBtn.disabled = true;
  loginMsg("Signing in…");
  try {
    const { user } = await signInWithEmailAndPassword(auth, email, els.password.value);
    els.password.value = "";
    if (!isAdminUser(user)) {
      await signOut(auth);
      loginMsg("Wrong username or password.", "error");
    } else loginMsg("");
  } catch (error) {
    loginMsg(AUTH_ERRORS[error?.code] || "Could not sign in. Try again.", "error");
  } finally {
    els.loginBtn.disabled = false;
  }
});
// Change password (the admin account has no real inbox, so there is no e-mail reset).
const passMsg = (text, kind = "") => { els.passStatus.textContent = text; els.passStatus.dataset.kind = kind; };
els.changePass.addEventListener("click", () => { els.passForm.reset(); passMsg(""); els.passDialog.showModal(); els.passCurrent.focus(); });
els.passCancel.addEventListener("click", () => els.passDialog.close());
els.passForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (els.passNew.value.length < 10 || els.passNew.value.length > 15) { passMsg("New password must be 10–15 characters.", "error"); return; }
  if (els.passNew.value !== els.passRepeat.value) { passMsg("The new passwords don't match.", "error"); return; }
  els.passSave.disabled = true;
  passMsg("Updating…");
  try {
    const user = auth.currentUser;
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, els.passCurrent.value));
    await updatePassword(user, els.passNew.value);
    passMsg("Password updated.", "ok");
    setTimeout(() => els.passDialog.close(), 900);
  } catch (error) {
    passMsg(AUTH_ERRORS[error?.code] || "Could not update the password.", "error");
  } finally {
    els.passSave.disabled = false;
  }
});
els.signout.addEventListener("click", () => signOut(auth));

let unsub = null;
onAuthStateChanged(auth, (user) => {
  const admin = isAdminUser(user);
  els.login.hidden = admin;
  els.app.hidden = !admin;
  els.account.hidden = !admin;
  if (!admin) {
    if (unsub) { unsub(); unsub = null; }
    notes = [];
    if (user) signOut(auth); // never keep a non-admin session in the admin panel
    setTimeout(() => els.email.focus(), 0);
    return;
  }
  els.accountEmail.textContent = user.email.split("@")[0];
  if (unsub) return;
  resetForm();
  unsub = onSnapshot(collection(db, "notes"), (snap) => {
    notes = snap.docs.map(noteFromDoc);
    renderList();
  }, (error) => {
    console.error(error);
    els.list.replaceChildren(h("li", "na-empty", "Could not load notes. Make sure the latest security rules are deployed."));
  });
});
