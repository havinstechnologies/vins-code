// Cartoon avatars generated locally (no third-party service, nothing is sent anywhere).
// A learner's look = defaults picked from their uid + any choices they saved in the avatar editor.
// The same uid + choices always draws the same face, on every page and device.

import { MASCOT_IDS, CUSTOM, isMascotSheetURL, mascotThumbURL } from "./mascot.js";

export const SKINS = ["#ffe0bd", "#ffd1a4", "#f1c27d", "#e0ac69", "#c68642", "#a8693a", "#8d5524", "#5c3a21"];
export const HAIR_COLORS = ["#1c1410", "#3b2416", "#6b4226", "#a0612b", "#d9a441", "#f0d58c", "#9ca3af", "#7c3aed", "#ef4444", "#22d3ee"];
export const BGS = ["#22d3ee", "#53e69d", "#a78bfa", "#ffb000", "#f472b6", "#ff7a45", "#60a5fa", "#34d399", "#facc15", "#94a3b8"];
export const SHIRTS = ["#1e293b", "#7c3aed", "#0ea5e9", "#16a34a", "#db2777", "#ea580c", "#475569", "#0891b2", "#b91c1c", "#f5f5f4"];

const INK = "#1f1300", LIP = "#7a2e1f";

const HAIRSTYLES = [
  { name: "Short", draw: (c) => `<path d="M16 30c0-11 7-18 16-18s16 7 16 18c-3-6-8-9-16-9s-13 3-16 9z" fill="${c}"/>` },
  { name: "Long", draw: (c) => `<path d="M14 34c-1-14 7-22 18-22s19 8 18 22c-2 6-1 14-3 18h-4V30c-4-4-8-6-11-6s-7 2-11 6v22h-4c-2-4-1-12-3-18z" fill="${c}"/>` },
  { name: "Bun", draw: (c) => `<circle cx="32" cy="10" r="6" fill="${c}"/><path d="M16 30c0-11 7-18 16-18s16 7 16 18c-4-5-9-8-16-8s-12 3-16 8z" fill="${c}"/>` },
  { name: "Spiky", draw: (c) => `<path d="M16 28l3-10 4 5 3-9 4 7 4-8 3 8 4-6 2 9 3-2c0 2 0 4-1 6-3-5-9-8-17-8s-13 3-16 8z" fill="${c}"/>` },
  { name: "Curly", draw: (c) => `<g fill="${c}"><circle cx="20" cy="22" r="6"/><circle cx="27" cy="16" r="6"/><circle cx="35" cy="15" r="6"/><circle cx="42" cy="20" r="6"/><circle cx="46" cy="27" r="4"/><circle cx="17" cy="28" r="4"/></g>` },
  { name: "Buzz", draw: (c) => `<path d="M17 26c2-8 8-12 15-12s13 4 15 12c-5-3-10-4-15-4s-10 1-15 4z" fill="${c}" opacity=".9"/>` },
  { name: "Side part", draw: (c) => `<path d="M15 32c0-12 7-20 17-20 9 0 17 7 17 16-6 0-12-3-15-8-2 6-9 10-19 12z" fill="${c}"/>` },
  { name: "Bald", draw: () => `<path d="M24 20q4-2 8-2" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none" stroke-linecap="round"/>` },
  { name: "Mohawk", draw: (c) => `<path d="M28 24l1-14 3 3 3-3 1 14c-1-1-3-2-4-2s-3 1-4 2z" fill="${c}"/>` },
  { name: "Ponytail", draw: (c) => `<path d="M46 22c6 2 8 9 5 17-1-6-3-9-6-11z" fill="${c}"/><path d="M16 30c0-11 7-18 16-18s16 7 16 18c-3-6-8-9-16-9s-13 3-16 9z" fill="${c}"/>` },
];

