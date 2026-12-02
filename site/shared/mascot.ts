// Interactive mascots: a character that watches the cursor and reacts when you poke it.
// Vanilla port of page-mascot by Kamran Ahmed (MIT, https://github.com/nilbuild/page-mascot);
// the bundled character sheets in assets/mascots/ are from the same project (see assets/mascots/LICENSE).
//
// A mascot is two 3x3 sprite sheets: nine head directions and nine reactions.
// Learners can pick a bundled one, or create their own (prompts below + two uploaded sheets).

const BASE = new URL("../assets/mascots/", import.meta.url).href;

const GROUPS = {
  Animals: ["bear", "bunny", "cat", "deer", "dino", "fox", "frog", "hamster", "hedgehog", "koala", "mouse", "otter", "owl", "panda", "penguin", "pug", "raccoon", "redpanda", "sheep", "sloth", "tiger"],
  People: ["afro", "astronaut", "bald", "ballerina", "beard", "builder", "cap", "chef", "glasses", "grandpa", "granny", "hijabi", "nurse", "pirate", "scientist", "sikh", "skater", "wizard"],
  "Robots & things": ["clockwork", "crt", "cube", "drone", "gearbot", "knight", "lantern", "postbot", "radio", "rocket", "scout", "toaster", "tv"],
  "Fox styles": ["fox-ink", "fox-sketch", "fox-riso", "fox-paper", "fox-pixel"],
};
const NAMES = { crt: "CRT", tv: "TV", redpanda: "Red panda", gearbot: "Gear bot", postbot: "Post bot", cap: "Cap", "fox-ink": "Fox · ink", "fox-sketch": "Fox · sketch", "fox-riso": "Fox · riso", "fox-paper": "Fox · paper", "fox-pixel": "Fox · pixel" };
const title = (id) => NAMES[id] || id.charAt(0).toUpperCase() + id.slice(1);

export const MASCOT_GROUPS = Object.entries(GROUPS).map(([group, ids]) => ({ group, items: ids.map((id) => ({ id, name: title(id) })) }));
export const MASCOT_IDS = new Set(Object.values(GROUPS).flat());
export const CUSTOM = "custom";

export const mascotThumbURL = (id) => `${BASE}thumbs/${id}.webp`;
export const librarySheets = (id) => ({ directions: `${BASE}${id}-directions.webp`, reactions: `${BASE}${id}-reactions.webp` });

const STORAGE_URL = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/codeinit-bf520\.firebasestorage\.app\/o\/mascots%2F[A-Za-z0-9]+%2F(directions|reactions)\.webp\?alt=media&token=[A-Za-z0-9-]+$/;
export const isMascotSheetURL = (v) => typeof v === "string" && v.length <= 400 && STORAGE_URL.test(v);

