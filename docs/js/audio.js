// All sound is synthesised: ocean, tube, rail spray and small chimes.
export function makeAudio() {
  let ctx = null, hiss = null, out, sea, tube, rail, fall, seaF, wet = 0, muted = false;
  const noise = (type, f, q) => {
    if (!hiss) { const n = ctx.sampleRate * 3, d = (hiss = ctx.createBuffer(1, n, ctx.sampleRate)).getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * .96 + (Math.random() * 2 - 1) * .3; d[i] = l; } }      // one bed of noise, shared by every sound
    const s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0;
    s.connect(k).connect(g).connect(out); s.start(0, Math.random() * 3); return [g, k, s];
  };
  return {
    start() {
      try {
        if (!ctx) {
          ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = muted ? 0 : .8; out.connect(ctx.destination);
          [sea, seaF] = noise('lowpass', 900, .3); [tube] = noise('bandpass', 260, 1.6); [rail] = noise('highpass', 2600, .4); [fall] = noise('highpass', 5200, .2);
        }
        ctx.resume();
      } catch { ctx = null; }
    },
    get muted() { return muted; },
    mute(v) { muted = v; if (ctx) out.gain.setTargetAtTime(v ? 0 : .8, ctx.currentTime, .05); },
    quiet() { if (ctx) for (const g of [sea, tube, rail, fall]) g.gain.setTargetAtTime(0, ctx.currentTime, .2); },
    rain(v) { wet = v; },
    update(r) {
      if (!ctx) return; const t = ctx.currentTime, near = Math.max(0, 1 - Math.max(0, r.s) / 22);
      sea.gain.setTargetAtTime(.22 + near * .3, t, .2); seaF.frequency.setTargetAtTime(r.tubed ? 420 : 800 + near * 700, t, .15);
      fall.gain.setTargetAtTime(wet * (r.tubed ? .12 : .5), t, .2);
      tube.gain.setTargetAtTime(r.tubed ? .95 : 0, t, .15); rail.gain.setTargetAtTime(r.state === 'air' ? 0 : r.spray * .55 + r.v * .006 + (r.jolt || 0) * .10, t, .04);
    },
    chime(level = 0) {
      if (!ctx) return; const base = 392 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14][Math.min(6, level)] / 12);
      [1, 1.5, 2].forEach((k, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * .06; o.type = 'triangle'; o.frequency.value = base * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.11, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .5); o.connect(g).connect(out); o.start(t); o.stop(t + .55); });
    },
    // Buttons: a thumb on glass feels nothing, so it hears it. Soft for pointing at a move, firm for choosing one
    tick(firm) {
      if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime, len = firm ? .09 : .035; o.type = 'triangle'; o.frequency.setValueAtTime(firm ? 620 : 980, t); o.frequency.exponentialRampToValueAtTime(firm ? 310 : 760, t + len);
      g.gain.setValueAtTime(firm ? .3 : .11, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02);
    },
    slap(power = 1) {      // the hull coming down on a bump
      if (!ctx) return; const [g, k, s] = noise('lowpass', 520, .8), t = ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.9 * power, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + .22); k.frequency.linearRampToValueAtTime(180, t + .2); s.stop(t + .4);
    },
    whoosh(power = 1) {
      if (!ctx) return; const [g, k, s] = noise('bandpass', 700, .5), t = ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.1 * power, t + .08); g.gain.exponentialRampToValueAtTime(.001, t + 1.1); k.frequency.linearRampToValueAtTime(240, t + 1); s.stop(t + 1.3);
    },
  };
}