const EYES = [
  { name: "Bright", draw: () => `<circle cx="26" cy="34" r="2.4" fill="${INK}"/><circle cx="38" cy="34" r="2.4" fill="${INK}"/><circle cx="26.8" cy="33.2" r=".8" fill="#fff"/><circle cx="38.8" cy="33.2" r=".8" fill="#fff"/>` },
  { name: "Happy", draw: () => `<path d="M23 35q3-3 6 0M35 35q3-3 6 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>` },
  { name: "Wink", draw: () => `<circle cx="26" cy="34" r="2.4" fill="${INK}"/><path d="M35 34.5q3-2.5 6 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>` },
  { name: "Tall", draw: () => `<ellipse cx="26" cy="34" rx="2" ry="2.9" fill="${INK}"/><ellipse cx="38" cy="34" rx="2" ry="2.9" fill="${INK}"/><circle cx="26.6" cy="32.9" r=".7" fill="#fff"/><circle cx="38.6" cy="32.9" r=".7" fill="#fff"/>` },
  { name: "Sleepy", draw: () => `<path d="M23 35.5q3 1.6 6 0M35 35.5q3 1.6 6 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>` },
  { name: "Wide", draw: () => `<circle cx="26" cy="34" r="3.6" fill="#fff" stroke="${INK}" stroke-width="1"/><circle cx="38" cy="34" r="3.6" fill="#fff" stroke="${INK}" stroke-width="1"/><circle cx="26" cy="34" r="1.6" fill="${INK}"/><circle cx="38" cy="34" r="1.6" fill="${INK}"/>` },
  { name: "Hearts", draw: () => `<path d="M26 37.2l-3-3a1.8 1.8 0 0 1 3-2.1 1.8 1.8 0 0 1 3 2.1z" fill="#ef4444"/><path d="M38 37.2l-3-3a1.8 1.8 0 0 1 3-2.1 1.8 1.8 0 0 1 3 2.1z" fill="#ef4444"/>` },
  { name: "Stars", draw: () => `<path d="M26 30.6l1 2.4 2.5.2-1.9 1.6.6 2.5-2.2-1.4-2.2 1.4.6-2.5-1.9-1.6 2.5-.2z" fill="#facc15" stroke="#b45309" stroke-width=".5"/><path d="M38 30.6l1 2.4 2.5.2-1.9 1.6.6 2.5-2.2-1.4-2.2 1.4.6-2.5-1.9-1.6 2.5-.2z" fill="#facc15" stroke="#b45309" stroke-width=".5"/>` },
  { name: "Focused", draw: () => `<path d="M23.4 33.4h5.2v1.2a2.6 2.6 0 0 1-5.2 0zM35.4 33.4h5.2v1.2a2.6 2.6 0 0 1-5.2 0z" fill="${INK}"/>` },
  { name: "Laughing", draw: () => `<path d="M23.5 32l4.5 2.4-4.5 2.4M40.5 32l-4.5 2.4 4.5 2.4" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` },
];

const MOUTHS = [
  { name: "Smile", draw: () => `<path d="M27 42q5 4 10 0" stroke="${LIP}" stroke-width="2" fill="none" stroke-linecap="round"/>` },
  { name: "Grin", draw: () => `<path d="M26 41h12q-1 6-6 6t-6-6z" fill="${LIP}"/><path d="M28 41h8v1.6h-8z" fill="#fff"/>` },
  { name: "Oh", draw: () => `<ellipse cx="32" cy="43" rx="2.6" ry="3" fill="${LIP}"/>` },
  { name: "Smirk", draw: () => `<path d="M28 43q4 2 8-1.6" stroke="${LIP}" stroke-width="2" fill="none" stroke-linecap="round"/>` },
  { name: "Tongue", draw: () => `<path d="M27 41.5q5 4 10 0" stroke="${LIP}" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M30.4 43h3.2v2.2a1.6 1.6 0 0 1-3.2 0z" fill="#f472b6"/>` },
  { name: "Frown", draw: () => `<path d="M27 45q5-4 10 0" stroke="${LIP}" stroke-width="2" fill="none" stroke-linecap="round"/>` },
  { name: "Flat", draw: () => `<path d="M28 43.5h8" stroke="${LIP}" stroke-width="2" stroke-linecap="round"/>` },
  { name: "Laugh", draw: () => `<path d="M25.5 40.5h13q-1 8-6.5 8t-6.5-8z" fill="${LIP}"/><path d="M27 40.5h10v1.6H27z" fill="#fff"/><path d="M29 46q3-2.6 6 0q-1 2.4-3 2.4T29 46z" fill="#f472b6"/>` },
  { name: "Cat", draw: () => `<path d="M27 42q2.5 2.4 5 0q2.5 2.4 5 0" stroke="${LIP}" stroke-width="2" fill="none" stroke-linecap="round"/>` },
  { name: "Nervous", draw: () => `<rect x="26.5" y="41" width="11" height="4.4" rx="2" fill="#fff" stroke="${LIP}" stroke-width="1.2"/><path d="M30.2 41v4.4M33.8 41v4.4" stroke="${LIP}" stroke-width=".9"/>` },
];

const BROWS = [
  { name: "None", draw: () => "" },
  { name: "Soft", draw: (c) => `<path d="M23 29.5q3-1.5 6 0M35 29.5q3-1.5 6 0" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` },
  { name: "Raised", draw: (c) => `<path d="M23 28q3-2.6 6-.6M35 27.4q3-2 6 .6" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` },
  { name: "Angry", draw: (c) => `<path d="M23 28.4l6 2.2M41 28.4l-6 2.2" stroke="${c}" stroke-width="2" stroke-linecap="round"/>` },
  { name: "Worried", draw: (c) => `<path d="M23 30.4l6-2.2M41 30.4l-6-2.2" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>` },
];