// Every learner gets a random character by default, picked from their uid, so the same
// learner always gets the same one on every page and device until they choose another.
const DEFAULT_POOL = [...GROUPS.Animals, ...GROUPS.People, ...GROUPS["Robots & things"]];
const hash = (s) => { let x = 2166136261; for (const c of String(s)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; };
export const randomMascotId = (seed) => DEFAULT_POOL[hash(seed || "codeinit") % DEFAULT_POOL.length];

// The character a saved config chose: a bundled id, "custom" (with valid sheets), or null.
export function savedMascot(cfg) {
  if (!cfg || cfg.show !== 2) return null;
  if (MASCOT_IDS.has(cfg.mascot)) return cfg.mascot;
  if (cfg.mascot === CUSTOM && isMascotSheetURL(cfg.mascotDir) && isMascotSheetURL(cfg.mascotReact)) return CUSTOM;
  return null;
}

// Sheets to show for a learner: their saved choice, else their random default.
export function mascotSheets(cfg, seed) {
  const chosen = savedMascot(cfg);
  if (chosen === CUSTOM) return { directions: cfg.mascotDir, reactions: cfg.mascotReact };
  return librarySheets(chosen || randomMascotId(seed));
}

// ---------- the interactive element ----------
const DIRECTIONS = ["up-left", "up", "up-right", "left", "center", "right", "down-left", "down", "down-right"];
const REACTIONS = ["blink", "heart", "sparkle", "surprised", "wink", "bashful", "sleepy", "dizzy", "delighted"];
const CLOCKWISE = ["right", "down-right", "down", "down-left", "left", "up-left", "up", "up-right"];
const SECTOR = (Math.PI * 2) / CLOCKWISE.length;
const HYSTERESIS = 0.12;
const PAYOFFS = ["heart", "sparkle", "delighted"];
const SQUASH = [
  { transform: "scale(1, 1)", easing: "ease-in" },
  { transform: "scale(1.10, 0.86)", offset: 0.18, easing: "ease-out" },
  { transform: "scale(0.95, 1.08)", offset: 0.45, easing: "ease-in-out" },
  { transform: "scale(1.03, 0.97)", offset: 0.72, easing: "ease-in-out" },
  { transform: "scale(1, 1)" },
];
const cellPos = (index) => `${(index % 3) * 50}% ${Math.floor(index / 3) * 50}%`;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Creates the mascot button. Returns { el, destroy }.
 * The element tracks the pointer across the whole window and reacts on click (boop).
 */
export function createMascot({ directions, reactions, size = 140, label = "mascot", className = "" }) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = `ci-mascot ${className}`.trim();
  el.setAttribute("aria-label", `Boop the ${label}`);
  el.style.setProperty("--mascot-size", `${size}px`);
  const squash = document.createElement("span");
  squash.className = "ci-mascot-squash";
  const dirLayer = document.createElement("span");
  const reactLayer = document.createElement("span");
  dirLayer.className = reactLayer.className = "ci-mascot-layer";
  dirLayer.style.backgroundImage = `url("${directions}")`;
  reactLayer.style.backgroundImage = `url("${reactions}")`;   // always mounted so it is loaded before the first click
  reactLayer.style.opacity = "0";
  squash.append(dirLayer, reactLayer);
  el.append(squash);

  let direction = "center";
  let reaction = null;
  const show = () => {
    dirLayer.style.backgroundPosition = cellPos(DIRECTIONS.indexOf(direction));
    reactLayer.style.backgroundPosition = cellPos(REACTIONS.indexOf(reaction || "blink"));
    dirLayer.style.opacity = reaction ? "0" : "1";
    reactLayer.style.opacity = reaction ? "1" : "0";
  };
  show();

  const cleanups = [];
  if (window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) {
    let sector = -1;
    let pointer = null;
    const aim = () => {
      if (!pointer || !el.isConnected) return;
      const box = el.getBoundingClientRect();
      const dx = pointer.x - (box.left + box.width / 2);
      const dy = pointer.y - (box.top + box.height / 2);
      const deadZone = Math.max(40, box.width / 2);
      let next = direction;
      if (Math.hypot(dx, dy) < deadZone) { sector = -1; next = "center"; }
      else {
        const angle = Math.atan2(dy, dx);
        if (sector === -1 || Math.abs(wrap(angle - sector * SECTOR)) >= SECTOR / 2 + HYSTERESIS) {
          sector = (Math.round(angle / SECTOR) + CLOCKWISE.length) % CLOCKWISE.length;
          next = CLOCKWISE[sector];
        }
      }
      if (next !== direction) { direction = next; show(); }
    };
    const onMove = (e) => { pointer = { x: e.clientX, y: e.clientY }; aim(); };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", aim, { passive: true });
    cleanups.push(() => { window.removeEventListener("pointermove", onMove); window.removeEventListener("scroll", aim); });
  }

  let timers = [];
  const boops = { count: 0, at: 0 };
  const later = (ms, next) => timers.push(setTimeout(() => { reaction = next; show(); }, ms));
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    timers.forEach(clearTimeout); timers = [];
    const now = Date.now();
    boops.count = now - boops.at < 1600 ? boops.count + 1 : 1;
    boops.at = now;
    if (boops.count >= 4) { boops.count = 0; reaction = "dizzy"; show(); later(1100, null); }
    else { reaction = "blink"; show(); later(120, PAYOFFS[(boops.count - 1) % PAYOFFS.length]); later(560, null); }
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) squash.animate?.(SQUASH, { duration: 420, easing: "linear" });
  });
  cleanups.push(() => timers.forEach(clearTimeout));

  return { el, destroy: () => cleanups.forEach((fn) => fn()) };
}

