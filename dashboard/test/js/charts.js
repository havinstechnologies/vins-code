// Dependency-free SVG charts. Labels are escaped.
import { esc } from './ui.js';

const color = (p) => (p >= 85 ? '#16a34a' : p >= 60 ? '#4f46e5' : '#dc2626');

/** Horizontal bars: [{label, value (0-100), sub}] */
export function hbars(items, { max = 100, suffix = '%' } = {}) {
  if (!items.length) return '<p class="muted small">No data yet.</p>';
  return `<ul class="hbars">${items.map((i) => {
    const w = Math.max(0, Math.min(100, (i.value / max) * 100));
    return `<li><div class="hb-top"><span>${esc(i.label)}</span><strong>${esc(Math.round(i.value * 10) / 10)}${suffix}</strong></div>
      <div class="hb-track" role="img" aria-label="${esc(i.label)} ${esc(Math.round(i.value))}${suffix}"><div class="hb-fill" style="width:${w}%;background:${suffix === '%' ? color(i.value) : '#4f46e5'}"></div></div>
      ${i.sub ? `<div class="hb-sub">${esc(i.sub)}</div>` : ''}</li>`;
  }).join('')}</ul>`;
}

/** Line/area chart: points [{label, value|null}] */
export function line(points, { max = 100, height = 180, suffix = '%' } = {}) {
  const pts = points.filter((p) => p.value != null);
  if (!pts.length) return '<p class="muted small">No data yet.</p>';
  const W = 600; const H = height; const pad = 28;
  const n = points.length;
  const x = (i) => pad + (n === 1 ? (W - 2 * pad) / 2 : (i * (W - 2 * pad)) / (n - 1));
  const y = (v) => H - pad - (v / max) * (H - 2 * pad);
  const coords = points.map((p, i) => (p.value == null ? null : [x(i), y(p.value)])).filter(Boolean);
  const d = coords.map((c, i) => `${i ? 'L' : 'M'}${c[0].toFixed(1)},${c[1].toFixed(1)}`).join(' ');
  const area = `${d} L${coords.at(-1)[0].toFixed(1)},${H - pad} L${coords[0][0].toFixed(1)},${H - pad} Z`;
  const grid = [0, 25, 50, 75, 100].map((g) => `<line x1="${pad}" x2="${W - pad}" y1="${y((g / 100) * max)}" y2="${y((g / 100) * max)}" class="grid"/><text x="4" y="${y((g / 100) * max) + 4}" class="axis">${Math.round((g / 100) * max)}</text>`).join('');
  const step = Math.ceil(n / 7);
  const labels = points.map((p, i) => (i % step === 0 || i === n - 1 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" class="axis">${esc(p.label)}</text>` : '')).join('');
  const dots = points.map((p, i) => (p.value == null ? '' : `<circle cx="${x(i)}" cy="${y(p.value)}" r="3.5" class="dot"><title>${esc(p.label)}: ${esc(p.value)}${suffix}</title></circle>`)).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trend chart">${grid}<path d="${area}" class="area"/><path d="${d}" class="line"/>${dots}${labels}</svg>`;
}

/** Vertical bars: [{label, value}] */
export function vbars(points, { height = 160 } = {}) {
  if (!points.length) return '<p class="muted small">No data yet.</p>';
  const max = Math.max(1, ...points.map((p) => p.value));
  const W = 600; const H = height; const pad = 24; const bw = (W - 2 * pad) / points.length;
  const step = Math.ceil(points.length / 7);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart">${points.map((p, i) => {
    const h = (p.value / max) * (H - 2 * pad);
    return `<rect x="${pad + i * bw + bw * 0.15}" y="${H - pad - h}" width="${bw * 0.7}" height="${Math.max(h, p.value ? 2 : 0)}" rx="3" class="bar"><title>${esc(p.label)}: ${esc(p.value)}</title></rect>
      ${i % step === 0 ? `<text x="${pad + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle" class="axis">${esc(p.label)}</text>` : ''}`;
  }).join('')}</svg>`;
}

/** Donut ring for a percentage. */
export function ring(p, { size = 132, label = '' } = {}) {
  const r = 52; const c = 2 * Math.PI * r; const v = Math.max(0, Math.min(100, p || 0));
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 120 120" role="img" aria-label="${esc(label || `${Math.round(v)}%`)}">
    <circle cx="60" cy="60" r="${r}" class="ring-bg"/>
    <circle cx="60" cy="60" r="${r}" class="ring-fg" style="stroke:${color(v)}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v / 100)}" transform="rotate(-90 60 60)"/>
    <text x="60" y="${label ? 60 : 66}" text-anchor="middle" class="ring-val">${Math.round(v)}%</text>
    ${label ? `<text x="60" y="80" text-anchor="middle" class="ring-lbl">${esc(label)}</text>` : ''}</svg>`;
}
