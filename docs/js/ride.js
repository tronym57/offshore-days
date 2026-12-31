// Riding the wave: board physics, manoeuvre recognition and judging. No graphics here.
//
// The rider lives on the wave's surface: s (metres ahead of the break) and u (0 trough, 1 lip).
//
// Legs are a spring (comp: 0 standing tall .. 1 fully compressed). Speed is made the way coaches teach it:
// get low as you drop and through the bottom, then extend as you climb. Extending pushes against the
// load of the turn and does work on the board; extending or squatting at the wrong moment takes it away.
// And turns only have power next to the breaking part of the wave, where the lip can throw you back down.
//
// Heading: 0 is straight down the line, positive points up the face, negative points down it.
import { fits, moveOf, rate } from './section.js';
import { LEAD } from './dares.js';
import { T } from './tune.js';
import { FEEL } from './boards.js';
import { Bumps } from './bumps.js';
import { clamp, lerp, smooth, face, heightAt, lipAt, lipReach, faceUnder, lipLine, bend, unbend } from './wave.js';

const G = 9.8, DEG = Math.PI / 180;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

const FAR = -4.35;    // the furthest a cutback comes round: past level, pointing up the wave at the curl
const PUSH = 9;       // how much speed the legs can make
const T_FIT = [.55, 1.35];
const partOf = n => /arrel|Cover-up|Arms up|No hands|Both hands|^Rail grab$/.test(n) ? 'tube' : /\bair\b|oop|540|flip|rotation|rodeo|superman/i.test(n) ? 'air' : /Cutback|cutback|Carv/.test(n) ? 'face' : /Floater|Doggy/.test(n) ? 'over' : 'lip';
// What there is to do inside the barrel, on the same four fields as the grabs. crouch: how low, sink: how fast it lets the foam ball catch up
export const TRICKS = { arms: { name: 'Arms up', pts: 2, crouch: .3, sink: -.75 }, both: { name: 'Both hands', pts: 2.3, crouch: .5, sink: -3.4 }, free: { name: 'No hands', pts: 2, crouch: .34, sink: -.55 }, rail: { name: 'Rail grab', pts: 1.7, crouch: .95, sink: .5 } };
// Holding the line in the barrel. bal: -1 the roof has you .. 1 slipping down the wall. steady() is what a calm thumb would do about it.
const POISE = { arms: 1.15, free: 1.3, both: .8, rail: .6 }, GOLD = .32, FALLS = 1, PULL = .75;
export const steady = r => clamp(-(r.bal || 0) * 1.3 - (r.balV || 0) * .45, -.6, .6);
export const TUBES = { lip: 'arms', snap: 'both', air: 'rail', carve: 'free' };
export class Ride {
  constructor(wave, onEvent = () => {}) {
    this.wave = wave; this.emit = onEvent;
    this.state = 'paddle';          // paddle, popup, ride, float, air, wipe, out
    this.t = 0; this.stateT = 0; this.rideT = 0; this.vMax = 0;
    this.s = 15 + 3.1 * (wave.lead || 0); this.u = .8; this.v = 5; this.head = -.5; this.course = -.5; this.turn = 0;
    this.top = 0; this.revert = 0; this.whirl = 0; this.grab = 0; this.grabKind = ''; this.flip = 0; this.kick = 0; this.pos = [0, 0]; this.normal = [0, 1]; this.slope = 0;
    this.crouch = 0; this.lean = 0; this.act = false; this.spray = 0; this.bumps = new Bumps(); this.bob = this.tip = this.rock = this.jolt = this.give = 0; this.gusts = 1;
    this.points = 0; this.moves = []; this.combo = 0; this.vibe = 0; this.line = null; this.best = null; this.quiet = 9;
    this.sign ??= ''; this.ready = false; this.wishT = 0; this.sig = ''; this.laid = 0; this.laidT = 0; this.arch = 0; this.archT = 0; this.archTube = 0;
    this.tubeT = 0; this.tubed = false; this.tubeDepth = 0; this.foamT = 0; this.bestTube = 0; this.hand = 0; this.deepT = 0; this.inside = 0; this.handT = 0; this.coverT = 0; this.exitT = 0; this.lastTube = 0; this.outT = 0; this.bal = 0; this.balV = 0; this.edge = 0; this.sure = 0; this.held2 = 0; this.sway = null;
    this.cash = 0; this.trick = ''; this.trickT = 0; this.trickMin = 0; this.armsUp = 0; this.calm = 0; this.both = 0; this.dare = null; this.markX = null;
    this.kickT = 0; this.comp = 1; this.compV = 0; this.held = 0; this.sprung = 9; this.popT = 0; this.dip = 0; this.stance = 0; this.flow = 0; this.coil = 0; this.drive = 0; this.driveSum = 0; this.want = 0; this.foot = 0; this.weave = 0; this.crit = 0; this.arc = null; this.back = -9; this.call = null; this.clear = 9; this.sling = 0; this.tail = 0; this.pump = 0; this.y3 = 0; this.maxV = 0; this.beat = 0; this.beatT = 9; this.beats = 0;
    wave.broke = 0; wave.amp = .62;
    this.place();
  }
  get score() { return 10 * (1 - Math.exp(-this.points / this.wave.spot.par)); }
  set(state) { if (state === 'air' || state === 'float') this.lift = this.look(); this.state = state; this.stateT = 0; }