// ---------- "create your own": prompts for any image chat (ChatGPT, Gemini, ...) ----------
// From page-mascot's prompts, using the solid-colour key route because chat UIs cannot return transparency.
export const STYLES = {
  colour: "Cute storybook sticker art: clean bold black outlines with some weight variation, big expressive eyes each with a bright white catchlight, soft pink cheek blush, and warm saturated colours. Give it several tones per colour -- a lighter muzzle or belly, a darker shaded edge, coloured inner ears -- and a textured, tufted silhouette wherever the character has fur or hair, rather than a smooth blob. Charming and playful, full of small appealing details. Not flat, not plain, not minimal. No photorealism, no heavy 3D gloss, no airbrushed gradients.",
  ink: "Black and white pen-and-ink drawing. Confident varied-weight black linework with fine cross-hatching and stippling for shading. NO colour anywhere and no flat grey fills -- every tone comes from the density of the hatching. Big expressive eyes with a white catchlight left as clean paper. Crisp, high contrast, plenty of open white. Charming and characterful, like a children's book illustration.",
  sketch: "Loose graphite pencil sketch. Visible hand-drawn strokes with a slightly rough, searching quality, soft smudged shading, a few construction lines left showing. Warm grey graphite tones only, no flat colour and no hard vector edges. Big expressive eyes with a bright highlight left as clean paper. Warm and handmade. Keep the big-head chibi cartoon proportions and the soft cheek blush exactly as they would be in colour -- the same cute cartoon character, only drawn in pencil. Do NOT make it realistic or detailed.",
  riso: "Two-colour risograph print. Flat spot inks in warm coral red and deep teal ONLY, plus the paper showing through. Visible paper grain, coarse halftone dot texture in the shaded areas, and a slight misregistration offset between the two ink layers. Bold simple shapes, no black outline -- forms are defined by the colour blocks.",
  paper: "Cut-paper collage. The character built entirely from flat torn and cut paper shapes in layered matte colours, with visible paper fibre texture and a soft drop shadow where one piece overlaps another. No drawn outlines at all -- every edge is a cut or torn paper edge. Warm, tactile and handmade.",
  pixel: "16-bit pixel art. Chunky visible square pixels on a strict grid, a small limited palette, hard-edged dithering for shading, a crisp one-pixel dark outline, and absolutely no anti-aliasing or soft edges anywhere. Readable and characterful at a small size, like a Super Nintendo sprite.",
};
const KEY_NAME = { green: "pure bright green (#00FF00)", magenta: "pure magenta (#FF00FF)" };
export const pickKey = (describe) => (/green|lime|emerald|olive/i.test(describe || "") ? "magenta" : "green");
const rules = (key) => `LAYOUT: 3 columns by 3 rows, evenly spaced, a solid flat ${KEY_NAME[key]} background filling the whole cell. Each drawing is head plus upper shoulders, centred in its cell, same character and same head size in all nine cells.

FRAMING: a PORTRAIT BUST. Head, neck and shoulders only. NO arms, NO hands, NO legs, NO lower body. The shoulders are the lowest thing in the cell.

PROPORTIONS: a BIG HEAD chibi that still has a real body. The head is large and dominant, and the shoulders are roughly TWO THIRDS the width of the head -- narrower than the head, but clearly there. Do NOT draw a floating head.

THE RULE THAT MATTERS MOST: draw the BODY ONCE and reuse it. The neck, chest and shoulders must be the EXACT SAME SHAPE in the EXACT SAME POSITION in all nine cells, identical pixels if you can. The body always faces the viewer. Do NOT redraw the body in profile when the head turns. Only the head rotates, on top of an unchanging body.

MARGINS -- this is what goes wrong most often, so follow it literally: each character must sit ENTIRELY INSIDE its own cell with a wide empty gap on all four sides. Draw it at roughly 75% of the cell height, centred, leaving clear empty space above the head AND below the shoulders. The shoulders must STOP WELL SHORT of the bottom edge of the cell -- do not let the body run off the bottom or bleed into the cell underneath. Nothing may touch or cross a cell boundary. Shrink the character equally in every cell if that is what it takes.`;
const tail = (key) => `No text, no labels, no borders, no drop shadows. The background is one flat uniform ${KEY_NAME[key]} covering the entire canvas edge to edge, with no gradient, texture, pattern or checkerboard, and nothing else on it. Square image, at least 1024x1024.`;
const DIRS = `Row 1: up-left, up, up-right. Row 2: left, straight at the viewer, right.
Row 3: down-left, down, down-right.

NO hearts, NO sparkles, NO "zzz", NO spiral eyes -- no floating symbols of any kind.`;

