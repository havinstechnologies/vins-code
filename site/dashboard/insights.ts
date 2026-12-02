// Dashboard "Insights": advanced charts built from the signed-in account's own Firestore data.
// Reads only users/{uid}/... (owner-only by the security rules) plus the shared leaderboard.
// Everything is drawn as inline SVG; no chart library.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  getFirestore, collection, query, orderBy, limit, getDocs,
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw",
  authDomain: "codeinit-bf520.firebaseapp.com",
  projectId: "codeinit-bf520",
  storageBucket: "codeinit-bf520.firebasestorage.app",
  messagingSenderId: "85108962011",
  appId: "1:85108962011:web:f780a2207ee5db2d8812fe",
  measurementId: "G-MQR44G1QYQ",
};

const DAY = 86400000;
const SVG_NS = "http://www.w3.org/2000/svg";
const COLORS = ["#53e69d", "#22d3ee", "#a78bfa", "#ffb000", "#ff7a45", "#f472b6", "#94a3b8"];
const GROUPS = {
  task_added: "Tasks", task_completed: "Tasks", task_reopened: "Tasks", task_deleted: "Tasks",
  practice_solved: "Practice", practice_unsolved: "Practice",
  note_saved: "Notes", focus_set: "Learning", lesson_completed: "Learning", lesson_reopened: "Learning",
  login: "Sign-ins", python: "Python",
};
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const root = document.getElementById("insights");
let state = null;     // loaded data
let range = 30;       // days shown in the trend chart

// ---------- helpers ----------
const el = (tag, attrs = {}, text?) => {
  const node = tag.startsWith("svg:") ? document.createElementNS(SVG_NS, tag.slice(4)) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
};
const svg = (w, h, label) => el("svg:svg", { viewBox: `0 0 ${w} ${h}`, role: "img", "aria-label": label, preserveAspectRatio: "xMidYMid meet" });
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const toDate = (v) => (v && typeof v.toDate === "function" ? v.toDate() : v instanceof Date ? v : null);
const fmt = (n) => Number(n || 0).toLocaleString();
const shortDate = (d) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
const setText = (sel, text) => { const n = root.querySelector(sel); if (n) n.textContent = text; };
const body = (id) => root.querySelector(`[data-chart="${id}"]`);
const empty = (id, text) => { const b = body(id); b.replaceChildren(el("p", { class: "ins-empty" }, text)); };

// One shared tooltip for every chart element with data-tip.
const tip = el("div", { class: "ins-tip", role: "tooltip", hidden: "" });
document.body.append(tip);
const showTip = (e) => {
  const t = e.target.closest("[data-tip]");
  if (!t || !root.contains(t)) { tip.hidden = true; return; }
  tip.textContent = t.getAttribute("data-tip");
  tip.hidden = false;
  const x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
  const y = Math.max(8, e.clientY - tip.offsetHeight - 12);
  tip.style.transform = `translate(${x}px, ${y}px)`;
};
root.addEventListener("pointermove", showTip);
root.addEventListener("pointerleave", () => { tip.hidden = true; });
root.addEventListener("focusin", (e) => {
  const t = e.target.closest("[data-tip]");
  if (!t) return;
  const r = t.getBoundingClientRect();
  showTip({ target: t, clientX: r.left + r.width / 2, clientY: r.top });
});
root.addEventListener("focusout", () => { tip.hidden = true; });

// ---------- data ----------
const parseAgent = (ua = "") => {
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox"
    : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Other";
  const os = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X|Macintosh/.test(ua) ? "macOS"
    : /Windows/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "Other";
  const mobile = /Mobi|Android|iPhone|iPad/.test(ua);
  return { browser, os, mobile };
};

