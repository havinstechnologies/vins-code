// The cartoon interviewer's motion. CSS owns the static looks per state (data-state on the <svg>);
// this runs one animation loop that makes it feel alive, through CSS custom properties on the <svg>:
//   --mouth 0..1 / --wide   lip-sync: mouth opening and width. Each spoken word sets a viseme from its letters
//                           (round for o/u, wide for e/i, closed for m/b/p) on top of a syllable rhythm.
//   --head-rot / --head-y   head tilt and bob, on springs (overshoot and settle), nodding to the learner's voice
//   --px / --py  -1..1      parallax: aura, body, head and face shift by different amounts, so it reads as 3D
//   --ex / --ey             where the eyes look: the cursor, idle glances, up while thinking, at the learner while listening
//   --brow                  eyebrow lift on emphasised words
//   --lvl 0..1              how loud the learner is speaking
// The arms are posed directly in SVG: each wrist springs towards a target, a two-segment arm bends at the
// elbow to reach it from the shoulder, and the hand follows the forearm's angle. Poses: open-palm gestures
// while talking, a hand cupped to the ear while listening, a fist under the chin while thinking, a thumbs-up
// when happy, the odd glasses push when idle. Blinks are random.
// Everything stops for prefers-reduced-motion (the cartoon then holds a still pose).
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

// A damped spring: call step(target) once a frame. Low damping overshoots a little, which reads as weight.
function spring(value = 0, stiffness = 0.12, damping = 0.74) {
  let v = 0;
  return {
    get value() { return value; },
    step(target) { v = (v + (target - value) * stiffness) * damping; value += v; return value; },
    kick(amount) { v += amount; },
  };
}

// Mouth shape for a word: [opening, width].
function viseme(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return [0.5, 1];
  const vowel = (w.slice(1).match(/[aeiouy]/) || w.match(/[aeiouy]/) || ["a"])[0];
  if (vowel === "o" || vowel === "u" || /oo|ow|ou/.test(w)) return [0.75, 0.62];
  if (vowel === "e" || vowel === "i" || vowel === "y") return [0.45, 1.28];
  return [1, 1.05];
}

// Arm poses: wrist target [x, y, twist] in viewBox units, plus the hand shape (open | fist | thumb).
const ARM = 66;   // shoulder-to-wrist length when straight
const SHOULDER: Record<string, [number, number]> = { l: [54, 176], r: [146, 176] };
const REST = { l: [46, 244, 0], r: [154, 244, 0] };
const POSE = {
  thinkR: [107, 161, 26],      // fist under the chin
  thumbR: [152, 152, 14],      // thumbs-up
  glassesR: [132, 114, -12],   // pushes the glasses up
  earL: [34, 122, 8],          // hand cupped to the ear
};