const ACCESSORIES = [
  { name: "None", draw: () => "" },
  { name: "Glasses", draw: () => `<g fill="none" stroke="#111827" stroke-width="1.4"><circle cx="26" cy="34" r="4.4"/><circle cx="38" cy="34" r="4.4"/><path d="M30.4 34h3.2M21.6 33.4l-4-1.4M42.4 33.4l4-1.4"/></g>` },
  { name: "Shades", draw: () => `<path d="M20.5 31h10.5v3.4a4.2 4.2 0 0 1-4.2 4.2h-2.1a4.2 4.2 0 0 1-4.2-4.2zM33 31h10.5v3.4a4.2 4.2 0 0 1-4.2 4.2h-2.1a4.2 4.2 0 0 1-4.2-4.2z" fill="#0f172a"/><path d="M31 32.2h2" stroke="#0f172a" stroke-width="1.6"/><path d="M22.5 32.4l3 0" stroke="#fff" stroke-opacity=".5" stroke-width="1"/>` },
  { name: "Headphones", draw: () => `<path d="M15 33a17 17 0 0 1 34 0" fill="none" stroke="#111827" stroke-width="3"/><rect x="12" y="30" width="6" height="10" rx="3" fill="#ef4444"/><rect x="46" y="30" width="6" height="10" rx="3" fill="#ef4444"/>` },
  { name: "Party hat", draw: () => `<path d="M32 2l7 16H25z" fill="#f472b6"/><path d="M28.6 10h6.8M27 14h10" stroke="#facc15" stroke-width="1.6"/><circle cx="32" cy="2.6" r="2" fill="#facc15"/>` },
];

// Quick looks for the editor: each sets eyes + mouth + brows together.
export const EXPRESSIONS = [
  { name: "Happy", eyes: 0, mouth: 0, brows: 1 },
  { name: "Laughing", eyes: 9, mouth: 7, brows: 1 },
  { name: "Wink", eyes: 2, mouth: 4, brows: 1 },
  { name: "Joyful", eyes: 1, mouth: 1, brows: 2 },
  { name: "Surprised", eyes: 5, mouth: 2, brows: 2 },
  { name: "In love", eyes: 6, mouth: 0, brows: 1 },
  { name: "Starstruck", eyes: 7, mouth: 1, brows: 2 },
  { name: "Cheeky", eyes: 3, mouth: 8, brows: 1 },
  { name: "Cool", eyes: 8, mouth: 3, brows: 1 },
  { name: "Sleepy", eyes: 4, mouth: 6, brows: 0 },
  { name: "Determined", eyes: 8, mouth: 6, brows: 3 },
  { name: "Nervous", eyes: 5, mouth: 9, brows: 4 },
  { name: "Sad", eyes: 3, mouth: 5, brows: 4 },
  { name: "Grumpy", eyes: 0, mouth: 5, brows: 3 },
];

// Every editable part: key, label and how many choices it has.
export const PARTS = [
  { key: "skin", label: "Skin", count: SKINS.length, swatch: SKINS },
  { key: "hairStyle", label: "Hair", count: HAIRSTYLES.length, names: HAIRSTYLES.map((x) => x.name) },
  { key: "hairColor", label: "Hair colour", count: HAIR_COLORS.length, swatch: HAIR_COLORS },
  { key: "eyes", label: "Eyes", count: EYES.length, names: EYES.map((x) => x.name) },
  { key: "brows", label: "Eyebrows", count: BROWS.length, names: BROWS.map((x) => x.name) },
  { key: "mouth", label: "Mouth", count: MOUTHS.length, names: MOUTHS.map((x) => x.name) },
  { key: "accessory", label: "Extras", count: ACCESSORIES.length, names: ACCESSORIES.map((x) => x.name) },
  { key: "blush", label: "Blush", count: 2, names: ["Off", "On"] },
  { key: "shirt", label: "Shirt", count: SHIRTS.length, swatch: SHIRTS },
  { key: "bg", label: "Background", count: BGS.length, swatch: BGS },
];
export const PART_KEYS = PARTS.map((p) => p.key);

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => { let x = hash(seed) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; };

// Default look for a uid: every part, including the expression, is picked from the uid,
// so different learners get different faces and expressions.
export function defaultConfig(seed) {
  const r = rng(seed || "codeinit");
  const out = {};
  for (const p of PARTS) out[p.key] = Math.floor(r() * p.count);
  const ex = EXPRESSIONS[Math.floor(r() * EXPRESSIONS.length)];
  Object.assign(out, { eyes: ex.eyes, mouth: ex.mouth, brows: ex.brows });
  if (r() < 0.65) out.accessory = 0;           // most people without extras
  return out;
}

