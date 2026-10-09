// Code Init Job Applier — content script (runs on LinkedIn and Naukri pages only).
// It "sees" the page (numbered list of visible interactive elements), shows an on-screen cursor,
// and performs one action at a time when the side panel asks. It never reads or types passwords.
(() => {
  if (window.__codeinitJobApplier) return;
  window.__codeinitJobApplier = true;

  const ATTR = "data-cija-id";
  const SELECTOR = [
    "a[href]", "button", "input", "textarea", "select", "summary", "label[for]",
    "[role=button]", "[role=link]", "[role=checkbox]", "[role=radio]", "[role=combobox]",
    "[role=option]", "[role=menuitem]", "[role=tab]", "[role=switch]", "[contenteditable=true]",
  ].join(",");
  const MAX = 250;
  let nextId = 1;
  const byId = new Map();
  const byMeta = new Map();   // id -> { tag, label, text } to re-find after re-render

  // ---------- on-screen cursor (in a closed shadow root so the page can't touch it) ----------
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647;";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `
    <style>
      .cur{position:fixed;left:0;top:0;width:26px;height:26px;transform:translate(-100px,-100px);transition:transform .55s cubic-bezier(.3,.7,.3,1);filter:drop-shadow(0 2px 4px rgba(0,0,0,.45));display:none}
      .cur.on{display:block}
      .tag{position:fixed;left:0;top:0;padding:3px 8px;border-radius:999px;background:#0b0806;color:#86efac;font:600 11px system-ui,sans-serif;white-space:nowrap;transform:translate(-200px,-200px);transition:transform .55s cubic-bezier(.3,.7,.3,1);display:none;max-width:260px;overflow:hidden;text-overflow:ellipsis}
      .tag.on{display:block}
      .ripple{position:fixed;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;border:2px solid #53e69d;animation:r .6s ease-out forwards}
      @keyframes r{to{transform:scale(4);opacity:0}}
      .bar{position:fixed;top:10px;left:50%;transform:translateX(-50%);padding:6px 12px;border-radius:999px;background:#0b0806;color:#e9ded4;font:600 12px system-ui,sans-serif;border:1px solid #53e69d;display:none}
      .bar.on{display:block}
    </style>
    <svg class="cur" viewBox="0 0 24 24"><path d="M4 2l15 9-6.5 1.5L9 19z" fill="#53e69d" stroke="#0b0806" stroke-width="1.5" stroke-linejoin="round"/></svg>
    <div class="tag"></div>
    <div class="bar">🤖 Code Init Job Applier is working — stop it from the side panel</div>`;
  const cur = root.querySelector(".cur"), tag = root.querySelector(".tag"), bar = root.querySelector(".bar");
  let pos = { x: innerWidth / 2, y: innerHeight / 2 };
  const mount = () => { if (!host.isConnected) document.documentElement.appendChild(host); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function moveTo(x, y, label) {
    mount();
    cur.classList.add("on"); bar.classList.add("on");
    cur.style.transform = `translate(${x}px, ${y}px)`;
    if (label) { tag.textContent = label; tag.classList.add("on"); tag.style.transform = `translate(${x + 22}px, ${y + 20}px)`; }
    pos = { x, y };
    await sleep(600);
  }
  function ripple(x, y) { const d = document.createElement("div"); d.className = "ripple"; d.style.left = `${x}px`; d.style.top = `${y}px`; root.appendChild(d); setTimeout(() => d.remove(), 700); }
  function hideOverlay() { [cur, tag, bar].forEach((n) => n.classList.remove("on")); }

  // ---------- seeing the page ----------
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05;
  };
  const clean = (s, n = 100) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
  function labelOf(el) {
    const aria = el.getAttribute("aria-label") || (el.getAttribute("aria-labelledby") || "").split(/\s+/).map((id) => document.getElementById(id)?.innerText || "").join(" ");
    const lab = el.labels && el.labels.length ? [...el.labels].map((l) => l.innerText).join(" ") : "";
    return clean(aria || lab || el.getAttribute("placeholder") || el.getAttribute("title") || el.getAttribute("name"), 80);
  }
  function snapshot() {
    // Focus on an open dialog (e.g. LinkedIn "Easy Apply") when there is one.
    const dialogs = [...document.querySelectorAll("[role=dialog],[aria-modal=true],dialog[open]")].filter(visible);
    const scope = dialogs.length ? dialogs[dialogs.length - 1] : document;
    const out = [];
    for (const el of scope.querySelectorAll(SELECTOR)) {
      if (out.length >= MAX) break;
      if (host.contains(el) || !visible(el)) continue;
      if (el.matches("input[type=password],input[type=hidden],[autocomplete*=password]")) continue;
      let id = Number(el.getAttribute(ATTR));
      if (!id) { id = nextId++; el.setAttribute(ATTR, String(id)); }
      byId.set(id, new WeakRef(el));
      const item = { id, tag: el.tagName.toLowerCase() };
      if (el.type && el.tagName !== "BUTTON") item.type = String(el.type).slice(0, 20);
      if (el.getAttribute("role")) item.role = el.getAttribute("role").slice(0, 20);
      const label = labelOf(el); if (label) item.label = label;
      const text = clean(el.innerText || el.textContent); if (text && text !== label) item.text = text;
      byMeta.set(id, { tag: item.tag, type: item.type || "", label: label || "", text: text || "" });
      if ((el.tagName === "INPUT" || el.tagName === "TEXTAREA") && el.value && el.type !== "file") item.value = clean(el.value, 60);
      if (el.tagName === "SELECT") { item.options = [...el.options].slice(0, 15).map((o) => clean(o.text, 40)); item.value = clean(el.selectedOptions[0]?.text, 60); }
      if (el.type === "checkbox" || el.type === "radio" || el.getAttribute("aria-checked")) item.checked = el.checked ?? el.getAttribute("aria-checked") === "true";
      if (el.required || el.getAttribute("aria-required") === "true") item.required = true;
      if (el.disabled || el.getAttribute("aria-disabled") === "true") item.disabled = true;
      out.push(item);
    }
    return { url: location.href, title: document.title.slice(0, 200), elements: out, inDialog: dialogs.length > 0 };
  }

  // ---------- doing things ----------
  // Find the element for an id. After a re-render the node may be detached, so fall back to
  // matching the remembered tag/label/text — this is what fixes "element no longer on the page".
  function find(id) {
    const direct = byId.get(id)?.deref() || document.querySelector(`[${ATTR}="${id}"]`);
    if (direct && direct.isConnected) return direct;
    const meta = byMeta.get(id);
    if (!meta) return null;
    let best = null, bestScore = 0;
    for (const el of document.querySelectorAll(SELECTOR)) {
      if (host.contains(el) || !visible(el)) continue;
      if (el.tagName.toLowerCase() !== meta.tag) continue;
      const label = labelOf(el), text = clean(el.innerText || el.textContent);
      let score = 0;
      if (meta.label && label === meta.label) score += 3;
      if (meta.text && text === meta.text) score += 3;
      if (meta.label && label && label.includes(meta.label)) score += 1;
      if (meta.text && text && text.includes(meta.text)) score += 1;
      if (meta.type && (el.type || "") === meta.type) score += 1;
      if (score > bestScore) { bestScore = score; best = el; }
    }
    if (best && bestScore >= 3) { best.setAttribute(ATTR, String(id)); byId.set(id, new WeakRef(best)); return best; }
    return null;
  }
  async function aim(el, label) {
    el.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
    await sleep(350);
    const r = el.getBoundingClientRect();
    const x = r.left + Math.min(r.width / 2, 40), y = r.top + r.height / 2;
    await moveTo(x, y, label);
    return { x, y };
  }
  const fire = (el, type, x, y, Ctor = MouseEvent) => el.dispatchEvent(new Ctor(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, view: window }));
  async function click(el) {
    const { x, y } = await aim(el, clean(el.innerText || labelOf(el), 40) || "click");
    ripple(x, y);
    const P = window.PointerEvent || MouseEvent;
    fire(el, "pointerover", x, y, P); fire(el, "mouseover", x, y); fire(el, "pointerdown", x, y, P); fire(el, "mousedown", x, y);
    el.focus?.({ preventScroll: true });
    fire(el, "pointerup", x, y, P); fire(el, "mouseup", x, y);
    el.click();
  }
  function setNativeValue(el, value) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  async function type(el, text) {
    if (el.matches("input[type=password],[autocomplete*=password]")) throw new Error("Refusing to type into a password field.");
    if (el.matches("input[type=file]")) throw new Error("File uploads must be done by you (choose your resume file).");
    await aim(el, `typing “${clean(text, 24)}”`);
    el.focus({ preventScroll: true });
    if (el.isContentEditable) {
      document.execCommand("selectAll", false); document.execCommand("insertText", false, text);
    } else {
      setNativeValue(el, "");
      const step = Math.max(1, Math.ceil(text.length / 25));   // visible typing, max ~25 updates
      for (let i = step; i < text.length; i += step) { setNativeValue(el, text.slice(0, i)); await sleep(25); }
      setNativeValue(el, text);
    }
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.blur?.();
  }
  async function select(el, text) {
    await aim(el, `choosing “${clean(text, 24)}”`);
    if (el.tagName !== "SELECT") { await click(el); return; }   // custom dropdown: open it, next step picks the option
    const want = String(text).trim().toLowerCase();
    const opt = [...el.options].find((o) => o.text.trim().toLowerCase() === want || o.value.toLowerCase() === want) || [...el.options].find((o) => o.text.toLowerCase().includes(want));
    if (!opt) throw new Error(`No option “${text}” in this list.`);
    el.value = opt.value;
    el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    (async () => {
      switch (msg?.type) {
        case "snapshot": return snapshot();
        case "jobtext": {
          // Visible text of the job posting (main content or an open dialog), for match / cover letter.
          const scope = [...document.querySelectorAll("main,[role=main],article")].filter(visible)[0] || document.body;
          return { url: location.href, title: document.title.slice(0, 200), text: clean(scope.innerText, 12000) };
        }
        case "describe": { const el = find(msg.id); return el ? { text: clean(el.innerText || el.value || labelOf(el), 80) } : null; }
        case "act": {
          const a = msg.action;
          if (a.action === "scroll") { await moveTo(innerWidth - 60, a.direction === "up" ? 80 : innerHeight - 80, `scroll ${a.direction}`); scrollBy({ top: (a.direction === "up" ? -0.8 : 0.8) * innerHeight, behavior: "smooth" }); await sleep(500); return { ok: true }; }
          if (a.action === "wait") { await sleep(1500); return { ok: true }; }
          if (a.action === "navigate") { await moveTo(innerWidth / 2, 40, "opening page"); location.href = a.text; return { ok: true, navigating: true }; }
          const el = find(a.id);
          if (!el) return { ok: false, error: "That element is no longer on the page." };
          if (a.action === "click") await click(el);
          else if (a.action === "type") await type(el, a.text ?? "");
          else if (a.action === "select") await select(el, a.text ?? "");
          return { ok: true };
        }
        case "hide": hideOverlay(); return { ok: true };
        case "ping": return { ok: true };
        default: return { ok: false, error: "Unknown command." };
      }
    })().then(sendResponse, (e) => sendResponse({ ok: false, error: String(e?.message || e) }));
    return true;
  });
})();