const load = async (db, uid) => {
  const settle = (p) => p.then((s) => s.docs.map((d) => ({ id: d.id, ...d.data() }))).catch((e) => { console.warn("insights:", e.code || e); return null; });
  const userCol = (name) => collection(db, "users", uid, name);
  const [activity, logins, tasks, pyFiles, board] = await Promise.all([
    settle(getDocs(query(userCol("activity"), orderBy("at", "desc"), limit(2000)))),
    settle(getDocs(query(userCol("logins"), orderBy("at", "desc"), limit(1000)))),
    settle(getDocs(query(userCol("tasks"), limit(500)))),
    settle(getDocs(userCol("pythonFiles"))),
    settle(getDocs(query(collection(db, "leaderboard"), orderBy("points", "desc"), limit(500)))),
  ]);
  return { uid, activity, logins, tasks, pyFiles, board };
};

// Every dated event from all sources, newest data first doesn't matter.
const events = (d) => {
  const out = [];
  (d.activity || []).forEach((a) => { const at = toDate(a.at); if (at) out.push({ at, group: GROUPS[a.type] || "Other" }); });
  (d.logins || []).forEach((l) => { const at = toDate(l.at); if (at) out.push({ at, group: "Sign-ins" }); });
  (d.pyFiles || []).forEach((f) => { const at = toDate(f.updatedAt); if (at) out.push({ at, group: "Python" }); });
  return out;
};

// ---------- charts ----------
function renderKpis(d, ev) {
  const today = startOfDay(new Date());
  const days = new Set(ev.map((e) => dayKey(e.at)));
  const last7 = ev.filter((e) => e.at >= new Date(+today - 6 * DAY)).length;
  const prev7 = ev.filter((e) => e.at >= new Date(+today - 13 * DAY) && e.at < new Date(+today - 6 * DAY)).length;
  const delta = prev7 ? Math.round(((last7 - prev7) / prev7) * 100) : (last7 ? 100 : 0);
  const lines = (d.pyFiles || []).reduce((n, f) => n + (typeof f.content === "string" ? f.content.split("\n").length : 0), 0);
  const tiles = [
    { label: "Events, last 7 days", value: fmt(last7), sub: `${delta >= 0 ? "▲" : "▼"} ${Math.abs(delta)}% vs previous week`, trend: delta >= 0 ? "up" : "down", spark: series(ev, 14) },
    { label: "Active days", value: fmt(days.size), sub: `in your history`, spark: series(ev, 14).map((v) => (v ? 1 : 0)) },
    { label: "Sign-ins", value: fmt((d.logins || []).length), sub: d.logins?.length ? `last ${shortDate(toDate(d.logins[0].at) || new Date())}` : "—" },
    { label: "Python lines", value: fmt(lines), sub: `${fmt((d.pyFiles || []).length)} files saved` },
  ];
  const wrap = body("kpis");
  wrap.replaceChildren(...tiles.map((t) => {
    const tile = el("div", { class: "ins-kpi" });
    tile.append(el("span", { class: "ins-kpi-label" }, t.label), el("strong", { class: "ins-kpi-value" }, t.value));
    const sub = el("small", { class: "ins-kpi-sub", "data-trend": t.trend }, t.sub);
    tile.append(sub);
    if (t.spark) tile.append(sparkline(t.spark));
    return tile;
  }));
}

function series(ev, n) {
  const today = startOfDay(new Date());
  const counts = new Map();
  ev.forEach((e) => counts.set(dayKey(e.at), (counts.get(dayKey(e.at)) || 0) + 1));
  return Array.from({ length: n }, (_, i) => counts.get(dayKey(new Date(+today - (n - 1 - i) * DAY))) || 0);
}

function sparkline(values) {
  const w = 120, h = 32, max = Math.max(1, ...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 3 - (v / max) * (h - 6)]);
  const s = svg(w, h, "Trend");
  s.classList.add("ins-spark");
  s.setAttribute("aria-hidden", "true");
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
  s.append(el("svg:path", { d: `${line}L${w},${h}L0,${h}Z`, class: "ins-spark-area" }), el("svg:path", { d: line, class: "ins-spark-line" }));
  return s;
}

