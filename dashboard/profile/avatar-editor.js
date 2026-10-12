// Avatar editor pop-up: cartoon (every part), uploaded photo, or an interactive mascot —
// one of the bundled characters or one the learner creates (prompts + two uploaded sheets).
import { PARTS, EXPRESSIONS, PHOTO_MAX, defaultConfig, cleanConfig, cartoonAvatarSVG } from "../../shared/avatar.js";
import {
  MASCOT_GROUPS, CUSTOM, mascotThumbURL, mascotSheets, createMascot,
  STYLES, directionsPrompt, reactionsPrompt, prepareSheet,
} from "../../shared/mascot.js";

// Turn an uploaded image into a small square picture (centre crop, 256 px, WebP or JPEG).
export async function processPhoto(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error("Please choose an image file.");
  if (file.size > 15 * 1024 * 1024) throw new Error("That image is larger than 15 MB.");
  let source;
  try { source = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch {
    source = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("That image could not be read."));
      img.src = URL.createObjectURL(file);
    });
  }
  const w = source.width, hgt = source.height, side = Math.min(w, hgt);
  const canvas = document.createElement("canvas");
  for (const size of [256, 200, 160]) {
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, (w - side) / 2, (hgt - side) / 2, side, side, 0, 0, size, size);
    for (const q of [0.85, 0.72, 0.6]) {
      let url = canvas.toDataURL("image/webp", q);
      if (!url.startsWith("data:image/webp")) url = canvas.toDataURL("image/jpeg", q);
      if (url.length <= PHOTO_MAX) return url;
    }
  }
  throw new Error("That image is too detailed to store. Try another one.");
}

const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const SHOW = { cartoon: 0, photo: 1, mascot: 2 };

// Upload a learner's own mascot sheets to Storage: mascots/{uid}/directions.webp and reactions.webp.
async function uploadCustomSheets(uid, dir, react) {
  const { getApp } = await import("https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js");
  const { getStorage, ref, uploadBytes, getDownloadURL } = await import("https://www.gstatic.com/firebasejs/12.19.0/firebase-storage.js");
  const storage = getStorage(getApp());
  const put = async (name, blob) => {
    const r = ref(storage, `mascots/${uid}/${name}.webp`);
    await uploadBytes(r, blob, { contentType: "image/webp", cacheControl: "public, max-age=3600" });
    return getDownloadURL(r);
  };
  const [mascotDir, mascotReact] = await Promise.all([put("directions", dir.blob), put("reactions", react.blob)]);
  return { mascotDir, mascotReact };
}