export function createToon(svg) {
  let state = svg.dataset.state || "idle";
  let stateAt = performance.now();
  let mouth = 0;
  let kick = 0;              // extra mouth opening from a word boundary, decays fast
  let shape = [0.5, 1];      // current viseme
  let closed = 0;            // frames left with lips closed (m/b/p)
  let level = 0;             // learner's voice level, smoothed
  let levelTarget = 0;
  let emphasis = 0;          // brow lift / gesture energy from word kicks
  let pointer = null;
  let pointerAt = 0;
  let glance = { x: 0, y: 0 };
  let glanceAt = 0;
  let glassesUntil = 0;
  let nextGlasses = performance.now() + 9000;
  const start = performance.now();

  const look = { x: spring(0, 0.18, 0.62), y: spring(0, 0.18, 0.62) };
  const head = { rot: spring(0, 0.08, 0.8), y: spring(0, 0.1, 0.76) };
  const par = { x: spring(0, 0.05, 0.82), y: spring(0, 0.05, 0.82) };
  const wide = spring(1, 0.3, 0.6);
  const brow = spring(0, 0.2, 0.68);
  const arms = {};
  for (const side of ["l", "r"]) {
    arms[side] = {
      side: side === "l" ? -1 : 1,
      paths: svg.querySelectorAll(`.cz-arm-${side} path`),
      hand: svg.querySelector(`.cz-hand-${side}`),
      s: REST[side].map((v) => spring(v, 0.09, 0.78)),
      shape: "open",
    };
  }
  // Bends the arm at the elbow so it reaches (x, y) from the shoulder, and turns the hand along the forearm.
  function poseArm(a, sx, sy, x, y, twist) {
    let dx = x - sx, dy = y - sy, d = Math.hypot(dx, dy) || 1;
    if (d > ARM - 1) { const k = (ARM - 1) / d; x = sx + dx * k; y = sy + dy * k; dx *= k; dy *= k; d = ARM - 1; }
    const bend = Math.sqrt((ARM / 2) ** 2 - (d / 2) ** 2);
    let nx = -dy / d, ny = dx / d;
    if (nx * a.side * 0.4 + ny < 0) { nx = -nx; ny = -ny; }   // elbows point down and a little outwards
    const mx = (sx + x) / 2, my = (sy + y) / 2;
    const cx = 2 * (mx + nx * bend) - mx, cy = 2 * (my + ny * bend) - my;   // curve passes through the elbow
    const path = `M${sx} ${sy} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    a.paths.forEach((p) => p.setAttribute("d", path));
    // The hand follows the forearm, but only halfway when raised, so gestures stay upright and readable.
    let forearm = (Math.atan2(y - cy, x - cx) * 180) / Math.PI + 90;
    forearm = ((forearm + 540) % 360) - 180;
    if (Math.abs(forearm) < 120) forearm *= 0.5;
    const angle = forearm + twist * a.side;
    a.hand.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)}) scale(${a.side < 0 ? -1.15 : 1.15} 1.15)`);
  }

  const set = (name, value) => svg.style.setProperty(name, value);

  // Random natural blinking, with the odd double blink.
  const eyes = svg.querySelector(".cz-eyes");
  function blink() {
    if (!reduced && state !== "thinking") {
      eyes.classList.add("cz-blink");
      setTimeout(() => eyes.classList.remove("cz-blink"), 130);
      if (Math.random() < 0.18) setTimeout(() => { eyes.classList.add("cz-blink"); setTimeout(() => eyes.classList.remove("cz-blink"), 120); }, 260);
    }
    setTimeout(blink, 2200 + Math.random() * 3800);
  }
  setTimeout(blink, 1500);

  addEventListener("pointermove", (e) => {
    const r = svg.getBoundingClientRect();
    pointer = { x: (e.clientX - (r.left + r.width / 2)) / r.width, y: (e.clientY - (r.top + r.height * 0.42)) / r.height };
    pointerAt = performance.now();
  }, { passive: true });

  const clamp = (v, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, v));

  // Wrist targets and hand shapes for the current state.
  function armTargets(t, now) {
    const since = (now - stateAt) / 1000;
    if (state === "talking") {
      const e = emphasis * 9;
      return {
        l: [[70 + Math.sin(t * 2.1) * 6, 170 + Math.sin(t * 3.3) * 6 - e, -8 + Math.sin(t * 2.7) * 12], "open"],
        r: [[130 + Math.sin(t * 2.4 + 1) * 6, 166 + Math.sin(t * 2.9 + 2) * 7 - e * 1.3, -8 + Math.sin(t * 3.1 + 1) * 12], "open"],
      };
    }
    const rest = (side) => [REST[side], "open"];
    if (state === "thinking") return { l: rest("l"), r: [[POSE.thinkR[0], POSE.thinkR[1] + Math.sin(t * 1.6) * 1.5, POSE.thinkR[2]], "fist"] };
    if (state === "happy" && since < 2.6) return { l: rest("l"), r: [POSE.thumbR, "thumb"] };
    if (state === "listening") return { l: [[POSE.earL[0], POSE.earL[1] + level * 3, POSE.earL[2]], "open"], r: rest("r") };
    if (now < glassesUntil) return { l: rest("l"), r: [POSE.glassesR, "open"] };
    return { l: rest("l"), r: rest("r") };
  }

  function frame(now) {
    const t = (now - start) / 1000;

    // Mouth: a syllable rhythm shaped by the current word's viseme; m/b/p close the lips first.
    let mouthTarget = 0;
    if (state === "talking") {
      const syll = Math.max(0, Math.sin(t * 13.5 + Math.sin(t * 3.1) * 2)) * 0.55 + Math.max(0, Math.sin(t * 7.3 + 1)) * 0.2;
      mouthTarget = closed > 0 ? 0 : Math.min(1, (0.05 + syll + kick * 0.6) * (0.55 + shape[0] * 0.5));
    }
    if (closed > 0) closed--;
    kick *= 0.86;
    emphasis *= 0.93;
    mouth += (mouthTarget - mouth) * (mouthTarget > mouth ? 0.55 : 0.3);
    wide.step(state === "talking" ? shape[1] : state === "happy" ? 1.15 : 1);

    // Eyes: thinking looks up, listening looks at the learner, otherwise the cursor or idle glances.
    let lx = 0, ly = 0;
    if (state === "thinking") { lx = 2.6; ly = -3; }
    else if (state === "listening") { lx = -1.2 + Math.sin(t * 0.7) * 0.6; ly = 0.6; }
    else if (pointer && now - pointerAt < 2500) { lx = clamp(pointer.x) * 3.2; ly = clamp(pointer.y) * 2.4; }
    else {
      if (now > glanceAt) { glance = Math.random() < 0.45 ? { x: 0, y: 0 } : { x: (Math.random() * 2 - 1) * 3, y: (Math.random() * 2 - 1) * 1.6 }; glanceAt = now + 900 + Math.random() * 2200; }
      lx = glance.x; ly = glance.y;
    }
    look.x.step(lx);
    look.y.step(ly);
    level += (levelTarget - level) * 0.25;

    // Head: idle sway + per-state tilt + a nod that follows the learner's voice, all on springs.
    const tilt = { listening: -6, thinking: 5, happy: Math.sin(t * 5) * 3 }[state] ?? 0;
    const sway = Math.sin(t * 0.9) * (state === "talking" ? 2.2 : 1.4) + Math.sin(t * 2.3) * emphasis * 4;
    const nod = state === "listening" ? Math.sin(t * 6) * level * 3 : 0;
    head.rot.step(sway + tilt + (pointer && now - pointerAt < 2500 ? clamp(pointer.x) * 3 : 0));
    head.y.step(level * 3 + nod - emphasis * 2);

    // Parallax towards the cursor (or a slow drift when it's still).
    const still = !pointer || now - pointerAt > 2500;
    par.x.step(still ? Math.sin(t * 0.35) * 0.35 : clamp(pointer.x * 1.6));
    par.y.step(still ? Math.cos(t * 0.27) * 0.25 : clamp(pointer.y * 1.6));

    brow.step(emphasis * 3 + (state === "happy" ? 1.5 : 0));

    // Hands: the odd glasses adjust when idle; otherwise the pose for the state.
    if (state === "idle" && now > nextGlasses) { glassesUntil = now + 1300; nextGlasses = now + 14000 + Math.random() * 12000; }
    const targets = armTargets(t, now);
    for (const side of ["l", "r"]) {
      const a = arms[side];
      const [target, shape] = targets[side];
      const [x, y, twist] = a.s.map((sp, i) => sp.step(target[i]));
      // Switch the hand shape once the hand is nearly there (or on its way back down).
      const near = Math.hypot(x - target[0], y - target[1]) < 14;
      const next = near ? shape : a.shape === shape ? shape : "open";
      if (next !== a.shape) { a.shape = next; a.hand.dataset.shape = next; }
      poseArm(a, ...SHOULDER[side], x, y, twist);
    }

    set("--mouth", mouth.toFixed(3));
    set("--wide", wide.value.toFixed(3));
    set("--ex", `${look.x.value.toFixed(2)}px`);
    set("--ey", `${look.y.value.toFixed(2)}px`);
    set("--head-rot", `${head.rot.value.toFixed(2)}deg`);
    set("--head-y", `${head.y.value.toFixed(2)}px`);
    set("--px", par.x.value.toFixed(3));
    set("--py", par.y.value.toFixed(3));
    set("--brow", `${(-brow.value).toFixed(2)}px`);
    set("--lvl", level.toFixed(3));
    requestAnimationFrame(frame);
  }
  if (!reduced) requestAnimationFrame(frame);

  return {
    setState(next) {
      if (next === state) return;
      state = next;
      stateAt = performance.now();
      svg.dataset.state = next;
      head.rot.kick(next === "thinking" ? 2.5 : next === "listening" ? -2.5 : 1.2);   // a little jolt on every change
      if (next === "happy") { svg.classList.remove("cz-cheer"); void svg.getBoundingClientRect(); svg.classList.add("cz-cheer"); }
    },
    get state() { return state; },
    // Call on each spoken word (speechSynthesis boundary event), with the word when known.
    word(text = "") {
      kick = 0.5;
      shape = viseme(text);
      if (/^[mbp]/i.test(text)) closed = 3;
      if (text.length > 6 || /[?!]$/.test(text)) emphasis = Math.min(1, emphasis + 0.6);
      else emphasis = Math.min(1, emphasis + 0.15);
    },
    level(v) { levelTarget = clamp(v, 0, 1); },
  };
}