function renderHeatmap(ev) {
  const weeks = 26;
  const today = startOfDay(new Date());
  const mondayOffset = (today.getDay() + 6) % 7;            // days since Monday
  const start = new Date(+today - (mondayOffset + (weeks - 1) * 7) * DAY);
  const counts = new Map();
  ev.forEach((e) => { if (e.at >= start) counts.set(dayKey(e.at), (counts.get(dayKey(e.at)) || 0) + 1); });
  const max = Math.max(0, ...counts.values());
  const level = (c) => (!c ? 0 : max <= 4 ? Math.min(4, c) : Math.min(4, Math.ceil((c / max) * 4)));
  const cell = 13, gap = 3, left = 30, top = 18;
  const s = svg(left + weeks * (cell + gap), top + 7 * (cell + gap), `Activity heatmap for the last ${weeks} weeks: ${fmt([...counts.values()].reduce((a, b) => a + b, 0))} events`);
  [0, 2, 4].forEach((r) => s.append(el("svg:text", { x: 0, y: top + r * (cell + gap) + cell - 2, class: "ins-axis" }, WEEKDAYS[r])));
  let lastMonth = -1;
  for (let w = 0; w < weeks; w++) {
    const weekStart = new Date(start.getTime() + w * 7 * DAY);
    if (weekStart.getMonth() !== lastMonth) {
      lastMonth = weekStart.getMonth();
      s.append(el("svg:text", { x: left + w * (cell + gap), y: 11, class: "ins-axis" }, weekStart.toLocaleDateString(undefined, { month: "short" })));
    }
    for (let r = 0; r < 7; r++) {
      const day = new Date(weekStart.getTime() + r * DAY);
      if (day > today) continue;
      const c = counts.get(dayKey(day)) || 0;
      const rect = el("svg:rect", {
        x: left + w * (cell + gap), y: top + r * (cell + gap), width: cell, height: cell, rx: 3,
        class: `ins-heat ins-heat-${level(c)}`, "data-tip": `${c} event${c === 1 ? "" : "s"} · ${day.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}`,
        style: `--d:${(w * 7 + r) * 4}ms`,
      });
      s.append(rect);
    }
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  setText('[data-meta="heatmap"]', `${fmt(total)} events · ${counts.size} active days`);
  body("heatmap").replaceChildren(s);
}

function renderTrend(ev) {
  const n = range;
  const values = series(ev, n);
  const today = startOfDay(new Date());
  const avg = values.map((_, i) => { const win = values.slice(Math.max(0, i - 6), i + 1); return win.reduce((a, b) => a + b, 0) / win.length; });
  const w = 640, h = 220, padL = 34, padR = 12, padT = 14, padB = 26;
  const max = Math.max(4, ...values);
  const niceMax = Math.ceil(max / 4) * 4;
  const x = (i) => padL + (n === 1 ? 0 : (i / (n - 1)) * (w - padL - padR));
  const y = (v) => padT + (1 - v / niceMax) * (h - padT - padB);
  const s = svg(w, h, `Daily activity, last ${n} days. Total ${fmt(values.reduce((a, b) => a + b, 0))}, peak ${max}.`);
  const defs = el("svg:defs");
  const grad = el("svg:linearGradient", { id: "ins-area", x1: 0, y1: 0, x2: 0, y2: 1 });
  grad.append(el("svg:stop", { offset: "0%", "stop-color": "#53e69d", "stop-opacity": ".35" }), el("svg:stop", { offset: "100%", "stop-color": "#53e69d", "stop-opacity": "0" }));
  defs.append(grad); s.append(defs);
  for (let g = 0; g <= 4; g++) {
    const v = (niceMax / 4) * g;
    s.append(el("svg:line", { x1: padL, x2: w - padR, y1: y(v), y2: y(v), class: "ins-gridline" }), el("svg:text", { x: padL - 8, y: y(v) + 3, class: "ins-axis", "text-anchor": "end" }, fmt(v)));
  }
  const step = Math.ceil(n / 6);
  values.forEach((_, i) => {
    if (i % step === 0 || i === n - 1) s.append(el("svg:text", { x: x(i), y: h - 6, class: "ins-axis", "text-anchor": i === n - 1 ? "end" : i === 0 ? "start" : "middle" }, shortDate(new Date(+today - (n - 1 - i) * DAY))));
  });
  const path = (arr) => arr.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  s.append(el("svg:path", { d: `${path(values)}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`, fill: "url(#ins-area)", class: "ins-area" }));
  s.append(el("svg:path", { d: path(values), class: "ins-line", pathLength: 1 }));
  s.append(el("svg:path", { d: path(avg), class: "ins-line-avg" }));
  values.forEach((v, i) => {
    const day = new Date(+today - (n - 1 - i) * DAY);
    s.append(el("svg:rect", { x: x(i) - (w / n) / 2, y: padT, width: w / n, height: h - padT - padB, class: "ins-hit", "data-tip": `${shortDate(day)}: ${v} event${v === 1 ? "" : "s"} · 7-day avg ${avg[i].toFixed(1)}` }));
    if (v) s.append(el("svg:circle", { cx: x(i), cy: y(v), r: n > 60 ? 1.8 : 3, class: "ins-dot" }));
  });
  const total = values.reduce((a, b) => a + b, 0);
  setText('[data-meta="trend"]', `${fmt(total)} events · avg ${(total / n).toFixed(1)}/day`);
  body("trend").replaceChildren(s);
}

function donut(id, entries, centerLabel) {
  const total = entries.reduce((a, [, v]) => a + v, 0);
  if (!total) { empty(id, "No data yet."); return; }
  const size = 180, r = 66, sw = 22, c = 2 * Math.PI * r;
  const s = svg(size, size, `${centerLabel}: ${entries.map(([k, v]) => `${k} ${Math.round((v / total) * 100)}%`).join(", ")}`);
  s.append(el("svg:circle", { cx: size / 2, cy: size / 2, r, class: "ins-donut-track", "stroke-width": sw }));
  let offset = 0;
  entries.forEach(([k, v], i) => {
    const len = (v / total) * c;
    s.append(el("svg:circle", {
      cx: size / 2, cy: size / 2, r, fill: "none", stroke: COLORS[i % COLORS.length], "stroke-width": sw,
      "stroke-dasharray": `${Math.max(0, len - 2)} ${c}`, "stroke-dashoffset": -offset, transform: `rotate(-90 ${size / 2} ${size / 2})`,
      class: "ins-donut-seg", style: `--d:${i * 90}ms`, tabindex: 0, "data-tip": `${k}: ${fmt(v)} (${Math.round((v / total) * 100)}%)`,
    }));
    offset += len;
  });
  s.append(el("svg:text", { x: size / 2, y: size / 2 - 2, class: "ins-donut-num", "text-anchor": "middle" }, fmt(total)));
  s.append(el("svg:text", { x: size / 2, y: size / 2 + 16, class: "ins-axis", "text-anchor": "middle" }, centerLabel));
  const legend = el("ul", { class: "ins-legend" });
  entries.forEach(([k, v], i) => {
    const li = el("li");
    li.append(el("span", { class: "ins-swatch", style: `background:${COLORS[i % COLORS.length]}` }), el("span", {}, k), el("strong", {}, `${Math.round((v / total) * 100)}%`));
    legend.append(li);
  });
  const wrap = el("div", { class: "ins-donut" });
  wrap.append(s, legend);
  body(id).replaceChildren(wrap);
}

function bars(id, labels, values, { highlightMax = true, tip = (l, v) => `${l}: ${v}`, w = 340, h = 170 } = {}) {
  const padB = 22, padT = 18, gap = labels.length > 12 ? 3 : 8;
  const max = Math.max(1, ...values);
  const bw = (w - gap * (labels.length - 1)) / labels.length;
  const peak = values.indexOf(Math.max(...values));
  const s = svg(w, h, `${labels.map((l, i) => `${l} ${values[i]}`).join(", ")}`);
  labels.forEach((l, i) => {
    const bh = (values[i] / max) * (h - padB - padT);
    const x = i * (bw + gap);
    s.append(el("svg:rect", { x, y: padT, width: bw, height: h - padB - padT, rx: 4, class: "ins-bar-bg" }));
    s.append(el("svg:rect", {
      x, y: h - padB - bh, width: bw, height: Math.max(bh, values[i] ? 2 : 0), rx: 4,
      class: `ins-bar${highlightMax && i === peak && values[i] ? " ins-bar-peak" : ""}`, style: `--d:${i * 25}ms`,
    }));
    s.append(el("svg:rect", { x, y: 0, width: bw, height: h, class: "ins-hit", "data-tip": tip(l, values[i]) }));
    if (labels.length <= 12 || i % 4 === 0) s.append(el("svg:text", { x: x + bw / 2, y: h - 6, class: "ins-axis", "text-anchor": "middle" }, l));
  });
  body(id).replaceChildren(s);
  return peak;
}

function renderRhythm(ev) {
  const hours = Array(24).fill(0), week = Array(7).fill(0);
  ev.forEach((e) => { hours[e.at.getHours()]++; week[(e.at.getDay() + 6) % 7]++; });
  if (!ev.length) { empty("hours", "No activity yet."); empty("weekday", "No activity yet."); return; }
  const hourLabel = (hr) => `${String(hr).padStart(2, "0")}:00`;
  const ph = bars("hours", hours.map((_, i) => String(i).padStart(2, "0")), hours, { tip: (l, v) => `${l}:00–${l}:59 · ${v} event${v === 1 ? "" : "s"}` });
  setText('[data-meta="hours"]', `Peak ${hourLabel(ph)}`);
  const pw = bars("weekday", WEEKDAYS, week, { tip: (l, v) => `${l}: ${v} event${v === 1 ? "" : "s"}` });
  setText('[data-meta="weekday"]', `Busiest: ${WEEKDAYS[pw]}`);
}

function renderMix(ev) {
  const counts: Record<string, number> = {};
  ev.forEach((e) => { counts[e.group] = (counts[e.group] || 0) + 1; });
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  donut("mix", sorted, "events");
  setText('[data-meta="mix"]', sorted.length ? `Mostly ${sorted[0][0]}` : "—");
}

function renderDevices(d) {
  const logins = d.logins || [];
  if (!logins.length) { empty("devices", "No sign-ins recorded yet."); return; }
  const browsers: Record<string, number> = {}, systems: Record<string, number> = {};
  let mobile = 0;
  logins.forEach((l) => { const a = parseAgent(l.userAgent); browsers[a.browser] = (browsers[a.browser] || 0) + 1; systems[a.os] = (systems[a.os] || 0) + 1; if (a.mobile) mobile++; });
  donut("devices", Object.entries(browsers).sort((a, b) => b[1] - a[1]), "sign-ins");
  const osList = Object.entries(systems).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((v / logins.length) * 100)}%`).join(" · ");
  setText('[data-meta="devices"]', `${osList} · ${Math.round((mobile / logins.length) * 100)}% mobile`);
}

function renderRank(d) {
  const board = d.board;
  if (!board || !board.length) { empty("rank", "Leaderboard not available yet."); setText('[data-meta="rank"]', "—"); return; }
  const me = board.find((b) => b.id === d.uid);
  const pts = board.map((b) => Number(b.points) || 0);
  const myPts = me ? Number(me.points) || 0 : 0;
  const rank = me ? board.findIndex((b) => b.id === d.uid) + 1 : null;
  const beat = pts.filter((p) => p < myPts).length;
  const pct = board.length > 1 ? Math.round((beat / (board.length - 1)) * 100) : 100;
  const top = Math.max(1, ...pts);
  const bins = 12, binW = Math.ceil((top + 1) / bins);
  const hist = Array(bins).fill(0);
  pts.forEach((p) => { hist[Math.min(bins - 1, Math.floor(p / binW))]++; });
  const w = 640, h = 170, padB = 22, padT = 26, gap = 6, bw = (w - gap * (bins - 1)) / bins, hmax = Math.max(1, ...hist);
  const myBin = Math.min(bins - 1, Math.floor(myPts / binW));
  const s = svg(w, h, `Points distribution across ${board.length} learners. You have ${myPts} points${rank ? `, rank ${rank}` : ""}.`);
  hist.forEach((c, i) => {
    const bh = (c / hmax) * (h - padB - padT), x = i * (bw + gap);
    s.append(el("svg:rect", { x, y: h - padB - bh, width: bw, height: Math.max(bh, c ? 2 : 0), rx: 4, class: `ins-bar${me && i === myBin ? " ins-bar-you" : " ins-bar-dim"}`, style: `--d:${i * 30}ms` }));
    s.append(el("svg:rect", { x, y: 0, width: bw, height: h, class: "ins-hit", "data-tip": `${i * binW}–${(i + 1) * binW - 1} points: ${c} learner${c === 1 ? "" : "s"}` }));
    if (i % 2 === 0) s.append(el("svg:text", { x: x + bw / 2, y: h - 6, class: "ins-axis", "text-anchor": "middle" }, fmt(i * binW)));
  });
  if (me) {
    const mx = myBin * (bw + gap) + bw / 2;
    s.append(el("svg:line", { x1: mx, x2: mx, y1: 14, y2: h - padB, class: "ins-you-line" }), el("svg:text", { x: mx, y: 10, class: "ins-you-label", "text-anchor": "middle" }, "You"));
  }
  body("rank").replaceChildren(s);
  const avg = pts.reduce((a, b) => a + b, 0) / pts.length;
  setText('[data-meta="rank"]', me ? `Rank ${rank} of ${board.length} · top ${Math.max(1, 100 - pct)}% · avg ${Math.round(avg)} pts` : `${board.length} learners · avg ${Math.round(avg)} pts`);
}

function renderPython(d) {
  const files = (d.pyFiles || []).filter((f) => typeof f.content === "string");
  if (!files.length) { empty("python", "Open the Python page to start saving code."); setText('[data-meta="python"]', "0 files"); return; }
  const rows = files.map((f) => ({ name: f.name, lines: f.content ? f.content.split("\n").length : 0, size: f.content.length, at: toDate(f.updatedAt) }))
    .sort((a, b) => b.lines - a.lines);
  const exts: Record<string, number> = {};
  rows.forEach((r) => { const e = (r.name.split(".").pop() || "file").toLowerCase(); exts[e] = (exts[e] || 0) + r.lines; });
  const max = Math.max(1, ...rows.map((r) => r.lines));
  const list = el("ul", { class: "ins-hbars" });
  rows.slice(0, 7).forEach((r, i) => {
    const li = el("li", { "data-tip": `${r.name}: ${fmt(r.lines)} lines, ${fmt(r.size)} chars${r.at ? ` · edited ${shortDate(r.at)}` : ""}`, tabindex: 0 });
    const bar = el("span", { class: "ins-hbar", style: `--w:${Math.max(2, (r.lines / max) * 100)}%;--d:${i * 60}ms` });
    li.append(el("span", { class: "ins-hbar-name" }, r.name), el("span", { class: "ins-hbar-track" }), el("span", { class: "ins-hbar-val" }, fmt(r.lines)));
    li.querySelector(".ins-hbar-track").append(bar);
    list.append(li);
  });
  body("python").replaceChildren(list);
  const total = rows.reduce((a, r) => a + r.lines, 0);
  const extText = Object.entries(exts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([e, v]) => `.${e} ${Math.round((v / Math.max(1, total)) * 100)}%`).join(" · ");
  setText('[data-meta="python"]', `${fmt(total)} lines · ${extText}`);
}

function renderGoal(d, ev) {
  // Weekly goal ring: active days this week out of 5.
  const today = startOfDay(new Date());
  const monday = new Date(+today - ((today.getDay() + 6) % 7) * DAY);
  const days = new Set(ev.filter((e) => e.at >= monday).map((e) => dayKey(e.at)));
  const goal = 5, done = Math.min(goal, days.size), ratio = done / goal;
  const size = 150, r = 58, c = 2 * Math.PI * r;
  const s = svg(size, size, `Weekly goal: active on ${days.size} of ${goal} days this week`);
  s.append(el("svg:circle", { cx: size / 2, cy: size / 2, r, class: "ins-donut-track", "stroke-width": 14 }));
  s.append(el("svg:circle", { cx: size / 2, cy: size / 2, r, fill: "none", class: "ins-ring", "stroke-width": 14, "stroke-linecap": "round", "stroke-dasharray": `${c * ratio} ${c}`, transform: `rotate(-90 ${size / 2} ${size / 2})`, style: `--c:${c}` }));
  s.append(el("svg:text", { x: size / 2, y: size / 2 + 2, class: "ins-donut-num", "text-anchor": "middle" }, `${days.size}/${goal}`));
  s.append(el("svg:text", { x: size / 2, y: size / 2 + 20, class: "ins-axis", "text-anchor": "middle" }, "days this week"));
  const week = el("ol", { class: "ins-week" });
  WEEKDAYS.forEach((name, i) => {
    const day = new Date(monday.getTime() + i * DAY);
    const on = days.has(dayKey(day));
    week.append(el("li", { "data-on": String(on), "data-future": String(day > today), "data-tip": `${name}: ${on ? "active" : day > today ? "upcoming" : "no activity"}` }, name[0]));
  });
  const wrap = el("div", { class: "ins-goal" });
  wrap.append(s, week);
  body("goal").replaceChildren(wrap);
  setText('[data-meta="goal"]', ratio >= 1 ? "Goal reached 🎉" : `${goal - done} more day${goal - done === 1 ? "" : "s"} to go`);
}

function render(d) {
  state = d;
  window.__insightsData = d;
  window.dispatchEvent(new CustomEvent("insights:data", { detail: d }));
  const ev = events(d);
  root.dataset.state = "ready";
  renderKpis(d, ev);
  renderHeatmap(ev);
  renderTrend(ev);
  renderGoal(d, ev);
  renderMix(ev);
  renderRhythm(ev);
  renderDevices(d);
  renderRank(d);
  renderPython(d);
  setText("[data-insights-updated]", `Updated ${new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`);
}

// Trend range selector (7 / 30 / 90 days).
root.querySelectorAll("[data-range]").forEach((btn) => btn.addEventListener("click", () => {
  range = Number(btn.dataset.range);
  root.querySelectorAll("[data-range]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
  if (state) renderTrend(events(state));
}));

// ---------- start ----------
if (window.__insightsMock) {
  render(window.__insightsMock);   // local preview only
} else {
  let app;
  try { app = getApps().length ? getApp() : initializeApp(firebaseConfig); } catch { app = getApp(); }
  const db = getFirestore(app, "default");
  let loadedFor = null;
  onAuthStateChanged(getAuth(app), async (user) => {
    if (!user || user.uid === loadedFor) return;
    loadedFor = user.uid;
    try { render(await load(db, user.uid)); }
    catch (e) { console.error(e); root.dataset.state = "error"; setText("[data-insights-updated]", "Could not load insights"); }
  });
}
