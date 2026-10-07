// Avatar editor pop-up: live preview, expression presets and every part (skin, hair, eyes, ...).
import { PARTS, EXPRESSIONS, PHOTO_MAX, defaultConfig, cleanConfig, cartoonAvatarSVG } from "../../shared/avatar.js";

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

export function openAvatarEditor({ seed, config, onSave }) {
  const base = defaultConfig(seed);
  let cfg = { ...base, ...cleanConfig(config) };
  let mode = cfg.show === 1 && cfg.photo ? "photo" : "cartoon";
  const original = JSON.stringify({ ...cfg, show: mode === "photo" ? 1 : 0 });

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
            <button type="button" data-mode="photo">📷 My photo</button>
          </div>
          <div class="av-preview" id="av-preview"></div>
          <div class="av-side-actions" id="av-cartoon-actions">
            <button type="button" class="av-btn" data-act="random">🎲 Randomise</button>
            <button type="button" class="av-btn" data-act="reset">↺ Default</button>
          </div>
          <div class="av-side-actions" id="av-photo-actions" hidden>
            <label class="av-btn av-upload">📷 Upload photo<input type="file" id="av-file" accept="image/*" hidden></label>
            <button type="button" class="av-btn" data-act="remove-photo" id="av-remove">Remove</button>
          </div>
          <p class="av-note" id="av-note">Your picture is shown on your profile, the header and the leaderboard.</p>
        </aside>
        <div class="av-panels">
          <section class="av-section"><h3>Expression</h3><div class="av-options av-expr" id="av-expr"></div></section>
          <div id="av-parts"></div>
        </div>
      </div>
      <footer class="av-foot">
        <span class="av-status" id="av-status" role="status" aria-live="polite"></span>
        <button type="button" class="av-btn" data-act="close">Cancel</button>
        <button type="submit" class="av-btn av-save" data-act="save">Save picture</button>
      </footer>
    </form>`;
  document.body.append(dlg);
  const $ = (id) => dlg.querySelector(`#${id}`);

  const thumb = (over) => {
    const span = h("span", "av-thumb");
    span.innerHTML = cartoonAvatarSVG(seed, { ...cfg, ...over });
    return span;
  };

  const renderPreview = () => {
    dlg.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
    $("av-cartoon-actions").hidden = mode !== "cartoon";
    $("av-photo-actions").hidden = mode !== "photo";
    $("av-remove").hidden = !cfg.photo;
    dlg.querySelector(".av-panels").dataset.mode = mode;
    if (mode === "photo") {
      if (cfg.photo) {
        const img = new Image();
        img.src = cfg.photo;
        img.alt = "Your photo";
        $("av-preview").replaceChildren(img);
      } else {
        $("av-preview").innerHTML = '<span class="av-empty">📷<small>Upload a photo</small></span>';
      }
      $("av-note").textContent = "Your photo is cropped to a square and shown to signed-in learners on the leaderboard and your profile.";
    } else {
      $("av-preview").innerHTML = cartoonAvatarSVG(seed, cfg);
      $("av-note").textContent = "Your picture is shown on your profile, the header and the leaderboard.";
    }
  };

  const renderExpressions = () => {
    $("av-expr").replaceChildren(...EXPRESSIONS.map((ex) => {
      const on = cfg.eyes === ex.eyes && cfg.mouth === ex.mouth && cfg.brows === ex.brows;
      const b = h("button", "av-opt");
      b.type = "button";
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", `Expression: ${ex.name}`);
      b.append(thumb({ eyes: ex.eyes, mouth: ex.mouth, brows: ex.brows }), h("span", "av-opt-label", ex.name));
      b.addEventListener("click", () => { Object.assign(cfg, { eyes: ex.eyes, mouth: ex.mouth, brows: ex.brows }); mode = "cartoon"; refresh(); });
      return b;
    }));
  };

  const renderParts = () => {
    $("av-parts").replaceChildren(...PARTS.map((p) => {
      const sec = h("section", "av-section");
      sec.append(h("h3", "", p.label));
      const row = h("div", `av-options${p.swatch ? " av-swatches" : ""}`);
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
        row.append(b);
      }
      sec.append(row);
      return sec;
    }));
  };

  // Keep the scroll position of the options while re-drawing thumbnails.
  const refresh = () => {
    const panels = dlg.querySelector(".av-panels"), top = panels.scrollTop;
    renderPreview(); renderExpressions(); renderParts();
    panels.scrollTop = top;
    $("av-status").textContent = JSON.stringify({ ...cfg, show: mode === "photo" ? 1 : 0 }) === original ? "" : "Unsaved changes";
  };

  const close = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener("click", async (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "close") close();
    const mb = e.target.closest("[data-mode]");
    if (mb) { mode = mb.dataset.mode; refresh(); if (mode === "photo" && !cfg.photo) $("av-file").click(); }
    if (act === "reset") { cfg = { ...base, photo: cfg.photo }; refresh(); }
    if (act === "random") {
      cfg = { ...defaultConfig(`${seed}:${Math.random()}`), photo: cfg.photo };
      refresh();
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
    btn.disabled = true;
    $("av-status").textContent = "Saving…";
    try {
      const out = { ...cfg, show: mode === "photo" && cfg.photo ? 1 : 0 };
      if (!out.photo) delete out.photo;
      await onSave(out);
      close();
    } catch (error) {
      console.error(error);
      $("av-status").textContent = "Could not save. Check your connection.";
      btn.disabled = false;
    }
  });

  refresh();
  dlg.showModal();
  dlg.querySelector(".av-save").focus();
}
