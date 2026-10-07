// Avatar editor pop-up: live preview, expression presets and every part (skin, hair, eyes, ...).
import { PARTS, EXPRESSIONS, defaultConfig, cleanConfig, cartoonAvatarSVG } from "../../shared/avatar.js";

const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

export function openAvatarEditor({ seed, config, onSave }) {
  const base = defaultConfig(seed);
  let cfg = { ...base, ...cleanConfig(config) };
  const original = { ...cfg };

  const dlg = h("dialog", "av-dialog");
  dlg.setAttribute("aria-labelledby", "av-title");
  dlg.innerHTML = `
    <form method="dialog" class="av-card">
      <header class="av-head">
        <h2 id="av-title">Edit your avatar</h2>
        <button type="button" class="av-x" data-act="close" aria-label="Close">✕</button>
      </header>
      <div class="av-body">
        <aside class="av-side">
          <div class="av-preview" id="av-preview"></div>
          <div class="av-side-actions">
            <button type="button" class="av-btn" data-act="random">🎲 Randomise</button>
            <button type="button" class="av-btn" data-act="reset">↺ Default</button>
          </div>
          <p class="av-note">Your avatar is shown on your profile, the header and the leaderboard.</p>
        </aside>
        <div class="av-panels">
          <section class="av-section"><h3>Expression</h3><div class="av-options av-expr" id="av-expr"></div></section>
          <div id="av-parts"></div>
        </div>
      </div>
      <footer class="av-foot">
        <span class="av-status" id="av-status" role="status" aria-live="polite"></span>
        <button type="button" class="av-btn" data-act="close">Cancel</button>
        <button type="submit" class="av-btn av-save" data-act="save">Save avatar</button>
      </footer>
    </form>`;
  document.body.append(dlg);
  const $ = (id) => dlg.querySelector(`#${id}`);

  const thumb = (over) => {
    const span = h("span", "av-thumb");
    span.innerHTML = cartoonAvatarSVG(seed, { ...cfg, ...over });
    return span;
  };

  const renderPreview = () => { $("av-preview").innerHTML = cartoonAvatarSVG(seed, cfg); };

  const renderExpressions = () => {
    $("av-expr").replaceChildren(...EXPRESSIONS.map((ex) => {
      const on = cfg.eyes === ex.eyes && cfg.mouth === ex.mouth && cfg.brows === ex.brows;
      const b = h("button", "av-opt");
      b.type = "button";
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", `Expression: ${ex.name}`);
      b.append(thumb({ eyes: ex.eyes, mouth: ex.mouth, brows: ex.brows }), h("span", "av-opt-label", ex.name));
      b.addEventListener("click", () => { Object.assign(cfg, { eyes: ex.eyes, mouth: ex.mouth, brows: ex.brows }); refresh(); });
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
        b.addEventListener("click", () => { cfg[p.key] = i; refresh(); });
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
    $("av-status").textContent = JSON.stringify(cfg) === JSON.stringify(original) ? "" : "Unsaved changes";
  };

  const close = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener("click", async (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "close") close();
    if (act === "reset") { cfg = { ...base }; refresh(); }
    if (act === "random") {
      cfg = defaultConfig(`${seed}:${Math.random()}`);
      refresh();
    }
  });
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  dlg.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = dlg.querySelector(".av-save");
    btn.disabled = true;
    $("av-status").textContent = "Saving…";
    try {
      await onSave({ ...cfg });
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