  sizeHere(s = this.s) { return this.wave.size(this.wave.broke + s); }
  point(s, u) {                      // [z, y] in metres
    const { H } = this.wave, h = this.wave.hollowS(s), sn = this.wave.sn(s), p = face(sn, lerp(bend(u, lipLine(sn, h)), Math.min(1, u), this.top), h);      // top: 0 on the wall, 1 up on the crest (floaters, kick-outs)
    return [p[0] * H, p[1] * H * this.sizeHere(s)];
  }
  // The water behind the wave, where there is no wall to ride: height at x along the crest, z toward the beach
  sea(x, z) { const w = this.wave, sn = w.sn(x), h = w.hollowS(x); return Math.max(0, heightAt(sn, z / w.H, h) * w.H * w.size(w.broke + x)); }
  place() {
    if (this.gone) {
      const z = this.gone.z, e = .4, y = (this.sea(this.s, z - e) + this.sea(this.s, z) + this.sea(this.s, z + e)) / 3, k = (this.sea(this.s, z + e) - this.sea(this.s, z - e)) / (2 * e), l = Math.hypot(1, k), g = this.gone; g.y += (y - g.y) * g.ease;
      this.pos = [z, g.y - g.sink]; this.tan = [-1 / l, -k / l]; this.normal = [-k / l, 1 / l]; this.slope = 0; this.room = null; return;
    }
    const e = .02, p = this.point(this.s, this.u), q = this.point(this.s, this.u + e);
    const dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy) || 1e-4;
    this.metric = l / e; this.pos = p; this.tan = [dz / l, dy / l]; this.normal = [dy / l, -dz / l];
    if (this.top > 0) { const k = this.top, z = lerp(this.normal[0], .3, k), n = lerp(Math.max(.1, this.normal[1]), 1, k), m = Math.hypot(z, n); this.normal = [z / m, n / m]; this.tan = [-n / m, z / m]; }      // up on the crest the board sits level
    this.slope = this.tan[1]; this.clearance();
  }

  // --- judging -------------------------------------------------------------
  // What suits the wave where a turn asked for now would come
  get fits() { const w = this.wave; if (this.state !== 'ride') return []; const D = this.dare, T0 = D && (D.x - w.broke - this.s) / Math.max(5, this.v * Math.cos(this.course)) - (LEAD[D.move] || 0); if (this.tubed) return D?.tube && D.x - w.broke - this.s < 7 && !this.trick ? [D.move] : []; if (this.ending) return ['lip'];
    if (D && !D.tube && T0 < 1 && T0 > -.45 && !w.closing) return T0 < .22 ? [D.move] : [];      // a bonus trick: nothing just before, and its light when it is time to choose it
    if (w.closing) return []; const used = {}; for (const m of this.moves) { const k = moveOf(m.name); used[k] = (used[k] || 0) + 1; } return fits(w.kind(w.broke + this.s + w.peel * .7), w.sn(this.s), used, this.v); }
  // The end section: the wall ahead is standing up to come down all at once, and there is still time to go and hit it
  get ending() { const w = this.wave; return w.up > .1 && w.sn(this.s) > LANDS && this.state === 'ride' && !this.tubed; }
  look() { const w = this.wave; return [w.up > .1 && !this.tubed ? 'close' : w.kind(w.broke + this.s), w.sn(this.s)]; }
  // The right turn for the section pays clearly more, the wrong one less, and says why. Whatever was lit when you chose it is right.
  suits(name, sign) {
    const k = moveOf(name); if (!k) return [0, '']; if (/^Roundhouse/.test(name)) return [this.cutFit || 0, ''];
    let r = rate(k, ...((k === 'air' || k === 'float' ? this.lift : this.spot) || this.look())); const a = this.asked;
    if (a && this.t - a.t < 6 && a.lit && a.kind === (k === 'spin' ? 'carve' : k)) r = [1, '']; if (sign && r[0] < 0) r = [0, '']; if (k === 'cut') this.cutFit = Math.max(0, r[0]); return r;
  }
  award(name, base, quality = 1, note = '', more = {}) {
    const [fit, why] = this.suits(name, more.sign); quality *= fit > 0 ? T_FIT[1] : fit < 0 ? T_FIT[0] : 1; if (why) note = why; if (fit) more = { ...more, fit };
    const seen = this.moves.filter(m => m.name === name).length;
    const full = base * quality * Math.pow(.72, seen), pts = full > BIG ? BIG + (full - BIG) * .4 : full; const x = this.wave.broke + this.s, span = this.markX === null ? [x, x] : Array.isArray(this.markX) ? this.markX : [this.markX, this.markX]; this.markX = null; this.points += pts; this.link(name, pts, base);
    if (/Snap|Re-entry|Layback|Top turn/.test(name) && this.wave.up > .3) this.hitT = this.t;
    this.moves.push({ name, pts, ...more });
    this.emit('move', { name, pts, span, combo: this.combo, quality, note, ...more });
  }
  // --- flow and lines ------------------------------------------------------
  // Moves that follow each other without a pause make a line. Its bonus is only yours once the line has ended and you are still
  // standing: fall and it is gone. Flow (vibe, 0..1) fills with clean and varied moves and with time in the barrel, runs out while
  // you do nothing, and gives you longer to find the next move and more for the line.
  get patience() { return 3.4 + 1.6 * this.vibe; }
  link(name, pts, base) {
    const L = this.line ||= { names: [], sum: 0, parts: new Set(), count: -1, cash: 0 }; L.cash += Math.round(pts * 10) * 10; this.combo = ++L.count; this.quiet = 0;
    const small = /^(Bottom turn|Perfect take-off|Foam climb)$/.test(name), again = L.names.includes(name); L.sum += pts;      // a bottom turn keeps the line alive, and that is all it does
    if (!small) { L.names.push(name); L.parts.add(partOf(name)); }
    this.fill((small ? .025 : .055 + .075 * Math.min(2, pts / 1.6)) * (again ? .45 : 1) * (small ? clamp(pts / .45) : 1));
  }
  fill(d) { this.vibe = clamp(this.vibe + d); if (this.vibe >= 1 && !this.ready) { this.ready = true; this.emit('flow', {}); } }
  // --- signature moves -----------------------------------------------------
  // Full flow readies the one move that belongs to this surfer. Asking for it is enough: it waits for the first moment it can
  // be done, sets itself up, and is paid for with most of the flow.
  signing(dt, input) {
    if (input.sign && this.ready && this.sign) this.wishT = 6; if (this.wishT > 0 && !this.ready) this.wishT = 0;
    if (this.wishT > 0) {
      this.wishT -= dt; if (this.state === 'ride' && !this.call?.turning && !this.call?.sign) {
        if (this.sign === 'arch') { if (!this.arc || Math.abs(this.turn) < 2.2) { this.call = null; this.archT = 1.9; this.archTube = 0; this.spend(); } }
        else if (!this.tubed && !this.wave.closing && this.wave.sn(this.s) > (this.sign === 'layback' ? .5 : .2)) { this.ask(this.sign === 'layback' ? 'lay' : 'air'); if (this.call) this.call.sign = true; }
      }
    }
    if (this.state !== 'ride') this.archT = 0;
    if (this.archT > 0) { this.archT -= dt; if (this.tubed) this.archTube += dt; if (this.archT <= 0) this.award('Soul arch', 3 + 1.5 * this.archTube, clamp(this.v / 9, .75, 1.25), this.archTube > .8 ? 'In the barrel' : '', { sign: true }); }
    this.arch += clamp((this.archT > .2 ? 1 : 0) - this.arch, -dt * 4, dt * 3.4);
    this.laidT = Math.max(0, this.laidT - dt); this.laid += clamp((this.laidT > 0 && this.state === 'ride' ? 1 : 0) - this.laid, -dt * 3.4, dt * 5);
  }
  spend() { this.ready = false; this.wishT = 0; this.vibe = .3; this.emit('sign', { name: SIGNS[this.sign].name }); }
  // In the air the whole move is laid out over the time there is, so it always comes round in time for the landing
  flourish(dt) {
    const k = this.far = Math.max(this.far || 0, this.stateT / (this.stateT + this.aloft())), was = this.spin, bell = smooth(.1, .3, k) * (1 - smooth(.66, .86, k)), rodeo = this.sig === 'rodeo';
    this.spin = (-.55 - this.air0 - (rodeo ? Math.PI * 2 : 0)) * smooth(.04, .92, k); this.spinV = (this.spin - was) / dt; this.head = this.air0 + this.spin; this.turn = this.spinV;
    if (rodeo) { this.flip = Math.PI * 2 * smooth(.05, .9, k); this.grabKind = 'Indy'; this.grab = bell; } else { this.kick = bell; this.kickT2 += dt * bell; }
  }
  // What the line is worth on top of its moves: more for every link, and for every other part of the wave it takes in
  get bonus() { const L = this.line; return !L || L.names.length < 2 ? 0 : L.sum * (.06 * Math.min(L.names.length - 1, 6) + .05 * (L.parts.size - 1)) * (.7 + .6 * this.vibe); }
  // The points of the game itself: a move is worth its hundreds, and a line is multiplied by how many different moves are in it.
  // They are yours when the line has ended, not before. Falling costs you the line.
  get times() { return this.line ? clamp(new Set(this.line.names).size, 1, 10) : 1; }
  bank() {
    const L = this.line, b = this.bonus, times = this.times, cash = L ? Math.round(L.cash / 10) * 10 * times : 0; this.cash += cash; this.line = null; this.combo = 0; if (!b) return; const before = this.score; this.points += b;
    const o = { names: L.names, bonus: this.score - before, n: L.names.length, cash, times }; if (!this.best || o.cash > this.best.cash) this.best = o; this.emit('line', o);
  }
  flowing(dt) {
    const s = this.state; if (s !== 'ride' && s !== 'float' && s !== 'air') return;
    if (this.tubed) { this.quiet = 0; this.fill(dt * (.09 + .15 * this.tubeDepth)); return; }
    if (s !== 'ride') return; this.quiet += dt; if (this.quiet > 1.6) { this.vibe = Math.max(0, this.vibe - dt * .085); if (this.vibe < .5) this.ready = false; } if (this.line && this.quiet > this.patience) this.bank();
  }
  // A turn is one continuous arc in one direction. It is named by where and how it was drawn.
  trackArc(dt) {
    const dir = Math.abs(this.turn) > .5 ? Math.sign(this.turn) : 0, a = this.arc;
    if (a && (dir !== a.dir)) { a.gap += dt; if (dir === -a.dir || a.gap > .16) { this.judgeArc(a); this.arc = null; } }
    if (!this.arc && dir) this.arc = { dir, from: this.head, swing: 0, lo: 1, hi: -1, v: this.v, act: 0, t: 0, gap: 0, s: this.s, near: 99, x: this.wave.broke + this.s, at: this.look(), crit: 0, drive: 0, call: '' };
    if (this.arc) {
      const b = this.arc; if (dir < 0 && this.call?.turning) { b.call = this.call.kind; b.sign = this.call.sign; } b.swing += this.turn * dt; b.lo = Math.min(b.lo, this.u); if (this.u > b.hi) b.x = this.wave.broke + this.s; b.hi = Math.max(b.hi, this.u);
      b.v = Math.max(b.v, this.v); b.t += dt; if (this.act) b.act += dt; b.near = Math.min(b.near, this.s); if (this.u > .6) b.crit = Math.max(b.crit, this.crit); b.drive += Math.max(0, this.drive) * dt;
    }
  }
  judgeArc(a) {
    this.spot = a.at; if (this.tubed || this.state !== 'ride') return; this.markX = a.x; this.name(a); this.markX = null;
  }
  name(a) {
    const deg = Math.abs(a.swing) / DEG, to = this.head / DEG, from = a.from / DEG;
    const legs = lerp(.55, 1.3, smooth(-1.4, 2, this.flow)), speed = clamp(a.v / 11, .5, 1.35) * legs, pocket = lerp(.5, 1.45, a.crit), where = a.crit > .7 ? 'In the pocket' : a.crit < .3 ? 'Too far out on the shoulder' : '';
    if (a.dir > 0) {
      if (this.rideT - this.back < 2.6 && deg > 75) { const hit = from < -188 && a.hi > .66; this.back = -9; this.award('Roundhouse cutback', hit ? 2.6 : 1.5, speed, hit ? 'Off the lip' : ''); }
      else if (deg > 55 && a.lo < .34 && from < -12) this.award('Bottom turn', .45, speed / legs * (1 + Math.min(1, a.drive / 2.5)), a.drive > 1.7 ? 'Full drive' : '');
      return;
    }
    if (a.call && a.hi > .58 && deg > 50) {                     // the turn you asked for
      this.dip = 1; const q = speed * pocket;
      if (this.whirl > 0 && this.whirled === a.call) { this.whirled = ''; return this.award(a.call === 'snap' ? 'Snap reverse' : 'Carving 360', 3.3, a.call === 'snap' ? q : speed * lerp(.85, 1.25, a.crit), where); }
      if (a.call === 'cut') { this.back = this.rideT; return this.award('Cutback', 1.9, speed * clamp(deg / 130, .8, 1.3)); }
      if (a.sign) this.award('Long layback', 5, clamp(q, .8, 1.5), where, { sign: true }); else if (a.call === 'lay') this.award('Layback hack', 3, q, where); else if (a.call === 'snap') this.award('Snap', 2.4, q, where); else if (a.call === 'lip') this.award('Re-entry', 2.4, q * (a.hi > .9 ? 1 : .8), where); else this.award('Carve', 2, speed * lerp(.8, 1.25, a.crit), '');
      return;
    }
    if (a.hi > .8 && from > 22 && deg > 60 && to > -150) {      // further round than that it is no turn off the top but the first half of a roundhouse, wherever it began
      if (this.dip > .64) return;                              // hanging on the lip is not a turn: it has to come up from below
      this.dip = 1;
      const steep = clamp(from / 60, .6, 1.3), q = speed * pocket * steep;
      if (deg > 165 && a.act > .3) this.award('Layback hack', 3, q, where);
      else if (a.act > .1 && a.t < .9) this.award('Snap', 2.3, q, where);
      else if (a.hi > .93) this.award('Re-entry', 1.9, q, where);
      else this.award('Top turn', 1.2, q, where);
    } else if (deg > 95 && to < -98) { this.back = this.rideT; this.award('Cutback', 1.8, speed * clamp(deg / 130, .8, 1.3)); }
    else if (deg > 75) this.award('Carve', .8, speed);
  }

  wipe(why) {
    if (this.state === 'wipe' || this.state === 'out') return;
    this.tubed = false; this.trick = ''; this.why = why; this.set('wipe'); this.points *= .85; const lost = this.line?.names.length || 0; this.line = null; this.vibe = 0; this.emit('wipe', { why, lost });
  }
  finish(how) { if (this.state !== 'out' && this.state !== 'wipe') { this.uncover(); this.closeTube(true); this.bank(); this.set('out'); this.emit('out', { how }); } }
  uncover() { const t = this.coverT; this.coverT = 0; if (t > .6 && !this.tubed) this.award('Cover-up', 1 + 1.1 * Math.min(t, 2.5), 1); }
  closeTube(clean) {
    if (!this.tubed) return;
    if (clean) this.endTrick(true); this.trick = ''; this.tubed = false; const t = this.tubeT, twice = this.inside > 1 && t > .5, sure = this.held2 / Math.max(1, t);
    if (clean && t > .5) {
      this.bestTube = Math.max(this.bestTube, t);
      this.award(twice ? 'Double barrel' : t > 4 || this.deepT > 2 ? 'Deep barrel' : t > 1.6 ? 'Barrel' : 'Cover-up', 1.2 + 2.3 * t + .8 * this.deepT + (twice ? 1.5 : 0), (1 + .35 * smooth(.3, .9, this.tubeDepth)) * (1 + .3 * sure), twice ? 'Out and back in' : sure > .5 ? 'Held the line' : this.deepT > 1 ? 'From way back' : '', { sure });
      if (t > 1.6) this.emit('spit', {});
    }
    this.lastTube = clean ? t : 0; this.tubeT = 0; this.tubeDepth = 0; this.deepT = 0; this.clear = 0; this.arc = null; this.sure = this.held2 = 0; this.sway = null;
  }

  // --- in the barrel -------------------------------------------------------
  // Hold a field of the ring and the body does it for as long as you hold. Standing tall lets the foam ball come closer: deep pays, too deep ends it.
  tubing(dt, input, off) {
    const want = TUBES[input.call], can = this.tubed && this.tubeT > .3 && this.archT <= 0 && !off && !this.wave.closing, x = this.wave.broke + this.s;
    if (want && can && want !== this.trick) { this.endTrick(); this.trick = want; this.trickT = 0; this.trickMin = .75; this.trickX = x; this.emit('trick', { name: TRICKS[want].name }); }
    if (this.trick) { this.trickT += dt; this.trickMin -= dt; if (!can || !input.hold && this.trickMin < 0) this.endTrick(); }
    const on = k => clamp(this.trick === k ? 1 : 0); this.armsUp += clamp(on('arms') - this.armsUp, -dt * 4.5, dt * 5); this.calm += clamp(on('free') - this.calm, -dt * 4.5, dt * 5);
    this.both += clamp(on('both') - this.both, -dt * 4.5, dt * 5);
    if (on('rail')) { this.grabKind = 'Rail'; this.grab = Math.min(1, this.grab + dt * 12); }
  }
  // The pull grows the longer you are inside. Hands off is fine for a short barrel; in a long one the stick has to answer. A hand in the wall or on the rail steadies you.
  get poised() { return this.state === 'ride' && this.tubed && this.tubeT > .5 && this.archT <= 0 && !this.spat && !this.wave.closing && !this.leaving && (this.wave.spot.poise ?? this.wave.spot.chop > 0); }
  poise(dt, x) {
    if (!this.poised) { this.bal -= this.bal * Math.min(1, dt * 4); this.balV = this.edge = 0; return false; }
    const t = this.tubeT - .5; this.sway ??= (this.wave.broke + this.s) * 1.3;      // may start late: after a soul arch, or when you change your mind about leaving
    const hard = lerp(.4, 1, smooth(0, 5, t)) * (this.trick ? POISE[this.trick] ?? 1 : 1 - .4 * this.hand), push = (Math.sin(t * 1.5 + this.sway) + .6 * Math.sin(t * 2.7 + this.sway * 2)) * PULL;
    this.balV += ((push + 1.5 * this.bal) * hard + x * 2.4 - this.balV) * Math.min(1, dt * 7); this.bal = clamp(this.bal + this.balV * dt, -1, 1); if (Math.abs(this.bal) === 1) this.balV = 0;
    this.edge = Math.abs(this.bal) > .97 ? this.edge + dt : Math.max(0, this.edge - dt * 2);
    this.sure = clamp(this.sure + (Math.abs(this.bal) < GOLD ? .5 : -1.1) * dt); this.held2 += this.sure * dt;
    if (this.edge > FALLS) { this.wipe(this.bal < 0 ? 'Too high, and the lip took you' : 'You slipped off your line'); return true; }
    return false;
  }
  endTrick(light) {
    const k = this.trick, t = this.trickT, T0 = TRICKS[k]; if (!k) return; this.trick = ''; if (t < .5) return;
    this.markX = [this.trickX, this.wave.broke + this.s]; this.award(T0.name, T0.pts, lerp(.5, 1.3, smooth(.5, 2.4, t)) * lerp(.85, 1.25, clamp(-this.wave.sn(this.s) / 3.5)) * (light ? 1.2 : 1), light ? 'Held into the light' : '', { trick: k, held: t });
  }

  // --- one step --------------------------------------------------------------
  // input: x steer (-1 up the face .. 1 down it), y (1 pump .. -1 stall), act (button held)
  step(dt, input) {
    const w = this.wave; this.t += dt; this.stateT += dt;
    const pressed = input.act && !this.act, released = !input.act && this.act; this.act = input.act; this.press = input.act ? input.press ?? 1 : 0;
    this.held = input.act ? this.held + dt : this.held; if (pressed) { this.held = 0; this.pressU = this.u; }
    // Pumping is the legs alone: hold and the board sinks down the wall, let go and it springs back up, faster. The stick stays
    // still. It only counts as pumping if you start it while running along the wall, not half way up to the lip.
    if (pressed) this.beat = this.state === 'ride' && !this.tubed && Math.abs(input.x) < .3 && Math.abs(this.head) < .75 && this.u > .12 && this.u < .9 ? 1 : 0;
    if (Math.abs(input.x) > .3 || this.state !== 'ride' || this.tubed) this.beat = 0; this.beatT = input.act ? 0 : this.beatT + dt; if (this.beatT > .9) { this.beat = 0; this.beats = 0; }
    if (input.drop) this.abort(); if (pressed && this.tubed) this.handT = 1.3; this.handT = Math.max(0, this.handT - dt); if (this.state !== 'ride') this.coverT = 0;
    this.sprung = released && this.held > .12 && !this.tubed ? 0 : this.sprung + dt; this.popT = Math.max(0, this.popT - dt);
    w.use(); w.tick(dt); const live = this.state !== 'paddle' && this.state !== 'popup';
    w.amp = Math.min(1, w.amp + dt * .13);
    // Waves never peel evenly. Here they wait a little for a surfer in the pocket and hurry one who runs away.
    w.H = w.H0 * T.height; const sn = w.sn(this.s), rush = clamp((w.pace(w.broke + 2) - 1) * 3), wait = 1 + (1 - rush * .55) * (lerp(.54, 1.12, smooth(-.5, 3.2, sn)) - 1) * T.patience * w.patience * (input.y < 0 ? 1 + .72 * input.y : 1);      // stalling asks for the foam, so then the wave does not wait
    // The hollow stretch is about to end while you are still deep: the closing barrel blows you out of it, rather than burying you
    this.spat = this.tubed && this.state === 'ride' && !w.closing && (this.spat || this.tubeT > .5 && w.hollowS(0) < Math.min(.92, this.tubeH - .1) && w.hollowS(this.s) > .4); this.tubeH = this.tubed ? Math.max(this.tubeH || 0, w.hollowS(0)) : 0;      // only once the section is past its best: not every barrel is a perfect one
    this.clear += dt; { const goal = w.spot.peel * T.peel * w.pace(w.broke + 2) * (w.closing ? 1 : this.again ? 1.12 : live && this.clear < 1.4 && w.gone(this.s) < w.spot.peel * 1.6 ? .3 : this.spat ? .12 : this.tubed ? 1 : live ? lerp(Math.max(.15, wait), 1.03, smooth(.4, .8, w.hollowS(this.s)) * (input.y < 0 ? 1 : .3)) : 1); w.peel += (goal - w.peel) * Math.min(1, dt * 4); }      // eased, or the break would lurch toward the surfer
    if (w.closing && this.state === 'out') this.runOut();
    if (released && live && this.beat && this.held > .06) { const good = this.held > .2 && this.held < .95; this.beats = good ? this.beats + 1 : 0; this.emit('pump', { good, late: this.held >= .95 }); }
    w.broke += w.peel * dt;
    if (live && this.state !== 'wipe' && this.state !== 'out') { this.rideT += dt; this.vMax = Math.max(this.vMax, this.v); }
    this.spray = Math.max(0, this.spray - dt * 4);
    this.signing(dt, input); this[this.state](dt, input, pressed, released); this.flowing(dt); this.bumps.step(this, dt);
    if (this.state !== 'ride') { this.comp = this.crouch; this.compV = 0; this.drive = 0; this.foot *= 1 - Math.min(1, dt * 4); }
    this.top = clamp(this.top + (this.state === 'float' || this.state === 'out' ? dt * 4 : -dt * 3.2)); this.revert -= this.revert * Math.min(1, dt * 5); this.whirl = Math.max(0, this.whirl - dt * (this.whirled === 'carve' ? 5.6 : 7.4)); if (this.state !== 'air') { this.grab = Math.max(0, this.grab - dt * 7); this.kick = 0; }
    if (this.state !== 'air') this.place();
    this.maxV = Math.max(this.maxV, this.state === 'ride' ? this.v : 0);
  }

  // The wave picks you up. Best moment to stand: just before the break reaches you.
  static WINDOW = [8.6, 5.2];
  paddle(dt, input, pressed) {
    this.s -= dt * 3.1; this.u = lerp(.62, .9, smooth(15, 6, this.s)); this.head = -.55; this.crouch = 1;
    const late = this.s < 2.6;
    if (late) return this.wipe('You never stood up, and the lip took you');      // nobody stands up for you
    if (pressed) {
      const [a, b] = Ride.WINDOW, miss = this.s > a ? this.s - a : this.s < b ? b - this.s : 0;
      const q = clamp(1 - miss / 4);
      this.takeoff = q; this.set('popup');
      this.emit('takeoff', { quality: q, label: q > .97 ? 'Perfect take-off' : this.s > a ? 'Early take-off' : 'Late drop' });
    }
  }
  popup(dt) {
    const k = clamp(this.stateT / .55); this.crouch = lerp(1, .55, k); this.v = lerp(5, 7.5 + this.takeoff * 3, k);
    this.head = this.course = lerp(-.55, -.8, k); this.u -= this.v * .62 * dt / this.metric * k; this.s -= dt * 1.4;
    if (k >= 1) { this.set('ride'); if (this.takeoff > .97) this.award('Perfect take-off', .5); }
  }

  // How much the legs should be bent right now if the player leaves them alone.
  posture(x, y) {
    const c = this.course, u = this.u;
    if (this.arch > .1) return this.tubed && this.clear < 1.75 ? .3 : .02;
    if (this.tubed) return this.leaving ? .5 : .7;
    if (this.turn < -.8 && u > .62) return this.arc && this.arc.swing < -.95 ? .12 : .72;       // top turn: coil, then push the tail through
    if (this.turn > .7 && u < .42) return .82;                                                  // bottom turn: stay low while the board comes round
    if (y > 0 && Math.abs(x) < .12) return this.course + this.turn * .16 > 0 ? .06 : .74;   // pumping: sink over the top of each S, push as the board curves back up
    if (c > .16) return u > .82 ? .66 : .1;                                                     // climb tall, then soak up the lip
    if (c < -.16) return u < .3 ? .8 : .58;                                                     // sink with the drop
    return .34;
  }
  legs(dt, x, y) {
    // Held: load the spring. Let go: it pushes back, harder the more it was loaded.
    const goal = this.trick ? TRICKS[this.trick].crouch : this.act ? this.tubed ? Math.min(this.press, .76) : this.press : this.sprung < .38 ? 0 : this.posture(x, y), stiff = (this.sprung < .38 ? 210 : 120) * T.spring;
    this.compV += ((goal - this.comp) * stiff - this.compV * (this.sprung < .38 ? 19 : 17) * Math.sqrt(T.spring)) * dt;
    const old = this.comp; this.comp = clamp(this.comp + this.compV * dt, -.04, 1); if (this.comp === 1 || this.comp < -.03) this.compV = 0;
    this.coil = this.act ? this.press * clamp(this.held / .45) * (1 - .6 * smooth(1.4, 2.8, this.held)) : this.coil * (1 - Math.min(1, dt * 2.5));
    const ext = (old - this.comp) / dt;                                     // + while standing up
    // Work done = leg speed x load. Load is highest while the path curves up the wall, lowest going over the top.
    const climb = this.beat && this.sprung < .5 ? 1 : clamp(this.course * 2 + this.turn * .28, -1, 1);   // -1 dropping away .. 1 curving up the wall
    const load = clamp(.55 + this.turn * this.v / 32, .1, 1.5), wall = this.u < -.15 ? .25 : lerp(.6, 1, smooth(-.15, .25, this.u));
    const skill = this.sprung < .5 ? .45 + .55 * this.coil : y > 0 ? .55 : .3;
    this.drive = ext > 0 ? ext * climb * load * wall * PUSH * T.pump * FEEL.pump * skill * (this.beat && this.sprung < .5 ? .8 : this.u > .8 ? .4 : 1) : ext * Math.max(0, climb) * load * (this.act ? 2.4 : .5);
    return this.drive;
  }

  // A turn you asked for by name. The board gets itself to the right height on the wall and then turns the way that move is
  // drawn: a snap whips round short of the lip, a re-entry goes straight up and comes back down with it, a carve is one long arc.
  ask(kind) { if (kind === 'spin') { if (this.call?.kind === 'carve') { if (!this.call.whirl) this.ask('carve'); } else { this.ask('carve'); if (this.call?.kind === 'carve') this.call.whirl = true; } return; }
    const c = this.call; if (c && c.kind === kind && (kind === 'snap' || kind === 'carve') && c.t > .12 && !c.whirl) { c.whirl = true; if (c.turning) this.whirlNow(kind); return; }      // asked for twice: keep it going, all the way round
    if (this.state === 'ride' && !this.tubed && MOVES[kind] && !this.call?.turning) { this.call = { kind, t: 0, turning: false, low: kind !== 'cut' && this.u > .6 && this.head < .3 }; this.beat = 0; this.asked = { kind, t: this.t, lit: this.fits.includes(kind) }; this.emit('call', { kind }); } }
  // Changed your mind: the board goes back to your thumb, wherever it is in the move. Only a signature move that has begun runs to its end.
  abort() {
    if (this.state === 'float') { this.drop = true; return this.emit('abort', {}); }
    if (this.state !== 'ride' || this.call?.sign && this.call.turning || !this.call && !(this.wishT > 0)) return;
    this.call = null; this.wishT = 0; this.whirl = 0; this.popT = 0; this.emit('abort', {});
  }
  whirlNow(kind) { this.whirl = Math.PI * 2; this.whirled = kind; this.spray = 1; }
  calling(dt, x) {
    const c = this.call, m = MOVES[c.kind]; c.t += dt;
    if (c.home) return this.homeward(dt, c, x);
    if (this.tubed || c.t > (c.turning ? 1.6 : c.kind === 'float' ? 4.5 : 3.4) || !c.turning && x > .7 && c.t > .5 && !c.low && !c.sign) { this.call = null; return x; }
    if (c.kind === 'air' && !c.low && this.u > .8 && this.course > .3) { this.popT = .15; this.popAt = 1; if (this.u > .95) { c.kind = 'lip'; c.sign = false; } return 0; }      // up and off the lip; too slow for that, and it becomes a re-entry
    if (c.kind === 'float' && !c.low) { const near = this.wave.sn(this.s) < 2; return clamp((this.head - (near ? .75 : clamp((.62 - this.u) * 2.5, -.4, .4))) * 3, -1, 1); }      // wait high on the wall for the lip to come, then up onto it
    if (c.sign && c.kind === 'air' && this.u > .3) this.v += dt * 2.2;      // you are in full flow: the speed is there
    if (c.turning) { if (c.sign) { this.laidT = .3; this.spray = 1; } if (this.head < (c.sign ? -1.45 : m.end)) { if (c.kind === 'cut' && this.wave.sn(this.s) > .7 && !this.wave.closing) { c.home = 1; c.t = 0; return this.homeward(dt, c, 0); } this.call = null; return x; } return 1; }
    // Asked for beside the foam, where there is no wall to turn on: run out in front first, and turn where it works
    const room = c.kind === 'cut' ? .6 : c.kind === 'air' || c.sign ? -9 : 0;
    if (!c.sign && this.wave.sn(this.s) < room && (c.wait = (c.wait || 0) + dt) < 2.6 && !(this.wave.up > .1)) { c.t -= dt; this.v += Math.max(0, this.wave.peel * 1.25 - this.v) * dt * .8; return clamp((this.head - clamp((.5 - this.u) * 1.6, -.35, .35)) * 3, -1, 1); }
    // Asked for early at the end section: stay in front of it, and go up in time to meet the lip
    if (this.wave.up > .1 && c.kind !== 'cut' && this.wave.gone(this.s) > this.wave.spot.peel * .85) { c.t -= dt; this.v += Math.max(0, this.wave.peel * 1.15 - this.v) * dt; return clamp((this.head - clamp((.42 - this.u) * 1.6, -.5, .35)) * 3, -1, 1); }
    if (this.wave.up > .1 && !this.tubed) { if (c.low && this.wave.gone(this.s) < this.wave.spot.peel * 1.3) c.low = false; if (!c.turning) this.v += Math.max(0, 10 - this.v) * dt * 2.5; }      // the end section does not wait
    if (c.low) { if (this.u < .46) c.low = false; return clamp((this.head + .8) * 3, -1, 1); }
    if (this.u > m.at && this.head > .3 || c.kind === 'cut' && (this.u > .5 && this.head > .12 || this.u > .7)) { c.turning = true; c.t = 0; if (c.sign) this.spend(); if (c.whirl) this.whirlNow(c.kind); return 1; }
    return clamp((this.head - m.up) * 3, -1, 1);
  }

  // The second half of a roundhouse. Out on the shoulder a cutback is only worth it if it takes you all the way home: back along the
  // wall to the foam (1), up at it, or only near it where the wave is hollow and the lip would land on you (2), and thrown round down the line again by the push of it (3). Too close to the curl for that, it stays a cutback.
  // Steering up the wall sends you back at once: how close you let the foam come is yours to choose.
  homeward(dt, c, x) {
    const sn = this.wave.sn(this.s), w = this.wave, hollow = Math.max(w.hollowS(this.s), w.hollowS(0), w.hollowS(w.peel * 1.2)) > .5, to = v => { c.want = clamp((v - this.head) * 4, -3.2, 3.2); };
    if (this.tubed || this.wave.closing || c.t > 5) { this.call = null; return 0; }
    if (c.home < 3) this.v += Math.max(0, Math.max(w.peel * .8, 5.4) - this.v) * dt * 7;      // a drawn-out turn keeps its glide
    if (c.home < 3 && x < -.6) { c.home = 3; c.t = 0; }
    if (c.home === 1) { to(-Math.PI - clamp((.55 - this.u) * 2, -.4, 1)); if (sn < (hollow ? 2.1 : 2.3)) c.home = 2; }
    if (c.home === 2) { to(hollow ? -3.85 : -4.2); if (this.u > .72 && this.head < -3.35 || sn < (hollow ? 1 : -.2)) { c.home = 3; c.t = 0; } }
    if (c.home === 3) { c.want = 3.8; this.v += Math.max(0, this.wave.spot.peel * T.peel * 1.4 - this.v) * dt * 2.6; if (this.head > -.45 || c.t > 1.8) this.call = null; }
    return 0;
  }

  // The whole wall is coming down. You can be out over the back already, take one last hit off it, or point at the beach and
  // let the whitewater push you in. Anything else ends under it.
  shut(dt, input, sn) {
    if (this.tubed) { if (sn < TUBE_LIMIT + .4) { this.wipe('The barrel closed out on you'); return true; } if (sn < -1.5 || !this.infront()) return false; }
    // Going for it: whoever asked for a turn, or is steering up at the lip, gets the time until it lands, and the hit if they got up there
    const goes = !this.tubed && (this.call ? this.call.kind !== 'cut' && !this.call.home : input.x < -.25 && this.head > -.3 && !this.arc?.done);
    if (goes && sn > LANDS && !(this.call?.turning && this.head < -.4)) return false;
    if (goes && this.u > .5) return this.smash();
    if (sn > .05 || sn > -.55 && this.u > .3 && this.head > .1 && !this.call) return false;      // still on the way up to the lip
    if (sn > -.8 && (this.call || this.turn < -1.2 && this.u > .55 && this.head > -.5)) return false;      // let the turn happen
    const a = this.arc, turning = this.turn < -1.2 && this.u > .55 || this.t - (this.hitT ?? -9) < 2.4;
    if (turning) return this.smash();
    const door = this.tubed || this.clear < 2.5;      // straight out of the barrel, through the gap that is left before the curtain lands
    if (this.infront()) { if (door) this.award('Doggy door', 1.8, clamp(this.v / 9, .7, 1.3)); this.foamy = true; this.finish(door ? 'Out through the doggy door as it closed' : 'It closed out, and you rode the foam in'); return true; }
    if (sn > LANDS) return false;      // the lip is on its way down but has not landed: there is still time to turn for the beach
    if (input.x > .25) { this.foamy = true; this.finish('It closed out, and you rode the foam in'); return true; }      // caught on the way out: rough, but on your feet
    this.wipe('The wave closed out on you'); return true;
  }
  // Out past the line where the lip is about to land, or getting there before it does
  // Pointing at the beach is what counts: with the nose down and some speed there is still a gap under the falling curtain.
  smash() { this.award('Close-out hit', 3.2, clamp((this.arc?.v || this.v) / 11, .7, 1.35), 'Last section'); this.call = null; this.foamy = true; this.spray = 1; this.finish('You smashed the end section'); return true; }
  infront() { const w = this.wave, H = w.H, h = w.hollowS(0), t = Math.sqrt(2 * H / G); if (this.course < -.55 && this.v > 4.5) return true; return this.pos[0] - Math.sin(this.course) * this.v * t > lipAt(-1.7, 1, h)[0] * H + .3; }
  // Water is solid. Where the wall or the lip hangs over the surfer, the body leans out and gets down until it fits underneath.
  // duck: how far it tips toward the beach, shove: how far it is held off the wall, squash: no room at all.
  // body: from the board to the top of the head as last drawn (x along the wave, y up, z to the beach), or a guess when nothing is drawn.
  clearance() {
    const w = this.wave, H = w.H, sn = w.sn(this.s), h0 = w.hollowS(this.s), on = this.state === 'ride' || this.state === 'air' || this.state === 'float'; let best = [0, 0], fits = true, out = 0;
    if (on && sn < 4 && (this.u > .4 || lipReach(sn, h0) > .04)) {
      let B = this.body; if (!B) { let ny = Math.max(.22, this.normal[1]), nz = this.normal[0]; const l = Math.hypot(ny, nz), tall = lerp(1.5, 1.05, clamp(this.crouch)); B = [0, ny / l * tall, nz / l * tall]; }
      const at = w.sn(this.s + B[0]), h = w.hollowS(this.s + B[0]), k = H * w.size(w.broke + this.s + B[0]), reach = lipReach(at, h), z = this.pos[0], y = this.pos[1], len = Math.hypot(B[1], B[2]) || 1, ny = B[1] / len, nz = B[2] / len, tall = len + .16, L = [];
      // Crumbling lip: it slides down the wall, so the surfer is on the outside of it, never behind it
      if (h < .62 && reach > .05 && this.state !== 'float') { let need = -9; for (let a = 0; a <= 1.001; a += .1) { const f = lipAt(at, a, h), fy = f[1] * k; if (fy < y + ny * tall + .1 && fy > y - .3) need = Math.max(need, f[0] * H + .12); } out = clamp(need - z, 0, 2.6); }
      for (let u = Math.max(0, Math.min(.6, this.u - .3)); u <= 1.001; u += .04) { const f = face(at, u, h); L.push(f[0] * H, f[1] * k); } if (reach > .04) for (let a = .08; a <= 1.001; a += .092) { const f = lipAt(at, a, h); L.push(f[0] * H, f[1] * k); }
      const side = (pz, py, qz, qy, rz, ry) => (qz - pz) * (ry - py) - (qy - py) * (rz - pz), free = (ang, off) => { const c = Math.cos(ang), q = Math.sin(ang), dy = ny * c - nz * q, dz = ny * q + nz * c, z0 = z + out + this.normal[0] * off, y0 = y + this.normal[1] * off, az = z0 + dz * len * .4, ay = y0 + dy * len * .4, bz = z0 + dz * tall, by = y0 + dy * tall;
        for (let n = 2; n < L.length; n += 2) { const a0 = L[n - 2], a1 = L[n - 1], b0 = L[n], b1 = L[n + 1]; if (side(az, ay, bz, by, a0, a1) * side(az, ay, bz, by, b0, b1) < 0 && side(a0, a1, b0, b1, az, ay) * side(a0, a1, b0, b1, bz, by) < 0) return false; } return true; };
      if (!free(0, 0)) { let cost = 9; fits = false; for (let off = 0; off <= 1.61; off += .2) for (let ang = 0; ang <= 1.41; ang += .1) { const c = ang + off * .8; if (c < cost && free(ang, off)) { cost = c; best = [Math.min(1.5, ang + .08), off]; fits = true; } } }
    }
    this.room = [...best, out]; this.squash = !fits;
  }
  // How close the falling sheet of the lip is to the body, from the knees to the head
  lipGap(sn, h) {
    const w = this.wave, H = w.H, k = H * w.size(w.broke + this.s), tall = this.crouch > .5 ? 1.05 : 1.3; let best = 9;
    for (const f of [.35, .7, 1]) { const z = this.pos[0] + this.normal[0] * tall * f, y = this.pos[1] + this.normal[1] * tall * f; for (let a = .15; a <= 1.001; a += .085) { const q = lipAt(sn, a, h); best = Math.min(best, Math.hypot(q[0] * H - z, q[1] * k - y)); } }
    return best;
  }
  ride(dt, input, pressed, released) {
    const w = this.wave, { H } = w, sn = w.sn(this.s), h = w.hollowS(this.s);
    if (w.closing && this.shut(dt, input, sn)) return;
    this.crit = Math.exp(-Math.pow((sn - .55) / 1.2, 2));      // 1 beside the breaking lip, near 0 out on the shoulder
    const reach = lipReach(sn, h), covered = h > .5 && reach > (this.tubed ? .08 : .14) && sn > -4.9;
    let x = clamp(input.x, -1, 1), y = clamp(input.y, -1, 1); if (input.call) this.ask(input.call); if (this.archT > 0) { this.call = null; this.popT = 0; x *= .3; input = { ...input, x, call: '' }; released = false; } const pull = !this.call && y < -.5 && !w.closing && (this.tubed || sn > -.5 && (h > .45 || w.hollowS(this.s + H * 2.5) > .6)); if (pull && Math.abs(x) < .4) x = 0;      // a thumb pulling down is never quite straight
    this.again = pull && !this.tubed && this.lastTube > .7 && this.clear > .12 && this.clear < 4 && h > .6;      // out of the barrel, and the wall is still hollow: hold back and it covers you again
    // Out of the barrel through the side, under the lip: hold the stick toward the beach. From deep inside you race forward first.
    this.exitT = this.tubed && x > .55 && this.bal > -.3 ? this.exitT + dt : 0; const exit = this.tubed && x > .25 && (w.gone(this.s) < w.spot.peel * 3 || this.exitT > .7), near = sn > -1.1; this.leaving = exit && near;
    if (exit) { if (near && this.infront()) { this.award('Doggy door', 1.8, clamp(this.v / 9, .7, 1.3)); this.foamy = true; return this.finish('Out through the doggy door'); } if (!near) y = 1; }
    { const on = this.tubed && this.tubeT > .25 && (input.act || this.handT > 0) && this.archT <= 0 && !exit && !this.spat && !w.closing && !(TUBES[input.call] || this.trick) || this.trick === 'both'; this.hand += clamp((on ? 1 : 0) - this.hand, -dt * 5, dt * 4); }      // a hand in the wall
    this.tubing(dt, input, exit);
    const asked = this.call; if (asked) { x = this.calling(dt, x); y = this.call?.kind === 'float' && sn > 1.4 && this.v > 7 ? -1 : Math.min(y, 0); } const turning = this.call?.turning && MOVES[this.call.kind];

    // Tube
    if (covered && !this.tubed) {
      const tip = lipAt(sn, 1, h);
      if (this.pos[0] / H < tip[0] + .15 && Math.abs(this.head) < 1.75) { this.inside = this.lastTube > .7 && this.clear > .25 && this.clear < 6 ? this.inside + 1 : 1; this.tubed = true; this.tubeT = this.coverT; this.coverT = 0; this.emit('tube', { again: this.inside > 1 }); }
      else if (reach > .7) return this.wipe('The lip landed on you');
    }
    // A soft lip can fold over you as well. Too small to live in, but you were under it, and that counts
    { const tip = !this.tubed && this.head > -2 && !w.closing && reach > .2 && sn < -.15 && lipAt(sn, 1, h), k = H * w.size(w.broke + this.s), on = tip && tip[0] * H > this.pos[0] + .5 && tip[1] * k > this.pos[1] + .8;
      if (on) this.coverT += dt; else this.uncover(); }
    // The lip weighs tons: if it lands on you, that is the end of the ride
    this.struck = !(exit && near) && (this.tubed && this.tubeT > .15 || !this.tubed && sn < -.6 && this.clear < .5) && this.lipGap(sn, h) < .24 ? (this.struck || 0) + dt : 0;
    if (this.struck > .03) return this.wipe('The lip hit you');
    this.under = this.squash && h > .6 && sn < .4 ? (this.under || 0) + dt : 0; if (this.under > .07) return this.wipe('The lip hit you');      // nowhere left to go under a heavy lip
    if (this.tubed && !covered) this.closeTube(sn > -1);

    // Steering
    let want = -x * (lerp(2.2, 3, this.u > .6 && x > 0 ? Math.max(this.comp, .9) : this.comp) + (this.u > .7 ? .7 : 0) + Math.max(0, -y) * .5);      // low legs and back-foot pressure tighten the arc
    // The back foot is never still: forward to trim and pump, over the fins to turn, right on the tail to stall.
    const go = !T.feet ? 0 : this.tubed ? .75 : y < -.2 ? -.6 : Math.abs(x) > .2 || Math.abs(this.turn) > 1.7 && y <= 0 ? 0 : y > 0 ? .55 : .85;
    this.stance += clamp(go - this.stance, -dt * 4.2, dt * 3);
    // Radical turns pivot over the fins: the back foot steps right back against the kick of the tail pad before the turn starts
    const hard = !this.tubed && T.feet && (this.call && !this.call.low || Math.abs(want) > 2 && Math.abs(x) > .5 && (this.u > .5 || this.head < -1) || this.head < -1.6); this.tail += clamp((hard ? 1 : 0) - this.tail, -dt * 2.6, dt * 6.5);
    want *= (this.stance > 0 ? lerp(1.03, .86, this.stance) : 1.03 - this.stance * .1) * T.turn * FEEL.turn;
    if (this.tubed) {
      const line = .43 + this.hand * .09 - x * .33 - this.bal * .05 + Math.sin(this.t * 1.9) * .03;      // inside, steering picks a line
      want = exit && near ? clamp((-1.25 - this.head) * 6, -4.5, 3) : clamp((clamp(((exit ? .43 : line) - this.u) * 2.2, -.5, .5) - this.head) * 6, -4, 4);
    } else if (Math.abs(x) < .12) {                                   // hands off: the board finds its trim
      this.weave = y > 0 ? this.weave + dt * 6.1 : 0;                  // pumping: a small S-line high on the wall, about one pump a second
      const trim = this.beat ? (this.act ? clamp((.34 - this.u) * 2.2, -.62, .1) : clamp((.76 - this.u) * 3, -.2, .62)) : y > 0 && sn > -.6 ? clamp((.64 - this.u) * 1.3, -.5, .5) + Math.sin(this.weave) * .5 : clamp((.56 - this.u) * 1.5, -.5, .6);
      want = clamp((trim - this.head) * (this.beat ? 6 : y > 0 ? 5 : 2.4), -2.6, 2.6);      // always round the front, the way you came, never over backwards
    }
    if (this.u > .86 && !this.tubed && this.head > -.35) want = Math.min(want, lerp(want, -3.4 - this.v * .08, smooth(.86, .97, this.u)));  // the lip throws the nose down
    if (this.u < -.45 && this.head < .3 && Math.abs(this.head) < 1.9) want = Math.max(want, 1.7);     // flats: bring it back
    // About to close out: steering down means straight for the beach, not round into a cutback
    if (x > .3 && !this.tubed && !turning && w.gone(this.s) < w.spot.peel * 2 && this.head > -1.9) want = clamp((-1.3 - this.head) * 5, -4.5, 3);
    if (this.call?.home) want = this.call.want; else if (turning) { want = -turning.rate * (this.call.sign ? .74 : 1); this.revert -= turning.slide * dt; }
    // The end of a roundhouse: the lip or foam slings you out of the turn, down the line and in front of it again
    if (this.rideT - this.back < 2.6 && this.turn > 1 && this.head > -2.3 && this.head < -.3 && !this.sling) { this.sling = 1; this.emit('drive', { power: 2.4 }); this.spray = 1; }
    this.sling = Math.max(0, this.sling - dt / 1.1);
    this.flow += (this.drive - this.flow / 1.6) * dt;                 // work the legs have done over the last couple of seconds: turns are paid for with it
    // Coming back at the curl the other way round: the lip, or the foam, knocks the board down the line again.
    const facing = this.head < -2.5 && !this.tubed; if (facing && this.back > 0) this.back = this.rideT; if (facing && this.head < -3.3 && (this.u > .9 || sn < -.35)) want = Math.max(want, 3.6);
    this.want = want;                                                 // the body winds toward this before the board follows
    this.turn += (want - this.turn) * Math.min(1, dt * (this.act ? 10 : 7.5) * T.react * FEEL.react);
    const old = this.head; this.head = clamp(this.head + this.turn * dt, FAR, 2.3);
    this.turn = (this.head - old) / dt;

    // The board goes where its rail points; sliding across it costs speed.
    const slip = wrap(this.head - this.course);
    this.course += slip * Math.min(1, dt * 9 * T.grip * FEEL.grip * lerp(1, FEEL.hold, smooth(6, 12, this.v)));
    this.v -= this.v * Math.abs(Math.sin(slip)) * dt * FEEL.keep;

    // Push from the wave: strongest high on the steep wall beside the break, nothing on the flats.
    const wall = lerp(.25 * FEEL.glide, 1, smooth(-.3, .5, this.u));
    const soft = clamp(.3 * FEEL.glide, 0, 1), pocket = soft + (1 - soft) * Math.exp(-Math.pow(Math.max(0, sn - .4) / 1.9, 2));
    const along = Math.cos(this.course), up = Math.sin(this.course);
    let a = -G * .62 * this.slope * up * (up > 0 ? .8 : 1);
    a += T.push * FEEL.push * (1 + Math.max(0, this.stance) * .05) * 7.0 * wall * pocket * clamp(.35 + .65 * along) * this.sizeHere();
    this.pump = y > 0 ? y : 0;
    a += this.pump * .55 * wall + this.legs(dt, x, y);
    this.foot += ((y > 0 ? .7 : y < 0 ? -1 : 0) - this.foot) * Math.min(1, dt * 7);                 // weight: + front foot, - back foot
    if (this.drive > 0) this.driveSum += this.drive * dt; else if (this.sprung > .6) this.driveSum = 0;
    if (this.driveSum > 1.5 && this.sprung < .6) { this.emit('drive', { power: this.driveSum }); this.driveSum = -9; }
    // Turning off the top: the breaking lip throws you back down with speed; out on the shoulder there is nothing to push on.
    if (this.turn < -1 && this.u > .68 && !this.tubed) a += lerp(-3.4, 4.2 * FEEL.pocket, this.crit) * Math.min(1, -this.turn / 3);
    if (this.sling > 0) a += 12 * smooth(0, .5, this.sling) * clamp(.3 + along);
    if (y < 0) a += y * (pull ? 11 : 6.5) * smooth(3.5, 7, this.v); if (pull && !this.tubed && sn > -.3 && sn < 2) this.s -= dt * 1.5 * smooth(.45, .75, h);
    a -= T.drag * FEEL.drag * .042 * this.v * this.v;
    if (this.tubed) {                                                // in the tube you hold, creep forward or sink back
      const hold = w.peel - .35 + (this.u - .43) * 1.6 + (y > 0 ? y * (exit || w.gone(this.s) < w.spot.peel * 2.8 ? 5.5 : 3.8) : y * 2 * lerp(.45, 1, smooth(-2.6, -1.2, sn)))
        + (this.trick ? TRICKS[this.trick].sink * (this.trick === 'both' ? lerp(.3, 1, smooth(-3.7, -2.6, sn)) : 1) : y < .3 ? this.hand * lerp(-.9, -3, smooth(-3.7, -2.6, sn)) : 0);      // a hand in the water is a brake: the foam ball comes for as long as you leave it in
      a = ((this.spat ? Math.max(hold, w.spot.peel * T.peel + 1.5) : hold) / Math.max(.6, along) - this.v) * 3;
    }

    // Whitewater
    const foam = !this.tubed && sn < lerp(-.75, -.45, h) && h <= .62;
    this.foamT = foam ? this.foamT + dt : Math.max(0, this.foamT - dt * 2);
    if (foam) { a += (w.peel + 1.2 + this.pump * 2 - this.v) * 1.6; if (this.foamT > 3 || sn < -3.6) return this.wipe('Caught in the whitewater'); }
    if (!covered && h > .62 && sn < -1) return this.wipe('The section closed out');

    this.v = clamp(this.v + a * dt, 2.2, 17);
    // Running back at the whitewater, its push stops you from ploughing through to the far side
    { const rel = this.v * Math.cos(this.course) - w.peel; this.s += rel * (rel < 0 && !this.tubed && this.head < -2 ? lerp(.22, .62, smooth(-1.3, 1, sn)) : 1) * dt; }
    const vp = this.v * Math.sin(this.course) * (this.u > .8 && this.course > 0 ? lerp(1, .55, smooth(.8, 1, this.u)) : 1);
    // The water at the foot of a wave runs toward it and up the face, and takes the board along. Only pointing straight at the beach resists it.
    const draw = this.tubed ? 0 : 2.9 * smooth(.42, -.12, this.u) * lerp(.3, 1, smooth(-1, -.2, Math.sin(this.course)));
    this.u += (vp + draw) * dt / this.metric; if (!this.tubed && this.u < .45) this.v += draw * .35 * dt * (Math.cos(this.course) > 0 ? 1 : .3);

    if (this.tubed) {
      this.tubeT += dt; this.tubeDepth = Math.max(this.tubeDepth, clamp(-sn / 4.2)); this.points += dt * .25; { const c = dt * 120 * (1 + this.tubeDepth) * (1 + 2 * this.sure); if (this.line) this.line.cash += c; else this.cash += c; } this.deepT += dt * smooth(-1.3, -2.4, sn);
      if (this.poise(dt, x)) return;
      if (this.u > .84) { if (this.tubeT > .9) return this.wipe('Over the falls'); this.u = .84; }
      if (sn < TUBE_LIMIT) return this.wipe('The foam ball got you');
    }

    // The lip: launch, float, kick out, or be turned back down
    if (released && this.held > .1 && this.pressU < .7 && this.u > .7 && this.course > .3 && !asked) { this.popT = .4; this.popAt = this.u; }        // springing off the lip
    if (!this.tubed && this.u > .9 && sn < 3.2 && this.course > .3 && vp > 1.8 && this.popT > 0 && (x < .35 || this.popAt > .86)) return this.launch(vp);
    if (!this.tubed && this.u > .9 && h < .55 && sn < (this.call?.kind === 'float' ? 2.3 : 1.15) && sn > -2.4 && this.course > -.1 && this.course < 1 && this.v > 6.5 && (input.x < -.2 && !asked || this.call?.kind === 'float') && this.clear > 1.8) {
      this.sought = !!this.call; this.call = null;      // only if you steer for it
      this.set('float'); this.floatT = 0; this.climb = false; this.emit('float', {}); return;
    }
    // Foam climb: the whitewater has caught up. With speed and the nose pointed up you ride over the top of it and drop back down in front
    if (!this.tubed && !w.closing && h <= .62 && sn < -.35 && input.x < -.2 && !asked && sn > -3.4 && this.u > .5 && this.course > .1 && this.v > 4.5) { this.set('float'); this.floatT = 0; this.climb = true; this.arc = null; this.foamT = 0; this.emit('float', {}); return; }
    if (this.u > 1) this.u = 1;
    // Whitewater shoves a surfer out in front of itself, toward the beach. Nobody rides along behind the fallen lip.
    if (foam && input.x > -.2 && !asked && reach > .04) { const gap = (lipAt(sn, 1, h)[0] * H + .7 - this.pos[0]); if (gap > 0) this.u = Math.max(-1.05, this.u - Math.min(gap * 5, 7) * dt / this.metric); }
    this.kickT = this.u > .9 && sn > 1.6 && x < -.6 && !this.act ? this.kickT + dt : 0;
    if (this.kickT > (w.broke + 26 > w.shutAt ? .3 : .75)) return this.finish('Clean kick-out');
    if (this.u < -1.1) this.u = -1.1;
    // The wave has run out of wall: turn for the beach and let the whitewater bring you in. A turn or a barrel that is under way gets a moment to finish
    { const past = w.broke + this.s - w.end; if (past > 60 || past > 34 && !this.tubed && !this.call && this.turn > -1.2) { this.foamy = this.beached = true; return this.finish('Rode it all the way to the beach'); } }

    this.dip = Math.min(this.dip, this.u); this.trackArc(dt);
    // Too deep: there is no wall left to turn on, so the whitewater takes you in the middle of the turn instead of afterwards
    if (this.arc && this.arc.dir < 0 && this.arc.hi > .55 && this.arc.swing < -.85 && this.arc.s < DEEP * H && sn < DEEP && !covered && !(w.up > .1) && this.t - (this.climbed ?? -9) > 1.8) return this.wipe('Too deep for that turn. The whitewater got you');
    const power = Math.abs(this.turn) * this.v / 26;
    if (Math.abs(x) > .25 && !this.tubed) this.spray = Math.max(this.spray, clamp(power * (this.u > .7 ? 1.4 : .8) * lerp(.6, 1.35, this.u > .6 ? this.crit : .5)));
    this.crouch = clamp(this.comp + this.give, -.04, 1);
    this.lean += (clamp(-this.turn * this.v / 21, -1, 1) - this.lean) * Math.min(1, dt * 9);
  }

  float(dt, input) {
    const sn = this.wave.sn(this.s); this.floatT += dt;
    this.u = Math.min(1, this.u + dt * .8); this.turn = 0; this.lean *= 1 - dt * 6; this.crouch += (.6 - this.crouch) * dt * 6;
    this.head += (.02 - this.head) * dt * 7; this.course = this.head;
    this.v += (this.wave.peel + (this.climb ? 3.4 : 1.7) - this.v) * dt * (this.climb ? 2.4 : 1.4); this.s += (this.v - this.wave.peel) * dt; this.spray = Math.max(this.spray, .25);
    if (this.floatT > (this.climb ? 2.4 : 1.7) || this.drop || input.x > .3 && this.floatT > (this.climb ? .3 : .12) || sn > (this.climb ? .1 : this.sought ? 2.6 : 1.5)) {
      const t = this.floatT; this.drop = false; this.set('ride'); this.head = this.course = -.85; this.u = .9; this.v += 1.5; this.arc = null;
      this.markX = [this.wave.broke + this.s - this.v * t, this.wave.broke + this.s]; if (this.climb) { this.foamT = 0; this.climbed = this.t; if (t > .25) this.award('Foam climb', 1.1 + .7 * t, 1); } else if (t > .4) this.award('Floater', .9 + 1.1 * t, 1); this.markX = null; if (this.wave.closing) { this.foamy = true; this.finish('You floated over the close-out'); }
    } else if (sn < (this.wave.closing ? -14 : this.climb ? -4.2 : -3)) this.wipe('The section swallowed you');
  }

  launch(vp) {
    this.sig = this.call?.sign && this.sign !== 'layback' ? this.sign : ''; this.far = 0; if (this.sig) this.spend();
    this.set('air'); this.arc = null; this.spin = 0; this.spinV = 0; this.grab = 0; this.grabKind = ''; this.grabT = {}; this.flip = this.flipV = 0; this.kick = this.kickT2 = 0; this.holding = ''; this.holdMin = 0; this.free = false; this.whirl = 0; this.call = null;
    this.popT = 0; this.air1 = lerp(.7, 1.2, smooth(-1.4, 2, this.flow)); this.vy = (1.7 + vp * .42 + this.coil * 1.5 * this.air1) * T.air * FEEL.air; if (this.sig) { this.vy = Math.max(this.vy * 1.12, 5.6); this.sigX = this.wave.spot.peel * T.peel * 1.06; } this.vz = 1.7; this.vx = Math.max(this.v * Math.cos(this.course), this.wave.spot.peel * T.peel * .92); if (this.sig) this.vx = Math.max(this.vx, this.sigX);
    this.z3 = this.pos[0]; this.y3 = this.pos[1]; this.peak = 0; this.y0 = this.y3; this.spray = 1; this.air0 = this.head; this.offX = this.wave.broke + this.s;
    this.emit('air', {});
  }
  // The water under a point in the air, as [how far up the wall, height]
  below(s, z) { const w = this.wave, sn = w.sn(s), h = w.hollowS(s), u = Math.min(.93, unbend(faceUnder(sn, z / w.H, h), lipLine(sn, h))); return [u, this.point(s, u)[1]]; }
  // Seconds until the board is back on the water
  aloft() { for (let t = .04; t < 3; t += .04) { const vy = this.vy - G * .9 * t; if (vy < 0 && this.y3 + this.vy * t - G * .45 * t * t <= this.below(this.s + (this.vx - this.wave.peel) * t, this.z3 + this.vz * t)[1]) return t; } return 3; }
  // In the air: steering spins, pulling back flips, pushing forward throws the board out in front, and Legs or a named grab holds a rail
  tricks(dt, input) {
    const y = input.y || 0, left = this.aloft(); if (Math.abs(y) < .3) this.free = true;      // a stick that was already pushed on the way up asks for nothing
    if (this.free && y < -.6 && !this.flipV && !this.kick && left > .6) { this.flipV = Math.PI * 2 / (left * .9); this.emit('flip', {}); }
    this.flip = Math.min(Math.PI * 2, this.flip + this.flipV * dt);
    const out = this.free && y > .6 && !this.flipV && left > .32; if (out) this.kickT2 += dt; this.kick = clamp(this.kick + (out ? 5 : -5.5) * dt);
    const want = GRABS[input.call] || (this.act && this.stateT > .1 && !this.holding ? 'Mute' : ''); if (want && want !== this.holding && !this.kick) { this.holding = want; this.holdMin = .3; }
    this.holdMin -= dt; if (this.holding && (!this.act && !input.hold && this.holdMin < 0 || left < .15 || this.kick > .1)) this.holding = '';      // let go in time for the landing
    if (this.holding && (this.grab < .15 || this.grabKind === this.holding)) { this.grabKind = this.holding; this.grab = Math.min(1, this.grab + dt * 6.5); if (this.grab > .5) this.grabT[this.holding] = (this.grabT[this.holding] || 0) + dt; } else this.grab = Math.max(0, this.grab - dt * 8);
  }
  air(dt, input) {
    const w = this.wave;
    this.vy -= G * .9 * dt; this.y3 += this.vy * dt; this.z3 += this.vz * dt; this.s += (this.vx - w.peel) * dt;
    this.peak = Math.max(this.peak, this.y3 - this.y0);
    const x = Math.abs(input.x) > .2 ? input.x : 0; if (this.sig) this.flourish(dt); else {
    this.spinV += (-x * 8.2 - this.spinV) * Math.min(1, dt * 7);
    if (!x) {                                  // hands off: settle toward the nearest rideable landing
      const down = -.55, off = wrap(this.air0 + this.spin - down), half = Math.abs(off) > Math.PI / 2 ? wrap(off - Math.PI) : off;
      this.spinV += -half * 26 * dt;
    }
    this.spin += this.spinV * dt; this.head = this.air0 + this.spin; this.turn = this.spinV;
    this.tricks(dt, input); }
    this.crouch += ((this.holding || this.flipV && this.flip < 5 || this.sig === 'rodeo' ? 1 : .6) - this.crouch) * dt * 9; this.lean *= 1 - dt * 5;
    this.pos = [this.z3, this.y3];
    const H = w.H, h = w.hollowS(this.s), [u, ground] = this.below(this.s, this.z3);
    if (this.vy < 0 && this.y3 <= ground) {
      const flipped = this.flipV > 0, off = wrap(this.head + .55), deg = Math.abs(off) / DEG, spun = Math.abs(this.spin) / DEG;
      if (h > .62 && w.sn(this.s) < -.6) return this.wipe('Landed behind the lip');
      if (!T.easy && deg > 62 && deg < 118) return this.wipe('Dug a rail on the landing');
      if (this.flipV && this.flip < 5.2) return this.wipe('The flip was not all the way round');
      if (this.kick > .6) return this.wipe('The board was still out in front');
      this.markX = this.offX; this.flip = this.flipV = 0; const came = this.head; this.u = u; this.set('ride'); this.head = this.course = clamp(deg > 90 ? wrap(off - Math.PI) - .55 : off - .55, -1.3, .4);
      this.v = clamp(this.vx * (.8 + .2 * Math.cos(off * 2)) + 1.5, 5, 15); this.turn = 0; this.spray = 1; this.crouch = 1;
      this.revert = wrap(came - this.head); if (deg > 90 && this.revert * this.spinV > 0) this.revert -= Math.sign(this.revert) * Math.PI * 2;      // landed backwards: the tail slides on round the way it was turning
      const [name, pts] = flipped ? spun > 125 ? ['Rodeo flip', 7.8] : ['Backflip', 6.4] : this.kickT2 > .22 && spun < 126 ? ['Superman', 5] : spun > 500 ? ['Air 540', 7.5] : spun > 290 ? this.spin > 0 ? ['Full alley-oop', 6] : ['Full rotation', 5.4] : spun > 125 ? this.spin > 0 ? ['Alley-oop', 4] : ['Air reverse', 3.6] : ['Straight air', 2.1];
      if (this.sig) { const s = SIGNS[this.sig]; this.flip = this.kick = 0; this.sig = ''; this.award(s.name, s.pts, clamp(.7 + this.peak / 4, .8, 1.4), '', { air: s.air, grab: s.grab, sign: true }); this.emit('land', {}); return; }
      const held = Object.entries(this.grabT).filter(g => g[1] > .16).sort((a, b) => b[1] - a[1]), grab = held.length > 1 ? 'Double-grab' : held[0]?.[0] || '', time = held.reduce((n, g) => n + g[1], 0);
      this.award(grab ? grab + ' ' + (name === 'Straight air' ? 'air' : name.toLowerCase()) : name, pts * this.air1 * (grab ? 1.15 + .35 * smooth(.2, .8, time) : 1), clamp(.7 + this.peak / 4, .7, 1.4), grab && time > .6 ? 'Held long' : '', { air: name, grab });
      this.emit('land', {});
    }
  }

  // Once the wall is down around you the break has run off along the beach. It need not be followed any further.
  runOut() { const w = this.wave, far = this.foamy || this.state === 'wipe'; w.peel = far ? lerp(2, w.spot.peel * (w.closing ? 1.3 : 1), smooth(-6.5, -3.5, w.sn(this.s))) : Math.min(w.peel, 6); }
  wipe_(dt) { this.runOut(); this.v *= 1 - dt * 2.6; this.s += (this.v * .4 - this.wave.peel) * dt; this.u = Math.max(-.2, this.u - dt * .8); }      // in the water you stop, and the break runs on without you
  out(dt) {                                    // over the back and glide
    if (this.foamy) {      // in front of the whitewater, straight at the beach
      this.u += (-.35 - this.u) * Math.min(1, dt * 1.6); this.head += (-1.35 - this.head) * Math.min(1, dt * 4); this.course = this.head; this.turn = 0; this.lean *= .94; this.crouch += (.45 - this.crouch) * dt * 3;
      this.v += (6 - this.v) * dt * 1.2; this.s += (this.v * .3 - this.wave.peel) * dt; return;
    }
    if (this.u >= .995 && !this.gone && this.stateT > .15) this.gone = { z: this.pos[0], y: this.pos[1], sink: 0, t: 0, ease: 0 };
    if (this.gone) {      // Over the back: the wave runs on toward the beach without you. The board glides a little, loses its speed and settles into the water
      const g = this.gone, on = smooth(0, .7, g.t += dt); g.ease = Math.min(1, dt * 14); g.z -= (1.2 + 3.6 * on) * dt; this.v *= Math.exp(-dt * .95); this.s += (this.v * Math.cos(this.head) - this.wave.peel) * .7 * on * dt;
      g.sink = .04 + .5 * smooth(.55, 1.7, g.t); this.head += (.75 - this.head) * dt * 2; this.course = this.head; this.turn = 0; this.lean *= .95; this.crouch += (lerp(.42, .12, smooth(.3, 1.4, g.t)) - this.crouch) * dt * 5; return;
    }
    this.u = Math.min(1, this.u + dt * 1.3); this.head += (.7 - this.head) * dt * 4; this.turn = 0; this.lean *= .95;
    this.v += (this.wave.peel + 1 - this.v) * dt; this.s += dt; this.crouch += (.1 - this.crouch) * dt * 3;
  }
}
// The turn you would have asked for on the wall names the grab once you are in the air. Legs alone is a mute.
export const SIGNS = {
  layback: { name: 'Long layback', who: 'maya', text: 'A long turn off the top, lying back on the wave' },
  rodeo: { name: 'High rodeo', who: 'noa', text: 'A flip and a full spin with a hand on the rail', pts: 8.6, air: 'Rodeo flip', grab: 'Indy' },
  arch: { name: 'Soul arch', who: 'ines', text: 'Standing tall with your hands behind your back, best in the barrel' },
  superman: { name: 'Big superman', who: 'finn', text: 'Stretched out in the air behind the board, held in both hands', pts: 7.4, air: 'Superman', grab: '' },
};
export const signOf = who => Object.keys(SIGNS).find(k => SIGNS[k].who === who) || '';
export const GRABS = { snap: 'Indy', lip: 'Method', carve: 'Stalefish', air: 'Mute' };
const BIG = 3;      // what one move is worth beyond this counts less: no single trick makes a perfect wave
const LANDS = -1.15, TUBE_LIMIT = -4.1, DEEP = -.62;
// up: how steeply to climb, at: how high to start turning, rate: how fast, slide: how far the tail lets go, end: where the nose points when it is done
const MOVES = { snap: { up: .95, at: .66, rate: 5.2, slide: 2.6, end: -.95 }, lip: { up: 1.2, at: .92, rate: 4.4, slide: 0, end: -1.1 }, carve: { up: .75, at: .6, rate: 2.5, slide: 0, end: -1.45 },
  lay: { up: 1, at: .7, rate: 4.6, slide: 1.3, end: -1.9 }, cut: { up: .5, at: .58, rate: 2.9, slide: 0, end: -2.6 }, air: { up: 1.25, at: 9, rate: 4, slide: 0, end: -1.1 }, float: { up: .7, at: 9, rate: 4, slide: 0, end: -1 } };
