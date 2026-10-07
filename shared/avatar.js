// Cartoon avatars generated locally (no third-party service, nothing is sent anywhere).
// The same seed (the account's uid) always gives the same face, so a learner looks the same
// on every page and every device.

const SKIN = ["#ffdbb4", "#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffcd94"];
const HAIR = ["#2b1b12", "#4a2f1d", "#7a4b2a", "#b5651d", "#e6b35a", "#1f2937", "#8b5cf6", "#ef4444"];
const BG = ["#22d3ee", "#53e69d", "#a78bfa", "#ffb000", "#f472b6", "#ff7a45", "#60a5fa", "#34d399"];
const SHIRT = ["#1e293b", "#7c3aed", "#0ea5e9", "#16a34a", "#db2777", "#ea580c", "#475569", "#0891b2"];

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => { let x = hash(seed) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; };
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

const HAIRSTYLES = [
  (c) => `<path d="M16 30c0-11 7-18 16-18s16 7 16 18c-3-6-8-9-16-9s-13 3-16 9z" fill="${c}"/>`,                                  // short
  (c) => `<path d="M14 34c-1-14 7-22 18-22s19 8 18 22c-2 6-1 14-3 18h-4V30c-4-4-8-6-11-6s-7 2-11 6v22h-4c-2-4-1-12-3-18z" fill="${c}"/>`, // long
  (c) => `<circle cx="32" cy="10" r="6" fill="${c}"/><path d="M16 30c0-11 7-18 16-18s16 7 16 18c-4-5-9-8-16-8s-12 3-16 8z" fill="${c}"/>`, // bun
  (c) => `<path d="M16 28l3-10 4 5 3-9 4 7 4-8 3 8 4-6 2 9 3-2c0 2 0 4-1 6-3-5-9-8-17-8s-13 3-16 8z" fill="${c}"/>`,               // spiky
  (c) => `<g fill="${c}"><circle cx="20" cy="22" r="6"/><circle cx="27" cy="16" r="6"/><circle cx="35" cy="15" r="6"/><circle cx="42" cy="20" r="6"/><circle cx="46" cy="27" r="4"/><circle cx="17" cy="28" r="4"/></g>`, // curly
  (c) => `<path d="M17 26c2-8 8-12 15-12s13 4 15 12c-5-3-10-4-15-4s-10 1-15 4z" fill="${c}" opacity=".9"/>`,                         // buzz
  (c) => `<path d="M15 32c0-12 7-20 17-20 9 0 17 7 17 16-6 0-12-3-15-8-2 6-9 10-19 12z" fill="${c}"/>`,                               // side part
];
const EYES = [
  `<circle cx="26" cy="34" r="2.4" fill="#1f1300"/><circle cx="38" cy="34" r="2.4" fill="#1f1300"/><circle cx="26.8" cy="33.2" r=".8" fill="#fff"/><circle cx="38.8" cy="33.2" r=".8" fill="#fff"/>`,
  `<path d="M23 35q3-3 6 0M35 35q3-3 6 0" stroke="#1f1300" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  `<circle cx="26" cy="34" r="2.4" fill="#1f1300"/><path d="M35 34.5q3-2.5 6 0" stroke="#1f1300" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  `<ellipse cx="26" cy="34" rx="2" ry="2.8" fill="#1f1300"/><ellipse cx="38" cy="34" rx="2" ry="2.8" fill="#1f1300"/>`,
];
const MOUTHS = [
  `<path d="M27 42q5 4 10 0" stroke="#7a2e1f" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  `<path d="M26 41h12q-1 6-6 6t-6-6z" fill="#7a2e1f"/><path d="M28 41h8v1.6h-8z" fill="#fff"/>`,
  `<ellipse cx="32" cy="43" rx="3" ry="2.4" fill="#7a2e1f"/>`,
  `<path d="M28 43q4 2 8-1" stroke="#7a2e1f" stroke-width="2" fill="none" stroke-linecap="round"/>`,
];

export function cartoonAvatarSVG(seed) {
  const r = rng(seed || "codeinit");
  const skin = pick(r, SKIN), hair = pick(r, HAIR), bg = pick(r, BG), shirt = pick(r, SHIRT);
  const style = pick(r, HAIRSTYLES), eyes = pick(r, EYES), mouth = pick(r, MOUTHS);
  const glasses = r() < 0.25, blush = r() < 0.6, brows = r() < 0.7;
  const id = `g${hash(seed).toString(36)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-hidden="true">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${bg}" stop-opacity=".6"/></linearGradient>
  <clipPath id="${id}c"><circle cx="32" cy="32" r="32"/></clipPath></defs>
  <g clip-path="url(#${id}c)">
    <rect width="64" height="64" fill="url(#${id})"/>
    <path d="M10 64c2-10 11-15 22-15s20 5 22 15z" fill="${shirt}"/>
    <rect x="28" y="44" width="8" height="8" rx="3" fill="${skin}"/>
    <circle cx="17" cy="35" r="3.2" fill="${skin}"/><circle cx="47" cy="35" r="3.2" fill="${skin}"/>
    <circle cx="32" cy="33" r="15" fill="${skin}"/>
    ${style(hair)}
    ${brows ? `<path d="M23 29.5q3-1.5 6 0M35 29.5q3-1.5 6 0" stroke="${hair}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` : ""}
    ${eyes}
    ${glasses ? `<g fill="none" stroke="#111827" stroke-width="1.4"><circle cx="26" cy="34" r="4.4"/><circle cx="38" cy="34" r="4.4"/><path d="M30.4 34h3.2"/></g>` : ""}
    ${blush ? `<circle cx="22" cy="39" r="2.2" fill="#ff7a8a" opacity=".45"/><circle cx="42" cy="39" r="2.2" fill="#ff7a8a" opacity=".45"/>` : ""}
    ${mouth}
  </g></svg>`;
}

export const cartoonAvatarURL = (seed) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cartoonAvatarSVG(seed))}`;

// An <img> for a learner: their photo when they have one, otherwise their cartoon.
export function avatarImg({ seed, photoURL, name = "", size = 40, className = "" }) {
  const img = document.createElement("img");
  img.className = `ci-avatar ${className}`.trim();
  img.width = size; img.height = size;
  img.alt = name ? `${name}'s profile picture` : "Profile picture";
  img.decoding = "async";
  img.referrerPolicy = "no-referrer";
  const fallback = cartoonAvatarURL(seed);
  img.src = photoURL && /^https:\/\//.test(photoURL) ? photoURL : fallback;
  img.addEventListener("error", () => { if (img.src !== fallback) img.src = fallback; }, { once: true });
  return img;
}