export function directionsPrompt({ describe, style = "colour", fromPhoto = false }) {
  const key = pickKey(describe);
  if (fromPhoto) {
    return `The attached image shows a person or character. Redraw them as a 3x3 grid sprite sheet of NINE HEAD DIRECTIONS, in a completely different style from the attached image.

DO NOT reproduce the photograph: not its realism, not its lighting, not its proportions, not its level of detail. Restyle it completely into a BIG HEAD CHIBI CARTOON -- a head roughly one and a half times the width of the shoulders, very large round friendly eyes far bigger than a real person's, a simplified nose and mouth, thick clean outlines and soft cheek blush. Think children's sticker, not portrait.

Keep ONLY the things that identify them: hair shape and colour, facial hair, the shape and colour of any glasses, skin tone, and the colour of their top${describe ? `. They are ${describe}` : ""}.
Simplify everything else away. ${STYLES[style]}

The face keeps the same calm friendly expression in every cell; only the direction the head is TURNED changes.

${rules(key)}

Turn the whole head clearly, do not just move the eyes.
${DIRS}
${tail(key)}`;
  }
  return `Generate a 3x3 grid sprite sheet of ${describe}. ${STYLES[style]}

This sheet is NINE HEAD DIRECTIONS, not expressions -- the face keeps the same calm expression in every cell and only the direction the head is TURNED changes.

${rules(key)}

Turn the whole head clearly, do not just move the eyes: looking left swings the nose or muzzle left and brings the far ear or cheek into view.
${DIRS}
${tail(key)}`;
}

export function reactionsPrompt({ describe, style = "colour" }) {
  const key = pickKey(describe);
  const same = describe ? `The character is ${describe}. ` : "";
  const look = style !== "colour" ? `Keep the ${style} rendering style of the attached sheet exactly. ` : "";
  return `The attached image is a 3x3 head-direction sprite sheet. Produce the MATCHING EXPRESSIONS sheet for that same character. ${same}${look}Draw it on the same solid ${KEY_NAME[key]} background described below. Copy the character from the attached image exactly: the same colours, the same markings, the same fur or surface detail, the same line weight. Every marking visible in the attached sheet must appear here too. Do not restyle, simplify or redraw it.

NOT head directions. The character faces STRAIGHT AT THE VIEWER in all nine cells, head perfectly straight. The only thing that changes between cells is the FACE, plus one small floating symbol in three of them.

CRITICAL: same character, same art style, same palette, same line weight, same proportions, and EXACTLY THE SAME SIZE AND POSITION IN THE CELL as the attached sheet. The chest and shoulders must be the same drawing, the same width, and the same height off the bottom of the cell as in the attached sheet, identical in all nine cells here. If the two sheets do not line up the character visibly jumps, so match them.

Wide margin on all four sides, nothing touching a cell edge including the floating symbols, and clear empty space below the shoulders.

The nine expressions, left to right, top to bottom:
1. Eyes closed as two upward curved arcs. No symbol.
2. Same closed arc eyes, plus one clearly visible SMALL RED HEART floating in the empty space above the head. The heart must be present.
3. Same closed arc eyes, plus THREE SMALL YELLOW SPARKLE STARS above the head.
4. Eyes wide open and very round, mouth open in a small round O of surprise.
5. Starstruck: both eyes drawn as bright star shapes, big happy smile.
6. Eyes closed arcs, strong pink blush on both cheeks.
7. Eyes closed sleeping curves, plus a small blue "z z z" above the head.
8. Both eyes drawn as spiral swirls, wavy wobbly mouth. Dizzy.
9. Eyes closed arcs, mouth wide open in a big happy grin.

${tail(key)}`;
}

