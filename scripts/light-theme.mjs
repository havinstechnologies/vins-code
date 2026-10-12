// Generates dashboard/theme-light.css from the dark stylesheets.
// Every colour declaration is copied under html[data-theme="light"] with a colour remapped by its role:
//   backgrounds  -> warm paper surfaces (raised dark cards become whiter cards, preserving elevation)
//   text         -> dark ink with readable contrast; accent text is deepened so it passes on white
//   borders      -> soft warm greys; white overlays become dark overlays
//   shadows      -> light warm shadows
// Opaque accent fills (orange buttons, badges) are kept, along with the dark text that sits on them.
// Run: npm run theme:light   (re-run after editing base.css, dashboard.css or assets/ui.css)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCES = ["dashboard/base.css", "dashboard/dashboard.css", "assets/ui.css"];
const OUT = "dashboard/theme-light.css";
const SCOPE = 'html[data-theme="light"]';

// ---------- colour helpers ----------
const NAMED = { white: [255, 255, 255, 1], black: [0, 0, 0, 1] };
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|\b(?:white|black)\b/g;

function parseColor(text) {
  const t = text.toLowerCase();
  if (NAMED[t]) return [...NAMED[t]];
  if (t[0] === "#") {
    let h = t.slice(1);
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
  }
  const parts = t.slice(t.indexOf("(") + 1, -1).split(/[\s,/]+/).filter(Boolean);
  const num = (v, max) => (v.endsWith("%") ? (parseFloat(v) / 100) * max : parseFloat(v));
  if (t.startsWith("rgb")) return [num(parts[0], 255), num(parts[1], 255), num(parts[2], 255), parts[3] ? num(parts[3], 1) : 1];
  if (t.startsWith("hsl")) {
    if (parts.some((p) => p.includes("var") || p.includes("calc"))) return null;
    const [r, g, b] = hslToRgb(parseFloat(parts[0]) / 360, num(parts[1], 1), num(parts[2], 1));
    return [r, g, b, parts[3] ? num(parts[3], 1) : 1];
  }
  return null;
}
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToRgb(h, s, l) {
  if (!s) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return 255 * (t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p); };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const fmt = ([r, g, b, a]) => {
  const [R, G, B] = [r, g, b].map((v) => Math.round(clamp(v, 0, 255)));
  if (a >= 0.999) return `#${[R, G, B].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  return `rgba(${R},${G},${B},${+clamp(a).toFixed(3)})`;
};
const chroma = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b);
const isAccent = (c) => { const l = rgbToHsl(c[0], c[1], c[2])[2]; return chroma(c) >= 40 && l > 0.2 && l < 0.92; };
const withL = (c, l, sScale = 1) => { const [h, s] = rgbToHsl(c[0], c[1], c[2]); return [...hslToRgb(h, clamp(s * sScale), clamp(l)), c[3]]; };
const lightness = (c) => rgbToHsl(c[0], c[1], c[2])[2];

// role: bg | text | border | shadow
function mapColor(c, role) {
  const [r, g, b, a] = c;
  const L = lightness(c);
  const translucent = a < 0.999;
  if (role === "shadow") {
    if (isAccent(c)) return [r, g, b, a * 0.55];
    return [70, 45, 25, clamp(a * 0.22, 0, 0.22)];
  }
  if (isAccent(c)) {
    if (role === "text") return withL(c, Math.min(L, 0.4), 1);
    if (role === "border") return translucent ? [r, g, b, clamp(a * 1.5)] : withL(c, Math.min(L, 0.55));
    return translucent ? [r, g, b, clamp(a * 0.9)] : c; // accent fills stay vivid
  }
  // Neutral (or very dark tinted) colours.
  if (translucent) {
    // White overlays raise surfaces on dark; on light the equivalent is a faint warm-dark overlay.
    if (L > 0.5) return [60, 38, 20, clamp(a * (role === "border" ? 1.25 : 0.9), 0, 0.5)];
    // Dark overlays (glass headers, scrims) become light glass.
    return role === "text" ? [40, 28, 18, a] : [255, 251, 246, a];
  }
  if (role === "text" && !translucent && L < 0.16) return c; // dark text only sits on bright accent fills: keep it
  if (role === "text") return withL(c, 0.1 + (1 - L) * 0.55, 0.6);
  if (role === "border") return withL(c, clamp(1 - L * 0.9, 0.78, 0.93), 0.5);
  // Light opaque neutral fills are "selected chip" surfaces that carry dark text: keep them.
  if (L > 0.75) return c;
  // Backgrounds: dark page (L≈.03) -> paper .955, raised cards (L .05–.1) -> brighter, up to white.
  if (L < 0.14) return withL(c, clamp(0.955 + (L - 0.03) * 1.1, 0.94, 1), 0.45);
  return withL(c, clamp(1 - L * 0.9, 0.12, 0.96), 0.5);
}

const mapValue = (value, role) => {
  let out = value.replace(COLOR_RE, (m) => {
    const c = parseColor(m);
    return c ? fmt(mapColor(c, role)) : m;
  });
  if (role === "text") {
    // Accent variables (--c etc.) are bright pastels tuned for dark cards: deepen them for white cards.
    out = out.replace(/color-mix\(in srgb, (var\(--[\w-]+\)) (\d+)%/g, (m, v, pct) => `color-mix(in srgb, ${v} ${Math.min(Number(pct), 55)}%`);
    if (!out.includes("color-mix")) out = out.replace(/var\(--(c|accent|tone)\)/g, "color-mix(in srgb, var(--$1) 60%, #24170d)");
  }
  return out;
};

// ---------- property roles ----------
const TEXT_PROPS = new Set(["color", "-webkit-text-fill-color", "caret-color", "fill", "stroke", "text-decoration-color", "column-rule-color", "accent-color"]);
const BG_PROPS = new Set(["background", "background-color", "background-image"]);
const SHADOW_PROPS = new Set(["box-shadow", "text-shadow", "filter"]);
const roleFor = (prop, value) => {
  if (TEXT_PROPS.has(prop)) return "text";
  if (BG_PROPS.has(prop)) return "bg";
  if (SHADOW_PROPS.has(prop)) return "shadow";
  if (/border|outline/.test(prop)) return "border";
  if (prop === "scrollbar-color") return "border";
  if (prop.startsWith("--")) {
    if (/ink|surface|bg|panel|card/.test(prop)) return "bg";
    if (/cream|muted|text|fg/.test(prop)) return "text";
    if (/line|border/.test(prop)) return "border";
    const c = value.match(COLOR_RE)?.[0];
    const parsed = c && parseColor(c);
    return parsed && !isAccent(parsed) && lightness(parsed) > 0.5 ? "text" : "bg";
  }
  return null;
};

// ---------- tiny CSS parser (rules, @media/@supports nesting; skips @keyframes/@font-face) ----------
function stripComments(css) { return css.replace(/\/\*[\s\S]*?\*\//g, ""); }
function parseBlocks(css) {
  const out = [];
  let i = 0;
  const readUntil = (chars) => {
    let s = "", quote = null, depth = 0;
    while (i < css.length) {
      const ch = css[i];
      if (quote) { s += ch; if (ch === quote && css[i - 1] !== "\\") quote = null; i++; continue; }
      if (ch === '"' || ch === "'") { quote = ch; s += ch; i++; continue; }
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (depth === 0 && chars.includes(ch)) return s;
      s += ch; i++;
    }
    return s;
  };
  const parseList = () => {
    const items = [];
    while (i < css.length) {
      const prelude = readUntil("{};").trim();
      const ch = css[i];
      if (ch === "}") { i++; return items; }
      if (ch === ";") { i++; continue; }
      if (ch !== "{") break;
      i++;
      if (/^@(media|supports|container|layer)\b/.test(prelude)) items.push({ at: prelude, children: parseList() });
      else if (prelude.startsWith("@")) { skipBlock(); }
      else {
        let body = "", depth = 1, quote = null;
        while (i < css.length && depth) {
          const c = css[i++];
          if (quote) { if (c === quote) quote = null; }
          else if (c === '"' || c === "'") quote = c;
          else if (c === "{") depth++;
          else if (c === "}") { depth--; if (!depth) break; }
          body += c;
        }
        items.push({ selector: prelude, body });
      }
    }
    return items;
  };
  const skipBlock = () => { let depth = 1; while (i < css.length && depth) { const c = css[i++]; if (c === "{") depth++; else if (c === "}") depth--; } };
  out.push(...parseList());
  return out;
}
function splitTop(text, sep) {
  const parts = []; let depth = 0, cur = "", quote = null;
  for (const ch of text) {
    if (quote) { cur += ch; if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if ("([".includes(ch)) depth++;
    if (")]".includes(ch)) depth--;
    if (ch === sep && depth === 0) { parts.push(cur); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

const scopeSelector = (sel) => splitTop(sel, ",").map((s) => {
  s = s.trim();
  if (s.includes('data-theme="light"')) return null;
  if (s.startsWith(":root")) return SCOPE + s.slice(5);
  if (/^html(?![-\w])/.test(s)) return SCOPE + s.slice(4);
  return `${SCOPE} ${s}`;
}).filter(Boolean).join(",\n");

function convertRule({ selector, body }) {
  if (selector.includes('data-theme="light"')) return "";
  const decls = splitTop(body, ";").map((d) => {
    const idx = d.indexOf(":");
    if (idx < 0) return null;
    return { prop: d.slice(0, idx).trim().toLowerCase(), value: d.slice(idx + 1).trim() };
  }).filter(Boolean);
  // Rules that paint an opaque accent fill keep their (usually dark) text colour.
  const onAccent = decls.some((d) => BG_PROPS.has(d.prop) && (d.value.match(COLOR_RE) || []).some((m) => {
    const c = parseColor(m); return c && c[3] > 0.6 && isAccent(c);
  }));
  const out = [];
  for (const { prop, value } of decls) {
    if (!value.match(COLOR_RE) && !(TEXT_PROPS.has(prop) && /var\(--(c|accent|tone)\)/.test(value))) continue;
    const role = roleFor(prop, value);
    if (!role) continue;
    if (role === "text" && onAccent && !prop.startsWith("--")) continue;
    // Accent identity variables (--c, --h ...) are mixed into many colours: keep them as designed.
    const themed = !prop.startsWith("--") || /ink|surface|bg|panel|card|cream|muted|text|fg|line|border/.test(prop);
    // Always re-emit (even unchanged) so the scoped copy keeps the original cascade order between rules.
    out.push(`  ${prop}: ${themed ? mapValue(value, role) : value};`);
  }
  // The "background" shorthand resets background-clip, which breaks gradient text: re-apply it.
  if (out.some((line) => line.startsWith("  background:"))) {
    for (const d of decls) if (/^(-webkit-)?background-clip$/.test(d.prop)) out.push(`  ${d.prop}: ${d.value};`);
  }
  if (!out.length) return "";
  const scoped = scopeSelector(selector);
  return scoped ? `${scoped} {\n${out.join("\n")}\n}\n` : "";
}

function convert(items) {
  let css = "";
  for (const item of items) {
    if (item.at) { const inner = convert(item.children); if (inner) css += `${item.at} {\n${inner}}\n`; }
    else css += convertRule(item);
  }
  return css;
}

let output = `/* GENERATED by scripts/light-theme.mjs from ${SOURCES.join(", ")} — do not edit by hand. */\n`;
output += `${SCOPE} { color-scheme: light; }\n`;
for (const file of SOURCES) {
  output += `\n/* ---- ${file} ---- */\n` + convert(parseBlocks(stripComments(readFileSync(join(ROOT, file), "utf8"))));
}
writeFileSync(join(ROOT, OUT), output);
console.log(`wrote ${OUT} (${(output.length / 1024).toFixed(1)} KB)`);
