// Keyboard, gamepad and touch, all reduced to: x (-1..1 screen left/right), y (-1 stall..1 pump), act.
export function makeInput(stick, knob, button, picks) {
  const keys = new Set(), touch = { x: 0, y: 0, act: false, press: 0 }, listeners = [];
  const map = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'a', ShiftLeft: 'a', ShiftRight: 'a' }, ask = { KeyZ: 'r', KeyX: 'u', KeyC: 'l', KeyJ: 'r', KeyK: 'u', KeyL: 'l', KeyV: 'air', KeyB: 'float', KeyN: 'cut', KeyM: 'lay' }; let sign = false;      // ask for a move: r snap, u re-entry, l carve
  const heldKeys = new Set(); let call = '', padFlick = false, tapped = false, actT = 0, aimed = false;      // tapped: a press shorter than one frame still counts
  let active = false, padWas = {}, smoothX = 0;
  addEventListener('keydown', e => {
    if (e.target.closest?.('input[type=text],input[type=password],input:not([type]),textarea')) return;      // typing is not playing
    if (active && map[e.code] && !e.target.closest?.('textarea')) { keys.add(map[e.code]); if (map[e.code] === 'a' && !e.repeat) tapped = true; e.preventDefault(); }
    if (active && !e.repeat && ask[e.code] && !e.ctrlKey && !e.metaKey && !e.target.closest?.('textarea')) { call = 'key ' + ask[e.code]; heldKeys.add(e.code); }
    if (active && !e.repeat && e.code === 'KeyE' && !e.ctrlKey && !e.metaKey) sign = true;
    if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) fire('pause');
  });
  addEventListener('keyup', e => { keys.delete(map[e.code]); heldKeys.delete(e.code); });
  addEventListener('blur', () => { keys.clear(); heldKeys.clear(); fire('blur'); });
  const fire = k => listeners.forEach(f => f(k));

  let id = null, ox = 0, oy = 0;
  const zone = stick.parentElement, R = 46, layout = { lefty: false };
  zone.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || e.target.closest('button')) return;
    if (id !== null || (layout.lefty ? innerWidth - e.clientX : e.clientX) > innerWidth * .62) return;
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
  const START = .72, SLIDE = 46; let downAt = 0, leg = null, ly = 0, from = 0, slid = false, hard = 0;
  // Sliding right off the middle, slowly or in a flick, points at a move on the ring round the button. Letting go there asks for it,
  // going back to the middle takes it back. In the air there is no time for that: pointing is asking, for as long as you hold.
  const OUT = 30; let point = null, sx = 0, sy = 0; const ring = () => picks.offsetParent !== null;
  const aim = e => { const dx = e.clientX - sx, dy = e.clientY - sy; if (!ring() || Math.hypot(dx, dy) < (point === null ? OUT : OUT - 6)) { point = null; return false; } point = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360; touch.press = Math.max(touch.press, START); return true; };
  button.addEventListener('pointerdown', e => { if (leg !== null) return; leg = e.pointerId; ly = e.clientY; from = touch.press = START; slid = false; hard = 0; tapped = true; point = null; sx = e.clientX; sy = e.clientY; downAt = performance.now(); button.setPointerCapture?.(leg); button.classList.add('on'); e.preventDefault(); });
  button.addEventListener('pointermove', e => {
    if (e.pointerId !== leg || aim(e)) return; const dy = e.clientY - ly; if (!slid && Math.abs(dy) > 7) { slid = true; from = touch.press - dy / SLIDE; }
    if (e.pressure > 0 && e.pressure < 1 && e.pressure !== .5 && e.pointerType === 'touch') hard = Math.max(hard, 1);
    if (slid) { touch.press = from + dy / SLIDE; if (touch.press > 1) { touch.press = 1; from = 1; ly = e.clientY; } else if (touch.press < 0) { touch.press = 0; from = 0; ly = e.clientY; } }
    else if (hard) touch.press = Math.min(1, .35 + e.pressure * 1.1);
  });
  const lift = e => { if (e.pointerId === leg) { if (point !== null && e.type === 'pointerup') call = 'w' + point; point = null; leg = null; touch.press = 0; button.classList.remove('on'); } };
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(k, lift);
  zone.addEventListener('contextmenu', e => e.preventDefault());

  return {
    layout, on: f => listeners.push(f), sign() { sign = active; },
    get point() { return point; }, get resting() { return leg !== null ? performance.now() - downAt : 0; },
    set active(v) { active = v; call = ''; sign = false; tapped = false; keys.clear(); heldKeys.clear(); point = null; touch.press = 0; leg = null; button.classList.remove('on'); smoothX = 0; },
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
        const rx = pad.axes[2] || 0, ry = pad.axes[3] || 0, far = Math.hypot(rx, ry) > .7; if (far && !padFlick && !(ry > .5 && Math.abs(rx) < .35)) call = 'w' + (Math.atan2(rx, -ry) * 180 / Math.PI + 360) % 360; padFlick = far; if (ry > .5) { act = true; press = Math.min(1, ry); }      // right stick: down sinks, a flick picks the turn
        for (const [i, n] of [[9, 'pause'], [0, 'confirm'], [3, 'sign']]) { if (b(i) && !padWas[i]) { if (n === 'sign') sign = active; else fire(n); } padWas[i] = b(i); }
      }
      let drop = false; if (act) { actT += dt; aimed ||= point !== null; } else { drop = actT > 0 && actT < .26 && !aimed && !call; actT = 0; aimed = false; }      // a short tap that points nowhere: never mind
      const c = call, own = sign; call = ''; sign = false; return { sign: own, drop, x, y, act, press, call: c, point, hold: point !== null || heldKeys.size > 0 || padFlick };
    },
  };
}