// ---------- turning an uploaded sheet into a web-ready one ----------
const SHEET_SIZE = 720;
const loadImage = (file) => new Promise<any>((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error("That image could not be read."));
  img.src = URL.createObjectURL(file);
});

// Removes a solid green or magenta background (or keeps real transparency), squares and resizes the sheet.
// Returns { blob, url, thumb } — thumb is the centre cell as a small data URL, used as the avatar picture.
export async function prepareSheet(file, { thumb = false } = {}) {
  if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error("Upload a PNG, JPEG or WebP image.");
  if (file.size > 20 * 1024 * 1024) throw new Error("That image is larger than 20 MB.");
  const img = await loadImage(file);
  const ratio = img.width / img.height;
  if (ratio < 0.85 || ratio > 1.18) throw new Error("A sheet must be square: a 3×3 grid of the character.");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SHEET_SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, SHEET_SIZE, SHEET_SIZE);
  URL.revokeObjectURL(img.src);

  const data = ctx.getImageData(0, 0, SHEET_SIZE, SHEET_SIZE);
  const px = data.data;
  // Detect a solid key colour from the four corners (skip if the sheet already has transparency).
  const corner = (x, y) => { const i = (y * SHEET_SIZE + x) * 4; return [px[i], px[i + 1], px[i + 2], px[i + 3]]; };
  const corners = [corner(2, 2), corner(SHEET_SIZE - 3, 2), corner(2, SHEET_SIZE - 3), corner(SHEET_SIZE - 3, SHEET_SIZE - 3)];
  const transparent = corners.every((c) => c[3] < 20);
  if (!transparent) {
    const avg = [0, 1, 2].map((k) => corners.reduce((s, c) => s + c[k], 0) / 4);
    const spread = Math.max(...avg) - Math.min(...avg);
    const uniform = corners.every((c) => Math.hypot(c[0] - avg[0], c[1] - avg[1], c[2] - avg[2]) < 40);
    if (!uniform || spread < 100) {
      throw new Error("The background must be transparent or one solid bright green/magenta. Use the prompts above, which ask for that.");
    }
    const LOW = 60, HIGH = 140;   // colour distance: fully removed below LOW, untouched above HIGH, soft edge between
    for (let i = 0; i < px.length; i += 4) {
      const d = Math.hypot(px[i] - avg[0], px[i + 1] - avg[1], px[i + 2] - avg[2]);
      if (d < HIGH) {
        const a = d <= LOW ? 0 : (d - LOW) / (HIGH - LOW);
        px[i + 3] = Math.round(px[i + 3] * a);
        // De-spill: pull the key colour out of the soft edge so no green halo remains.
        if (a > 0 && a < 1) for (let k = 0; k < 3; k++) if (avg[k] > 200) px[i + k] = Math.round(px[i + k] * (0.55 + 0.45 * a));
      }
    }
    ctx.putImageData(data, 0, 0);
  }

  const blob = await new Promise<any>((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
  if (!blob || blob.type !== "image/webp") throw new Error("Your browser could not encode the image. Try Chrome, Edge or Firefox.");
  if (blob.size > 1.8 * 1024 * 1024) throw new Error("That sheet is too detailed. Try a simpler image.");
  const out: { blob: Blob; url: string; thumb?: string } = { blob, url: URL.createObjectURL(blob) };
  if (thumb) {
    const t = document.createElement("canvas");
    t.width = t.height = 192;
    const cell = SHEET_SIZE / 3;
    t.getContext("2d").drawImage(canvas, cell, cell, cell, cell, 0, 0, 192, 192);
    out.thumb = t.toDataURL("image/webp", 0.85);
    if (!out.thumb.startsWith("data:image/webp")) out.thumb = t.toDataURL("image/png");
  }
  return out;
}
