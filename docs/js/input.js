// Keyboard, gamepad and touch, all reduced to: x (-1..1 screen left/right), y (-1 stall..1 pump), act.
export function makeInput(stick, knob, button, picks) {
  const keys = new Set(), touch = { x: 0, y: 0, act: false, press: 0 }, listeners = [];
  const map = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'a', ShiftLeft: 'a', ShiftRight: 'a' }, ask = { KeyZ: 'r', KeyX: 'u', KeyC: 'l', KeyJ: 'r', KeyK: 'u', KeyL: 'l' };      // ask for a turn: r snap, u re-entry, l carve
  let held = null; const heldKeys = new Set(); let call = '', padFlick = false, tapped = false;      // tapped: a press shorter than one frame still counts
  let active = false, padWas = {}, smoothX = 0;
  addEventListener('keydown', e => {
    if (e.target.closest?.('input[type=text],input[type=password],input:not([type]),textarea')) return;      // typing is not playing
    if (active && map[e.code] && !e.target.closest?.('textarea')) { keys.add(map[e.code]); if (map[e.code] === 'a' && !e.repeat) tapped = true; e.preventDefault(); }
    if (active && !e.repeat && ask[e.code] && !e.ctrlKey && !e.metaKey && !e.target.closest?.('textarea')) { call = 'key ' + ask[e.code]; heldKeys.add(e.code); }
    if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) fire('pause');
  });
  addEventListener('keyup', e => { keys.delete(map[e.code]); heldKeys.delete(e.code); });
  addEventListener('blur', () => { keys.clear(); heldKeys.clear(); fire('blur'); });
  const fire = k => listeners.forEach(f => f(k));

  let id = null, ox = 0, oy = 0;
  const zone = stick.parentElement, R = 46;
  zone.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || e.target.closest('button')) return;
    if (id !== null || e.clientX > innerWidth * .62) return;
    id = e.pointerId; ox = e.clientX; oy = e.clientY; stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; stick.classList.add('on');
  });
  addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    let dx = (e.clientX - ox) / R, dy = (e.clientY - oy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    knob.style.transform = `translate(${dx * R}px,${dy * R}px)`; touch.x = Math.abs(dx) < .14 ? 0 : dx; touch.y = Math.abs(dy) < .35 ? 0 : -dy;
  });
  const end = e => { if (e.pointerId === id) { id = null; touch.x = touch.y = 0; knob.style.transform = ''; stick.classList.remove('on'); } };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  // The legs button feels the thumb. Down on it bends the knees; sliding down sinks lower, sliding up stands taller, and right
  // up (or letting go) springs. A thumb that just rests settles to fully low, so tap and hold work without any sliding.
  // Phones that measure real pressure add that in; most report a constant, which is ignored.
  const START = .72, SLIDE = 46; let leg = null, ly = 0, from = 0, slid = false, hard = 0;
  // A quick flick of that same thumb asks for a turn: up, or to either side. A slow slide never does.
  let trail = [], flicked = 0; const flick = e => { trail.push([e.timeStamp, e.clientX, e.clientY]); while (trail.length > 2 && e.timeStamp - trail[0][0] > 110) trail.shift(); const [t, x, y] = trail[0], dx = e.clientX - x, dy = e.clientY - y; if (e.timeStamp - flicked < 450 || e.timeStamp - t > 190 || Math.hypot(dx, dy) < 24) return false; if (Math.abs(dx) > Math.abs(dy) * .9) call = dx > 0 ? 'r' : 'l'; else if (dy < 0) call = 'u'; else return false; flicked = e.timeStamp; return true; };
  for (const b of picks.querySelectorAll('button')) b.addEventListener('pointerdown', e => { call = b.dataset.go; held = e.pointerId; e.preventDefault(); });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (e.pointerId === held) held = null; });
  button.addEventListener('pointerdown', e => { if (leg !== null) return; leg = e.pointerId; ly = e.clientY; from = touch.press = START; slid = false; hard = 0; tapped = true; flicked = -999; trail = [[e.timeStamp, e.clientX, e.clientY]]; button.setPointerCapture?.(leg); button.classList.add('on'); e.preventDefault(); });
  button.addEventListener('pointermove', e => {
    if (e.pointerId !== leg) return; flick(e); const dy = e.clientY - ly; if (!slid && Math.abs(dy) > 7) { slid = true; from = touch.press - dy / SLIDE; }
    if (e.pressure > 0 && e.pressure < 1 && e.pressure !== .5 && e.pointerType === 'touch') hard = Math.max(hard, 1);
    if (slid) { touch.press = from + dy / SLIDE; if (touch.press > 1) { touch.press = 1; from = 1; ly = e.clientY; } else if (touch.press < 0) { touch.press = 0; from = 0; ly = e.clientY; } }
    else if (hard) touch.press = Math.min(1, .35 + e.pressure * 1.1);
  });
  const lift = e => { if (e.pointerId === leg) { leg = null; touch.press = 0; button.classList.remove('on'); } };
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(k, lift);
  zone.addEventListener('contextmenu', e => e.preventDefault());

  return {
    on: f => listeners.push(f),
    set active(v) { active = v; call = ''; tapped = false; keys.clear(); heldKeys.clear(); held = null; touch.press = 0; leg = null; button.classList.remove('on'); smoothX = 0; },
    read(dt) {
      let x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), y = (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0), act = keys.has('a');
      smoothX += (x - smoothX) * Math.min(1, dt * (x ? 9 : 16)); x = Math.abs(smoothX) < .05 ? 0 : smoothX;   // keys ease in like a rail
      if (Math.abs(touch.x) > Math.abs(x)) x = touch.x; if (touch.y) y = touch.y; let press = act ? 1 : 0;
      if (leg !== null) { if (!slid && !hard) touch.press = Math.min(1, touch.press + dt * 1.1); touch.act = touch.press > (touch.act ? .2 : .32); if (touch.act) { act = true; press = Math.max(press, touch.press); } } else touch.act = false;
      if (tapped && !act) { act = true; press = Math.max(press, START); } tapped = false;
      const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
      if (pad) {
        const dz = v => Math.abs(v) < .16 ? 0 : v, b = i => pad.buttons[i]?.pressed;
        const px = dz(pad.axes[0] || 0) || (b(15) ? 1 : 0) - (b(14) ? 1 : 0), py = -dz(pad.axes[1] || 0) || (b(12) ? 1 : 0) - (b(13) ? 1 : 0) || (b(7) ? 1 : b(6) ? -1 : 0);
        if (px) x = px; if (py) y = py; if (b(0) || b(2)) { act = true; press = 1; }
        const rx = pad.axes[2] || 0, ry = pad.axes[3] || 0, far = Math.hypot(rx, ry) > .7; if (far && !padFlick && !(ry > .5 && Math.abs(rx) < .5)) call = Math.abs(rx) > Math.abs(ry) ? rx > 0 ? 'r' : 'l' : 'u'; padFlick = far; if (ry > .5) { act = true; press = Math.min(1, ry); }      // right stick: down sinks, a flick picks the turn
        for (const [i, n] of [[9, 'pause'], [0, 'confirm']]) { if (b(i) && !padWas[i]) fire(n); padWas[i] = b(i); }
      }
      const c = call; call = ''; return { x, y, act, press, call: c, hold: held !== null || heldKeys.size > 0 || padFlick };
    },
  };
}