export const PHOTO_MAX = 140000;   // characters of the stored data URL (about 100 KB)
export const isPhotoData = (v) => typeof v === "string" && v.length <= PHOTO_MAX && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(v);

// Keep only known parts with valid indexes, plus the optional uploaded photo, the optional mascot,
// and which one to show (0 cartoon, 1 photo, 2 mascot).
export function cleanConfig(cfg) {
  const out = {};
  if (!cfg || typeof cfg !== "object") return out;
  for (const p of PARTS) {
    const v = cfg[p.key];
    if (Number.isInteger(v) && v >= 0 && v < p.count) out[p.key] = v;
  }
  if (isPhotoData(cfg.photo)) out.photo = cfg.photo;
  if (MASCOT_IDS.has(cfg.mascot) || cfg.mascot === CUSTOM) out.mascot = cfg.mascot;
  if (isMascotSheetURL(cfg.mascotDir)) out.mascotDir = cfg.mascotDir;
  if (isMascotSheetURL(cfg.mascotReact)) out.mascotReact = cfg.mascotReact;
  if (isPhotoData(cfg.mascotThumb)) out.mascotThumb = cfg.mascotThumb;
  if (cfg.show === 0 || cfg.show === 1 || cfg.show === 2) out.show = cfg.show;
  return out;
}

// Still picture of a mascot (its front-facing cell), or null.
export function mascotStill(config) {
  if (!config || config.show !== 2) return null;
  if (MASCOT_IDS.has(config.mascot)) return mascotThumbURL(config.mascot);
  if (config.mascot === CUSTOM && isPhotoData(config.mascotThumb)) return config.mascotThumb;
  return null;
}

// What to display: the mascot or uploaded photo (when chosen), else the account photo (if nothing saved), else the cartoon.
export function avatarSrc(seed, config, accountPhotoURL) {
  const still = mascotStill(config);
  if (still) return still;
  if (config && config.show === 1 && isPhotoData(config.photo)) return config.photo;
  if (!config && accountPhotoURL && /^https:\/\//.test(accountPhotoURL)) return accountPhotoURL;
  return cartoonAvatarURL(seed, config);
}

export function cartoonAvatarSVG(seed, config) {
  const c = { ...defaultConfig(seed), ...cleanConfig(config) };
  const skin = SKINS[c.skin], hair = HAIR_COLORS[c.hairColor], bg = BGS[c.bg], shirt = SHIRTS[c.shirt];
  const id = `g${hash(`${seed}|${JSON.stringify(c)}`).toString(36)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-hidden="true">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${bg}" stop-opacity=".6"/></linearGradient>
  <clipPath id="${id}c"><circle cx="32" cy="32" r="32"/></clipPath></defs>
  <g clip-path="url(#${id}c)">
    <rect width="64" height="64" fill="url(#${id})"/>
    <path d="M10 64c2-10 11-15 22-15s20 5 22 15z" fill="${shirt}"/>
    <rect x="28" y="44" width="8" height="8" rx="3" fill="${skin}"/>
    <circle cx="17" cy="35" r="3.2" fill="${skin}"/><circle cx="47" cy="35" r="3.2" fill="${skin}"/>
    <circle cx="32" cy="33" r="15" fill="${skin}"/>
    ${HAIRSTYLES[c.hairStyle].draw(hair)}
    ${BROWS[c.brows].draw(c.hairStyle === 7 ? "#5b4636" : hair)}
    ${EYES[c.eyes].draw()}
    ${c.blush ? `<circle cx="22" cy="39" r="2.2" fill="#ff7a8a" opacity=".45"/><circle cx="42" cy="39" r="2.2" fill="#ff7a8a" opacity=".45"/>` : ""}
    ${MOUTHS[c.mouth].draw()}
    ${ACCESSORIES[c.accessory].draw()}
  </g></svg>`;
}

export const cartoonAvatarURL = (seed, config) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cartoonAvatarSVG(seed, config))}`;

// An <img> for a learner. A saved cartoon wins; otherwise their photo; otherwise their default cartoon.
export function avatarImg({ seed, config, photoURL, name = "", size = 40, className = "" }) {
  const img = document.createElement("img");
  img.className = `ci-avatar ${className}`.trim();
  img.width = size; img.height = size;
  img.alt = name ? `${name}'s profile picture` : "Profile picture";
  img.decoding = "async";
  img.referrerPolicy = "no-referrer";
  const cartoon = cartoonAvatarURL(seed, config);
  img.src = avatarSrc(seed, config, photoURL);
  img.addEventListener("error", () => { if (img.src !== cartoon) img.src = cartoon; }, { once: true });
  return img;
}
