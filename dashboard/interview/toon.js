// The cartoon interviewer's motion. CSS owns the poses per state (data-state on the <svg>);
// this drives the parts that need to feel alive, through CSS custom properties on the <svg>:
//   --mouth  0..1  lip-sync: syllable-like movement while talking, with a kick on every spoken word
//   --ex/--ey      where the eyes look: at the cursor, up while thinking, towards the learner while listening
//   --sway         a slow idle head sway
//   --lvl   0..1   how loud the learner is speaking (drives the listening waves and a small nod)
// Blinks are random (with the odd double blink). Everything stops for prefers-reduced-motion.
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function createToon(svg) {
  let state = svg.dataset.state || "idle";
  let mouth = 0;
  let kick = 0;          // extra mouth opening from a word boundary, decays fast
  let level = 0;         // learner's voice level, smoothed
  let levelTarget = 0;
  let look = { x: 0, y: 0 };
  let lookTarget = { x: 0, y: 0 };
  let pointer = null;
  const start = performance.now();

  const set = (name, value) => svg.style.setProperty(name, value);

  // Random natural blinking.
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
  }, { passive: true });

  function frame(now) {
    const t = (now - start) / 1000;
    // Mouth: layered sines give an uneven, speech-like rhythm; word boundaries add a kick.
    let mouthTarget = 0;
    if (state === "talking") {
      const syll = Math.max(0, Math.sin(t * 13.5 + Math.sin(t * 3.1) * 2)) * 0.55 + Math.max(0, Math.sin(t * 7.3 + 1)) * 0.2;
      mouthTarget = Math.min(1, 0.05 + syll + kick * 0.6);
    }
    kick *= 0.86;
    mouth += (mouthTarget - mouth) * (mouthTarget > mouth ? 0.55 : 0.3);
    // Eyes
    if (state === "thinking") lookTarget = { x: 2.6, y: -3 };
    else if (state === "listening") lookTarget = { x: -1.2 + Math.sin(t * 0.7) * 0.6, y: 0.6 };
    else if (pointer) lookTarget = { x: Math.max(-1, Math.min(1, pointer.x)) * 3.2, y: Math.max(-1, Math.min(1, pointer.y)) * 2.4 };
    else lookTarget = { x: Math.sin(t * 0.5) * 1.2, y: 0 };
    look.x += (lookTarget.x - look.x) * 0.12;
    look.y += (lookTarget.y - look.y) * 0.12;
    level += (levelTarget - level) * 0.25;

    set("--mouth", mouth.toFixed(3));
    set("--ex", `${look.x.toFixed(2)}px`);
    set("--ey", `${look.y.toFixed(2)}px`);
    set("--sway", `${(Math.sin(t * 0.9) * (state === "talking" ? 2.2 : 1.4)).toFixed(2)}deg`);
    set("--lvl", level.toFixed(3));
    requestAnimationFrame(frame);
  }
  if (!reduced) requestAnimationFrame(frame);

  return {
    setState(next) {
      if (next === state) return;
      state = next;
      svg.dataset.state = next;
      if (next === "happy") { svg.classList.remove("cz-cheer"); void svg.getBoundingClientRect(); svg.classList.add("cz-cheer"); }
    },
    get state() { return state; },
    word() { kick = 0.5; },            // call on each spoken word (speechSynthesis boundary event)
    level(v) { levelTarget = Math.max(0, Math.min(1, v)); },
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