// Live microphone loudness (0..1) for the listening animations. Desktop only: on phones a second
// microphone stream can interrupt speech recognition. Returns stop().
export async function micLevel(onLevel) {
  if (!navigator.mediaDevices?.getUserMedia || matchMedia("(pointer: coarse)").matches) return () => {};
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { return () => {}; }
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const data = new Uint8Array(analyser.fftSize);
  let raf = 0;
  const loop = () => {
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const v of data) { const x = (v - 128) / 128; sum += x * x; }
    onLevel(Math.min(1, Math.sqrt(sum / data.length) * 6));
    raf = requestAnimationFrame(loop);
  };
  loop();
  return () => { cancelAnimationFrame(raf); stream.getTracks().forEach((tr) => tr.stop()); ctx.close().catch(() => {}); onLevel(0); };
}

// A one-off confetti burst over the page (for a hire verdict). Skipped for reduced motion.
export function confetti() {
  if (reduced) return;
  const canvas = document.createElement("canvas");
  canvas.className = "iv-confetti";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const dpr = Math.min(2, devicePixelRatio || 1);
  const resize = () => { canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; };
  resize();
  const ctx = canvas.getContext("2d");
  const colors = ["#ff5c00", "#ffb000", "#ffd27a", "#53e69d", "#fff6eb", "#ff8a7a"];
  const parts = Array.from({ length: 160 }, (_, i) => {
    const fromLeft = i % 2 === 0;
    const a = (fromLeft ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.9;
    const speed = 9 + Math.random() * 9;
    return {
      x: fromLeft ? -10 : innerWidth + 10, y: innerHeight * (0.55 + Math.random() * 0.2),
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      c: colors[i % colors.length], flip: Math.random() * 6,
    };
  });
  const startAt = performance.now();
  const step = (now) => {
    const life = (now - startAt) / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.vy += 0.32; p.vx *= 0.985; p.vy *= 0.985;
      p.x += p.vx; p.y += p.vy; p.r += p.vr; p.flip += 0.12;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.scale(1, Math.cos(p.flip));
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, life - 2.2) / 1.2);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (life < 3.4) requestAnimationFrame(step);
    else canvas.remove();
  };
  requestAnimationFrame(step);
}