// "wipe" is both the state's name and the call that starts it, so route the per-frame step.
const step = Ride.prototype.step;
Ride.prototype.step = function (dt, input) {
  if (this.state === 'wipe') {
    this.t += dt; this.stateT += dt; this.act = input.act; this.wave.use(); this.wave.tick(dt); this.wave.broke += this.wave.peel * dt;
    this.wipe_(dt); this.place(); this.spray = 0; return;
  }
  step.call(this, dt, input);
};

// Rides by itself: the title screen's surfer, and the test that every spot can be surfed well.
export class Bot {
  constructor(rand = Math.random) { this.rand = rand; this.phase = 'down'; this.plan = 'snap'; this.trick = .5; }
  input(r) {
    const i = { x: 0, y: 1, act: false }, w = r.wave, H = w.H, sn = r.s / H, steer = to => clamp((r.head - to) * 3, -1, 1);
    if (r.state === 'paddle') { i.act = r.s < 7; return i; }
    if (r.state === 'air') { const k = this.trick, up = r.stateT; i.y = 0; if (k < .16) { i.y = up > .05 && up < .3 ? -1 : 0; i.x = this.spin && up > .1 && up < .5 ? 1 : 0; } else if (k < .24) i.y = up > .05 && up < .55 ? 1 : 0; else { i.x = this.spin && up < .55 ? k > .7 ? -1 : 1 : 0; if (k > .9) i.act = up > .12; else if (k > .3 && up > .08 && up < .12) i.call = ['snap', 'lip', 'carve'][Math.floor(k * 10) % 3]; i.hold = k > .3 && k <= .9; } this.phase = 'down'; return i; }
    if (r.state === 'float') { i.x = r.stateT > 1 ? 1 : 0; this.phase = 'down'; return i; }
    if (r.state !== 'ride') return i;
    if (r.ready && r.sign && !r.wishT && (r.sign === 'arch' ? r.tubed || r.s / H < 2 && r.head > -.6 : !r.tubed && this.phase === 'up' && r.s / H < 2.6)) i.sign = true;
    const h = w.hollowS(r.s), ahead = w.hollowS(r.s + H * 2.5);
    if (r.tubed) { i.y = ahead > .8 && sn > -1.8 && r.tubeT < 4 ? 0 : 1; i.act = i.y === 0 && r.tubeT > .7; i.x = steady(r); return i; }
    if (h > .6 && ahead > .6) {                       // hollow water: sit mid-face and stall into the tube
      i.y = h > .85 || sn > .4 ? -1 : .2; i.x = steer(clamp((.45 - r.u) * 1.5, -.5, .5)); this.phase = 'down'; return i;
    }
    if (sn < .2 && this.phase !== 'turn') { i.x = steer(clamp((.6 - r.u) * 1.5, -.4, .4)); return i; }
    if (this.phase === 'down') { i.x = steer(-.95); i.act = r.u < .5; if (r.u < .24) this.phase = 'up'; }
    else if (this.phase === 'up') {
      i.x = steer(1.05); i.act = r.head < .3;                              // low through the bottom, spring on the way up
      if (this.next === 'air') i.act = i.act || (r.u > .5 && r.u < .77);
      if (r.u > .74) { const k = this.rand(); this.trick = k * 97 % 1; this.spin = this.rand() < .5; this.plan = this.next === 'air' ? 'air' : sn > 1.7 && k < .6 ? 'cut' : k < .35 ? 'snap' : k < .7 ? 'lip' : 'float'; this.next = this.rand() < .3 && sn < 3 ? 'air' : ''; this.full = this.plan === 'cut' && k < .35 && sn > 2; this.phase = 'turn'; }
    } else if (this.phase === 'turn') {
      if (this.plan === 'air') { i.act = r.u < .77; if (r.head < .2) this.phase = 'down'; }
      else if (this.plan === 'float') { i.x = steer(.4); if (r.head < 0) this.phase = 'down'; }
      else if (this.plan === 'cut') { i.x = 1; i.y = 0; if (this.full ? r.head < -3.3 && (r.u > .84 || sn < -.4) : r.head < -2.2 || sn < .5) this.phase = 'back'; }
      else if (r.u > .84 || r.head < .5) { i.x = 1; i.act = this.plan === 'snap'; if (r.head < -.8) this.phase = 'down'; }
    } else { i.x = -1; if (r.head > .3) this.phase = 'up'; }
    return i;
  }
}
