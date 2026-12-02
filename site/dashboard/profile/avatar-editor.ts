// Profile picture editor: every learner's picture is an interactive character.
// Pick one of the bundled characters, roll a random one, or create your own (prompts + two uploaded sheets).
import { cleanConfig } from "../../shared/avatar.js";
import {
  MASCOT_GROUPS, CUSTOM, mascotThumbURL, mascotSheets, savedMascot, randomMascotId, createMascot,
  STYLES, directionsPrompt, reactionsPrompt, prepareSheet,
} from "../../shared/mascot.js";

const h = (tag, cls, text?) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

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
  let cfg: Record<string, any> = cleanConfig(config);
  // Start on the learner's current character: their saved choice, else their random default.
  cfg.mascot = savedMascot(cfg) || randomMascotId(seed);
  // Custom character being created in this session (not uploaded until Save).
  const draft = { describe: "", style: "colour", fromPhoto: false, dir: null, react: null };
  const snapshot = () => JSON.stringify({ m: cfg.mascot, d: Boolean(draft.dir && draft.react) });
  const original = snapshot();
  let creating = false;
  let livePreview = null;

  const dlg = h("dialog", "av-dialog");
  dlg.setAttribute("aria-labelledby", "av-title");
  dlg.innerHTML = `
    <form method="dialog" class="av-card">
      <header class="av-head">
        <h2 id="av-title">Your profile picture</h2>
        <button type="button" class="av-x" data-act="close" aria-label="Close">✕</button>
      </header>
      <div class="av-body">
        <aside class="av-side">
          <div class="av-preview" id="av-preview" data-mode="mascot"></div>
          <strong class="av-name" id="av-name"></strong>
          <div class="av-side-actions">
            <button type="button" class="av-btn" data-act="random-mascot">🎲 Random</button>
            <button type="button" class="av-btn" data-act="create">✨ Create your own</button>
          </div>
          <p class="av-note">Move your mouse — it follows you. Click it! Others see it on your profile; the header and leaderboard show its face.</p>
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
  const ALL = MASCOT_GROUPS.flatMap((g) => g.items);
  const nameOf = (id) => (id === CUSTOM ? "Your own character" : ALL.find((m) => m.id === id)?.name || "");

  const currentSheets = () => {
    if (cfg.mascot === CUSTOM && draft.dir && draft.react) return { directions: draft.dir.url, reactions: draft.react.url };
    return mascotSheets({ ...cfg, show: 2 }, seed);
  };

  const renderPreview = () => {
    livePreview?.destroy();
    livePreview = createMascot({ ...currentSheets(), size: 210, label: "profile picture" });
    $("av-preview").replaceChildren(livePreview.el);
    $("av-name").textContent = nameOf(cfg.mascot);
  };

  // ----- gallery -----
  const pick = (id) => { cfg.mascot = id; creating = false; refresh(); };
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
      b.setAttribute("aria-label", "Your own character");
      const img = new Image(); img.alt = ""; img.src = draft.dir?.thumb || cfg.mascotThumb || "";
      b.append(img, h("span", "av-opt-label", "Mine"));
      b.addEventListener("click", () => pick(CUSTOM));
      mineRow.append(b);
    }
    const make = h("button", "av-opt av-mascot-opt av-mascot-new");
    make.type = "button";
    make.append(h("span", "av-mascot-plus", "✨"), h("span", "av-opt-label", hasCustom ? "Make new" : "Create"));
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
        b.setAttribute("aria-pressed", String(cfg.mascot === id));
        b.setAttribute("aria-label", name);
        const img = new Image(); img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.src = mascotThumbURL(id);
        b.append(img, h("span", "av-opt-label", name));
        b.addEventListener("click", () => pick(id));
        return b;
      }));
      sec.append(row);
      sections.push(sec);
    }
    sections.push(h("p", "av-credit", "Characters from page-mascot by Kamran Ahmed (MIT)."));
    panels.replaceChildren(...sections);
  };
  // ----- create your own -----
  const renderCreate = () => {
    const wrap = h("div", "av-create");
    wrap.innerHTML = `
      <button type="button" class="av-back" data-act="back">← Back to all characters</button>
      <h3 class="av-create-title">✨ Create your own character</h3>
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
          <p class="av-hint">Green or magenta backgrounds are removed automatically. When both are in, your character appears on the left — move your mouse and click it to test, then Save.</p>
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
        if (draft.dir && draft.react) cfg.mascot = CUSTOM;
        $("av-status").textContent = draft.dir && draft.react ? "Your character is ready — try it, then Save." : "Now upload the other sheet.";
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

  // Keep the scroll position of the options while re-drawing.
  const refresh = () => {
    const top = panels.scrollTop;
    renderPreview();
    (creating ? renderCreate : renderGallery)();
    panels.scrollTop = creating ? 0 : top;
    $("av-status").textContent = snapshot() === original ? "" : "Unsaved changes";
  };
  const markDirty = () => { if (!$("av-status").textContent) $("av-status").textContent = snapshot() === original ? "" : "Unsaved changes"; };

  const close = () => { livePreview?.destroy(); for (const k of ["dir", "react"]) if (draft[k]) URL.revokeObjectURL(draft[k].url); dlg.close(); dlg.remove(); };
  dlg.addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "close") close();
    if (act === "random-mascot") {
      let id;
      do { id = ALL[Math.floor(Math.random() * ALL.length)].id; } while (ALL.length > 1 && id === cfg.mascot);
      pick(id);
    }
    if (act === "create") { creating = true; refresh(); }
    if (act === "back") { creating = false; refresh(); }
    if (act === "copy1" || act === "copy2") {
      if (!draft.describe && !draft.fromPhoto) { $("av-status").textContent = "Describe your character first."; dlg.querySelector("#av-describe")?.focus(); return; }
      copy(act === "copy1" ? directionsPrompt(draft) : reactionsPrompt(draft), act === "copy1" ? "Prompt 1" : "Prompt 2");
    }
  });
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  dlg.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = dlg.querySelector(".av-save");
    if (cfg.mascot === CUSTOM && !(draft.dir && draft.react) && !(cfg.mascotDir && cfg.mascotReact)) {
      $("av-status").textContent = "Upload both pictures first, or pick a character.";
      return;
    }
    btn.disabled = true;
    $("av-status").textContent = "Saving…";
    try {
      const out: Record<string, any> = { ...cfg, show: 2 };
      delete out.photo;
      if (cfg.mascot === CUSTOM && draft.dir && draft.react) {
        $("av-status").textContent = "Uploading your character…";
        Object.assign(out, await uploadCustomSheets(seed, draft.dir, draft.react), { mascotThumb: draft.dir.thumb });
      }
      await onSave(out);
      close();
    } catch (error) {
      console.error(error);
      $("av-status").textContent = error?.code === "storage/unauthorized" ? "Upload was refused. Refresh and try again." : "Could not save. Check your connection.";
      btn.disabled = false;
    }
  });

  refresh();
  dlg.showModal();
  dlg.querySelector(".av-save").focus();
}