export function openAvatarEditor({ seed, config, onSave }) {
  const base = defaultConfig(seed);
  let cfg = { ...base, ...cleanConfig(config) };
  let mode = cfg.show === 2 && mascotSheets(cfg) ? "mascot" : cfg.show === 1 && cfg.photo ? "photo" : "cartoon";
  const snapshot = () => JSON.stringify({ ...cfg, show: SHOW[mode], draft: Boolean(draft.dir || draft.react) });
  // Custom mascot being created in this session (not uploaded until Save).
  const draft = { describe: "", style: "colour", fromPhoto: false, dir: null, react: null };
  let creating = false;
  let livePreview = null;
  const original = snapshot();

  const dlg = h("dialog", "av-dialog");
  dlg.setAttribute("aria-labelledby", "av-title");
  dlg.innerHTML = `
    <form method="dialog" class="av-card">
      <header class="av-head">
        <h2 id="av-title">Edit your picture</h2>
        <button type="button" class="av-x" data-act="close" aria-label="Close">✕</button>
      </header>
      <div class="av-body">
        <aside class="av-side">
          <div class="av-mode" role="group" aria-label="Picture type">
            <button type="button" data-mode="cartoon">🙂 Cartoon</button>
            <button type="button" data-mode="mascot">🦊 Mascot</button>
            <button type="button" data-mode="photo">📷 Photo</button>
          </div>
          <div class="av-preview" id="av-preview"></div>
          <div class="av-side-actions" id="av-cartoon-actions">
            <button type="button" class="av-btn" data-act="random">🎲 Randomise</button>
            <button type="button" class="av-btn" data-act="reset">↺ Default</button>
          </div>
          <div class="av-side-actions" id="av-mascot-actions" hidden>
            <button type="button" class="av-btn" data-act="random-mascot">🎲 Surprise me</button>
            <button type="button" class="av-btn" data-act="create">✨ Create your own</button>
          </div>
          <div class="av-side-actions" id="av-photo-actions" hidden>
            <label class="av-btn av-upload">📷 Upload photo<input type="file" id="av-file" accept="image/*" hidden></label>
            <button type="button" class="av-btn" data-act="remove-photo" id="av-remove">Remove</button>
          </div>
          <p class="av-note" id="av-note">Your picture is shown on your profile, the header and the leaderboard.</p>
        </aside>
        <div class="av-panels"></div>
      </div>
      <footer class="av-foot">
        <span class="av-status" id="av-status" role="status" aria-live="polite"></span>
        <button type="button" class="av-btn" data-act="close">Cancel</button>
        <button type="submit" class="av-btn av-save" data-act="save">Save picture</button>
      </footer>
    </form>`;
  document.body.append(dlg);
  const $ = (id) => dlg.querySelector(`#${id}`);
  const panels = dlg.querySelector(".av-panels");

  const thumb = (over) => {
    const span = h("span", "av-thumb");
    span.innerHTML = cartoonAvatarSVG(seed, { ...cfg, ...over });
    return span;
  };

  // Sheets currently shown for the mascot mode (a draft being created wins).
  const currentSheets = () => {
    if (cfg.mascot === CUSTOM && draft.dir && draft.react) return { directions: draft.dir.url, reactions: draft.react.url };
    return mascotSheets({ ...cfg, show: 2 });
  };

  const renderPreview = () => {
    dlg.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
    $("av-cartoon-actions").hidden = mode !== "cartoon";
    $("av-mascot-actions").hidden = mode !== "mascot";
    $("av-photo-actions").hidden = mode !== "photo";
    $("av-remove").hidden = !cfg.photo;
    panels.dataset.mode = mode;
    const preview = $("av-preview");
    preview.dataset.mode = mode;
    livePreview?.destroy(); livePreview = null;
    if (mode === "photo") {
      if (cfg.photo) {
        const img = new Image();
        img.src = cfg.photo;
        img.alt = "Your photo";
        preview.replaceChildren(img);
      } else {
        preview.innerHTML = '<span class="av-empty">📷<small>Upload a photo</small></span>';
      }
      $("av-note").textContent = "Your photo is cropped to a square and shown to signed-in learners on the leaderboard and your profile.";
    } else if (mode === "mascot") {
      const sheets = currentSheets();
      if (sheets) {
        livePreview = createMascot({ ...sheets, size: 210, label: "your mascot" });
        preview.replaceChildren(livePreview.el);
        $("av-note").textContent = "Move your mouse — it follows you. Click it! Others see it on your profile; the header and leaderboard show its face.";
      } else {
        preview.innerHTML = '<span class="av-empty">🦊<small>Pick a mascot</small></span>';
        $("av-note").textContent = "Pick a character, or create your own.";
      }
    } else {
      preview.innerHTML = cartoonAvatarSVG(seed, cfg);
      $("av-note").textContent = "Your picture is shown on your profile, the header and the leaderboard.";
    }
  };

  // ----- cartoon panels -----
  const renderCartoon = () => {
    const expr = h("section", "av-section");
    expr.append(h("h3", "", "Expression"));
    const row = h("div", "av-options av-expr");
    row.append(...EXPRESSIONS.map((ex) => {
      const on = cfg.eyes === ex.eyes && cfg.mouth === ex.mouth && cfg.brows === ex.brows;
      const b = h("button", "av-opt");
      b.type = "button";
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", `Expression: ${ex.name}`);
      b.append(thumb({ eyes: ex.eyes, mouth: ex.mouth, brows: ex.brows }), h("span", "av-opt-label", ex.name));
      b.addEventListener("click", () => { Object.assign(cfg, { eyes: ex.eyes, mouth: ex.mouth, brows: ex.brows }); mode = "cartoon"; refresh(); });
      return b;
    }));
    expr.append(row);
    const parts = PARTS.map((p) => {
      const sec = h("section", "av-section");
      sec.append(h("h3", "", p.label));
      const opts = h("div", `av-options${p.swatch ? " av-swatches" : ""}`);
      for (let i = 0; i < p.count; i++) {
        const b = h("button", p.swatch ? "av-swatch" : "av-opt");
        b.type = "button";
        const label = p.names ? p.names[i] : `${p.label} ${i + 1}`;
        b.setAttribute("aria-pressed", String(cfg[p.key] === i));
        b.setAttribute("aria-label", `${p.label}: ${label}`);
        b.title = label;
        if (p.swatch) b.style.setProperty("--sw", p.swatch[i]);
        else b.append(thumb({ [p.key]: i }), h("span", "av-opt-label", label));
        b.addEventListener("click", () => { cfg[p.key] = i; mode = "cartoon"; refresh(); });
        opts.append(b);
      }
      sec.append(opts);
      return sec;
    });
    panels.replaceChildren(expr, ...parts);
  };

  // ----- mascot gallery -----
  const pickMascot = (id) => { cfg.mascot = id; mode = "mascot"; creating = false; refresh(); };
  const renderGallery = () => {
    const sections = [];
    const hasCustom = (cfg.mascotDir && cfg.mascotReact) || (draft.dir && draft.react);
    const mine = h("section", "av-section");
    mine.append(h("h3", "", "Your own"));
    const mineRow = h("div", "av-options av-mascots");
    if (hasCustom) {
      const b = h("button", "av-opt av-mascot-opt");
      b.type = "button";
      b.setAttribute("aria-pressed", String(cfg.mascot === CUSTOM));
      b.setAttribute("aria-label", "Mascot: your own");
      const img = new Image(); img.alt = ""; img.src = draft.dir?.thumb || cfg.mascotThumb || "";
      b.append(img, h("span", "av-opt-label", "My mascot"));
      b.addEventListener("click", () => pickMascot(CUSTOM));
      mineRow.append(b);
    }
    const make = h("button", "av-opt av-mascot-opt av-mascot-new");
    make.type = "button";
    make.append(h("span", "av-mascot-plus", "✨"), h("span", "av-opt-label", hasCustom ? "Make a new one" : "Create your own"));
    make.addEventListener("click", () => { creating = true; refresh(); });
    mineRow.append(make);
    mine.append(mineRow);
    sections.push(mine);
    for (const { group, items } of MASCOT_GROUPS) {
      const sec = h("section", "av-section");
      sec.append(h("h3", "", group));
      const row = h("div", "av-options av-mascots");
      row.append(...items.map(({ id, name }) => {
        const b = h("button", "av-opt av-mascot-opt");
        b.type = "button";
        b.title = name;
        b.setAttribute("aria-pressed", String(mode === "mascot" && cfg.mascot === id));
        b.setAttribute("aria-label", `Mascot: ${name}`);
        const img = new Image(); img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.src = mascotThumbURL(id);
        b.append(img, h("span", "av-opt-label", name));
        b.addEventListener("click", () => pickMascot(id));
        return b;
      }));
      sec.append(row);
      sections.push(sec);
    }
    sections.push(h("p", "av-credit", "Mascots from page-mascot by Kamran Ahmed (MIT)."));
    panels.replaceChildren(...sections);
  };

  // ----- create your own -----
  const renderCreate = () => {
    const wrap = h("div", "av-create");
    wrap.innerHTML = `
      <button type="button" class="av-back" data-act="back">← Back to mascots</button>
      <h3 class="av-create-title">✨ Create your own mascot</h3>
      <p class="av-create-lead">Draw it with any AI image chat (ChatGPT, Gemini, Copilot…) using the two prompts below, then upload the two pictures it makes.</p>
      <ol class="av-steps">
        <li>
          <strong>Describe your character</strong>
          <textarea id="av-describe" rows="2" maxlength="300" placeholder="e.g. a chibi otter with chocolate-brown fur and a tiny blue scarf"></textarea>
          <div class="av-inline">
            <label>Style <select id="av-style">${Object.keys(STYLES).map((s) => `<option value="${s}">${s[0].toUpperCase() + s.slice(1)}</option>`).join("")}</select></label>
            <label class="av-check"><input type="checkbox" id="av-fromphoto"> Make it look like me (attach your photo in the chat)</label>
          </div>
        </li>
        <li>
          <strong>Prompt 1 → directions sheet</strong>
          <p>Open a <em>new</em> chat, paste this${draft.fromPhoto ? " and attach your photo" : ""}. Save the image it makes.</p>
          <div class="av-inline"><button type="button" class="av-btn" data-act="copy1">📋 Copy prompt 1</button>
            <a class="av-btn" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Open ChatGPT ↗</a>
            <a class="av-btn" href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">Open Gemini ↗</a></div>
        </li>
        <li>
          <strong>Prompt 2 → expressions sheet</strong>
          <p>In the <em>same</em> chat, attach the first image and paste this. Save the second image.</p>
          <div class="av-inline"><button type="button" class="av-btn" data-act="copy2">📋 Copy prompt 2</button></div>
        </li>
        <li>
          <strong>Upload both pictures</strong>
          <div class="av-uploads">
            <label class="av-drop" data-slot="dir">${draft.dir ? `<img src="${draft.dir.url}" alt="Directions sheet">` : "<span>⬆️</span>"}<small>Directions sheet</small><input type="file" accept="image/png,image/jpeg,image/webp" data-slot="dir" hidden></label>
            <label class="av-drop" data-slot="react">${draft.react ? `<img src="${draft.react.url}" alt="Expressions sheet">` : "<span>⬆️</span>"}<small>Expressions sheet</small><input type="file" accept="image/png,image/jpeg,image/webp" data-slot="react" hidden></label>
          </div>
          <p class="av-hint">Green or magenta backgrounds are removed automatically. When both are in, your mascot appears on the left — move your mouse and click it to test, then Save.</p>
        </li>
      </ol>`;
    panels.replaceChildren(wrap);
    const d = wrap.querySelector("#av-describe"), st = wrap.querySelector("#av-style"), fp = wrap.querySelector("#av-fromphoto");
    d.value = draft.describe; st.value = draft.style; fp.checked = draft.fromPhoto;
    d.addEventListener("input", () => { draft.describe = d.value.trim(); });
    st.addEventListener("change", () => { draft.style = st.value; });
    fp.addEventListener("change", () => { draft.fromPhoto = fp.checked; renderCreate(); });
    wrap.querySelectorAll('input[type="file"]').forEach((input) => input.addEventListener("change", async () => {
      const file = input.files[0];
      input.value = "";
      if (!file) return;
      const slot = input.dataset.slot;
      $("av-status").textContent = "Preparing image…";
      try {
        const prepared = await prepareSheet(file, { thumb: slot === "dir" });
        if (draft[slot]) URL.revokeObjectURL(draft[slot].url);
        draft[slot] = prepared;
        if (draft.dir && draft.react) { cfg.mascot = CUSTOM; mode = "mascot"; }
        $("av-status").textContent = draft.dir && draft.react ? "Your mascot is ready — try it, then Save." : "Now upload the other sheet.";
        renderPreview(); renderCreate(); markDirty();
      } catch (error) {
        $("av-status").textContent = error.message || "That image could not be used.";
      }
    }));
  };

  const copy = async (text, label) => {
    try { await navigator.clipboard.writeText(text); $("av-status").textContent = `${label} copied — paste it into the chat.`; }
    catch { window.prompt(`Copy ${label}:`, text); }
  };

  const markDirty = () => { $("av-status").textContent ||= snapshot() === original ? "" : "Unsaved changes"; };
  // Keep the scroll position of the options while re-drawing.
  const refresh = () => {
    const top = panels.scrollTop;
    renderPreview();
    if (mode === "mascot") (creating ? renderCreate : renderGallery)();
    else renderCartoon();
    panels.scrollTop = creating ? 0 : top;
    $("av-status").textContent = snapshot() === original ? "" : "Unsaved changes";
  };

  const close = () => { livePreview?.destroy(); for (const s of ["dir", "react"]) if (draft[s]) URL.revokeObjectURL(draft[s].url); dlg.close(); dlg.remove(); };
  dlg.addEventListener("click", async (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "close") close();
    const mb = e.target.closest("[data-mode]");
    if (mb) {
      mode = mb.dataset.mode;
      creating = false;
      if (mode === "mascot" && !mascotSheets({ ...cfg, show: 2 }) && !(draft.dir && draft.react)) cfg.mascot = "fox";
      refresh();
      if (mode === "photo" && !cfg.photo) $("av-file").click();
    }
    if (act === "reset") { cfg = { ...cfg, ...base }; refresh(); }
    if (act === "random") { cfg = { ...cfg, ...defaultConfig(`${seed}:${Math.random()}`) }; refresh(); }
    if (act === "random-mascot") {
      const all = MASCOT_GROUPS.flatMap((g) => g.items);
      pickMascot(all[Math.floor(Math.random() * all.length)].id);
    }
    if (act === "create") { creating = true; refresh(); }
    if (act === "back") { creating = false; refresh(); }
    if (act === "copy1") {
      if (!draft.describe && !draft.fromPhoto) { $("av-status").textContent = "Describe your character first."; dlg.querySelector("#av-describe")?.focus(); return; }
      copy(directionsPrompt(draft), "Prompt 1");
    }
    if (act === "copy2") {
      if (!draft.describe && !draft.fromPhoto) { $("av-status").textContent = "Describe your character first."; dlg.querySelector("#av-describe")?.focus(); return; }
      copy(reactionsPrompt(draft), "Prompt 2");
    }
    if (act === "remove-photo") { delete cfg.photo; mode = "cartoon"; refresh(); }
  });
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  $("av-file").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    $("av-status").textContent = "Preparing photo…";
    try {
      cfg.photo = await processPhoto(file);
      mode = "photo";
      refresh();
    } catch (error) {
      $("av-status").textContent = error.message || "That image could not be used.";
    }
  });
  dlg.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = dlg.querySelector(".av-save");
    if (mode === "mascot" && cfg.mascot === CUSTOM && !(draft.dir && draft.react) && !(cfg.mascotDir && cfg.mascotReact)) {
      $("av-status").textContent = "Upload both sheets first, or pick a mascot.";
      return;
    }
    btn.disabled = true;
    $("av-status").textContent = "Saving…";
    try {
      const out = { ...cfg, show: mode === "photo" ? (cfg.photo ? 1 : 0) : SHOW[mode] };
      if (mode === "mascot" && cfg.mascot === CUSTOM && draft.dir && draft.react) {
        $("av-status").textContent = "Uploading your mascot…";
        Object.assign(out, await uploadCustomSheets(seed, draft.dir, draft.react), { mascotThumb: draft.dir.thumb });
      }
      if (!out.photo) delete out.photo;
      await onSave(out);
      close();
    } catch (error) {
      console.error(error);
      $("av-status").textContent = error?.code === "storage/unauthorized" ? "Upload was refused. Refresh and try again." : "Could not save. Check your connection.";
      btn.disabled = false;
    }
  });

  if (mode === "mascot" && !cfg.mascot) cfg.mascot = "fox";
  refresh();
  dlg.showModal();
  dlg.querySelector(".av-save").focus();
}

