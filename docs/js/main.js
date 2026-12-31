import { store, connect, players } from './save.js';
import * as THREE from 'three';
import { Wave, SPOTS, bothWays, going, LEAD, clamp, lerp, smooth, lipAt, lipReach, heightAt } from './wave.js';
import { Ride, Bot, GRABS, SIGNS, TUBES, TRICKS, signOf } from './ride.js';
import { Dares } from './dares.js';
import { env } from './toon.js';
import { makeWater, makeWake } from './water.js';
import { makeRipple } from './ripple.js';
import { makeFoam } from './foam.js';
import { makeSpray } from './spray.js';
import { makeMist } from './mist.js';
import { makeMap, lineUp, PLACES } from './spots.js';
import { T, GROUPS, PRESETS, DEFAULTS, changed, load } from './tune.js';
import { LESSONS, GOALS, Coach, Goal, setUp, film, opening } from './lessons.js';
import { makeRider, SUN, PEOPLE, CUTS, COLOURS, PATTERNS } from './rider.js';
import { makeScenery } from './scenery.js';
import { LIGHTS, makeRain } from './light.js';
import { makeNotes } from './notes.js';
import { makeTape, screenNow, paint } from './tape.js';
import { makeInput } from './input.js';
import { BARS, BOARDS, boardOf, drawing, wax } from './boards.js';
import { FACE, STYLES } from './face.js';
import { loadHead, loaded } from './head.js';
import { makeWay } from './way.js';
import { ahead, POSE, makePose } from './guide.js';
import { clear as clearLine, above as waterAt } from './sight.js';
import { makeWheel, pointed, icon, NAMES, DEEDS } from './wheel.js';
import { SECTION, nextSection, fits } from './section.js';
import { makeAudio } from './audio.js';
import { makeProps } from './props.js';
import { away } from './things.js';

const $ = id => document.getElementById(id), body = document.body;
const phone = matchMedia('(pointer: coarse)').matches, HEAT = 3;
if (phone) body.classList.add('touch');

// --- renderer ---
const canvas = $('view'), page = document.documentElement; let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch { $('fail').hidden = false; throw new Error('WebGL is not available'); }
THREE.ColorManagement.enabled = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
// How many pixels this phone can draw smoothly is found out once and remembered for two weeks, so the next start is smooth at once
const PIXELS = 'offshore-pixels', most = Math.min(devicePixelRatio || 1, phone ? 1.6 : 2); let known = null; try { const k = JSON.parse(localStorage.getItem(PIXELS)); if (k && Date.now() - k.at < 12096e5 && k.ratio >= .8) known = Math.min(most, k.ratio); } catch {}
let ratio = known ?? most;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .12, 4200);
const water = makeWater(phone ? .75 : 1), wake = makeWake(phone ? 60 : 84), spray = makeSpray(phone ? 36 : 44, phone ? 8 : 11), mist = makeMist(phone ? 260 : 340); scene.add(spray.mesh, mist.mesh); scene.add(water.mesh, wake.mesh);
const ripple = makeRipple(renderer, water), draw = () => { ripple.run(); renderer.render(scene, camera); if (snap) { snap = false; takeShot(); } };
const foam = makeFoam(phone ? 150 : 300, phone ? 200 : 320, '#a9dff0'); scene.add(foam.puffs, foam.drops); const way = makeWay(); scene.add(way.mesh); const rain = makeRain(phone ? 450 : 900); scene.add(rain.mesh);
// Started from an iPhone's Home Screen, the page is told a height that leaves out the status bar it is drawn behind, which
// left an empty strip at the bottom. There the screen itself says how high the picture is.
let viewH = innerHeight; const tape = window.claude ? null : makeTape(canvas);
function measure() {
  const low = Math.min(innerHeight, page.clientHeight || innerHeight); viewH = innerHeight; const a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height), up = innerWidth < innerHeight, full = up ? b : a;
  const short = navigator.standalone === true && innerWidth === (up ? a : b) && full > low && (full - low < 100 || document.activeElement?.matches?.('textarea,input[type=text],input[type=password]')); if (short) viewH = full;
  page.classList.toggle('short', short); page.style.setProperty('--full', viewH + 'px');
}
function resize() { measure(); const w = innerWidth, h = viewH; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = lerp(76, 60, smooth(.5, 1.7, camera.aspect)); camera.updateProjectionMatrix(); }
const refit = () => { const h = viewH, s = page.classList.contains('short'); measure(); if (h !== viewH || s !== page.classList.contains('short')) resize(); };      // iOS changes its mind about the height without saying so
addEventListener('resize', resize); visualViewport?.addEventListener('resize', refit); addEventListener('pageshow', refit); for (const ms of [300, 1500]) setTimeout(refit, ms); addEventListener('focusout', () => { scrollTo(0, 0); for (const ms of [60, 400]) setTimeout(refit, ms); }); addEventListener('orientationchange', () => { for (const ms of [120, 500]) setTimeout(resize, ms); }); resize();

// --- game state ---
const input = makeInput($('stick'), $('knob'), $('act'), $('picks')), drawWheel = makeWheel($('picks'), [GRABS, Object.fromEntries(Object.entries(TUBES).map(([k, v]) => [k, DEEDS[v]]))]), audio = makeAudio();
let snap = false, shot = null; const props = makeProps(scene, thingDone);
let mode = 'menu', paused = false, spot = store.get('spot', 'reef'), scenery, rider, wave, ride, bot, clock = 0, slow = 1, heat = [], taught = store.get('waves', 0), endT = 0;
if (!SPOTS[spot]) spot = 'reef';
load(store.get('tune', {}));
// side: which way the wave breaks. task: null for a normal heat, or a lesson.
let flip = store.get('flip', SPOTS[spot].flip), who = store.get('who', 'maya'), task = null, tuning = false, frozen = false, card = null;
if (!PEOPLE[who]) who = 'maya';
let light = store.get('light', 'own'); const wear = store.get('wear', {}); const FIRST_LOOK = FACE.style; if (STYLES[store.get('look', '')]) FACE.style = store.get('look');      // wear: what each surfer has on, { maya: { cut, col, pat } }
const learned = store.get('learned', {}), beaten = store.get('beaten', {}), idle = () => mode === 'menu' || mode === 'learn' || mode === 'goals' || mode === 'players';
const best = store.get('best', {});
audio.mute(store.get('muted', false));

function setSpot(id, visit) {      // visit: only to show something there, not a choice to remember
  spot = id; if (!visit) store.set('spot', id);
  setLight(light); dress();
  // The whole game is computed for a wave breaking one way; a right-hander is its mirror image.
  setSide(sideFor(id)); body.dataset.spot = id;
}
// A peak remembers the side you took last. Lessons have a side of their own, picked where they are.
const lessonSide = () => store.get('flip', true), sideFor = id => { const s = SPOTS[id]; return bothWays(s) ? store.get('sides', {})[id] ?? (s.side ? s.side === 'right' : store.get('flip', s.flip)) : s.side === 'right'; };
const forking = () => mode === 'play' && !paused && !card && !task?.lesson && ride.state === 'paddle' && wave.lead > 0 && ride.s > 9.4;
// A surfer's left runs to the right of the screen, because we look at the wave from the beach. Everything the player sees or pushes goes by the screen.
function goWay(right) {      // paddling for the peak: this way or the other
  if (!forking()) return; if (right !== flip) {
    const old = $('swap'), k = Math.min(1, 900 / Math.max(canvas.width, canvas.height)), g = (old.width = canvas.width * k, old.height = canvas.height * k, old.getContext('2d')); draw(); if (flip) { g.translate(old.width, 0); g.scale(-1, 1); } g.drawImage(canvas, 0, 0, old.width, old.height);      // the old picture fades over the new one
    old.hidden = false; old.getAnimations?.().forEach(a => a.cancel()); old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' }).onfinish = () => { old.hidden = true; };
    const { s, t, stateT } = ride, { broke, amp } = wave; setSide(right); wave = new Wave(going(SPOTS[spot], flip), Math.random, LEAD); ride = new Ride(wave, onEvent); Object.assign(wave, { broke, amp }); Object.assign(ride, { s, t, stateT }); ride.place(); bot = new Bot(); foam.clear(); wake.clear(); spray.clear(); mist.clear(); rider.reset(); camInit = true;
  }
  store.set('sides', { ...store.get('sides', {}), [spot]: right }); tape?.event('goes', right ? 'right' : 'left'); shown.fork = null;
}
function setSide(v) { flip = v; for (const r of document.querySelectorAll('[name=side]')) r.checked = (r.value === 'right') === v; canvas.style.transform = v ? 'scaleX(-1)' : ''; }
function setLight(id) {      // 'own' is the light each spot was drawn in
  light = LIGHTS[id] ? id : 'own'; store.set('light', light);
  if (scenery) { scene.remove(scenery.group); scenery.dispose(); }
  scenery = makeScenery(spot, phone, light, SPOTS[spot].land); scene.add(scenery.group); const w = scenery.look.water;
  // Foam is painted white, then tinted by the light, so its shaded side has to be given relative to that
  const shade = new THREE.Color(w.uFoamShade), lit = env.uLit.value; spray.U.uShade.value.copy(shade); foam.mat.uniforms.uShadow.value.setRGB(shade.r / lit.r, shade.g / lit.g, shade.b / lit.b);
  water.palette(w); audio.rain(scenery.look.rain || 0); if (wave) scenery.update(wave, clock, camera.position);
}
function dress() { wax(wear[who]?.board); if (STYLES[FACE.style].real && !loaded(who) && rider) { const w = who; return void loadHead(w).then(() => who === w && dress()); } if (rider) { scene.remove(rider.group); rider.dispose(); } rider = makeRider(who, spot === 'point', wear[who]); rider.group.traverse(o => { o.renderOrder = 7; }); scene.add(rider.group); if (ride && posing()) for (let i = 0; i < 60; i++) rider.update(ride, .03); }
// A cut-out of a surfer for the start screen, in whatever they are wearing: only the figure is drawn, on nothing
// tall: standing beside their board instead of riding it
const LAND = { state: 'stand', stateT: 9, s: 0, u: 0, v: 0, head: 0, course: 0, lean: 0, foot: 0, stance: 0, want: 0, turn: 0, crouch: 0, grab: 0, pos: [0, 0], tan: [1, 0], normal: [0, 1], metric: 1, point: s => [0, 0], wave: { H: 3, peel: 0, sn: () => 5, hollowS: () => 0 } };
function portrait(id, w = 300, h = 330, tall) {
  const on = new Wave(SPOTS.reef, () => .5), r = new Ride(on, () => {}), b = new Bot(); if (!tall) { while (r.state === 'paddle' || r.state === 'popup') r.step(1 / 60, b.input(r)); for (let i = 0; i < 60; i++) r.step(1 / 60, b.input(r)); }
  const p = makeRider(id, false, wear[id]), only = new THREE.Scene(), eye = new THREE.PerspectiveCamera(13.5, w / h, .1, 50), W = w * 2, H = h * 2; for (let i = 0; i < 60; i++) p.update(tall ? LAND : r, .03); only.add(p.group);
  const c = p.J.chest, hd = p.J.head; eye.position.set(hd.x + 1.9, hd.y + .12, hd.z - 1.55); eye.lookAt(lerp(hd.x, c.x, .10), lerp(hd.y, c.y, .10), lerp(hd.z, c.z, .10)); if (tall) { eye.fov = 27; eye.updateProjectionMatrix(); eye.position.set(hd.x - .16, hd.y - .1, hd.z - 3.1); eye.lookAt(hd.x - .23, hd.y - .28, hd.z); } const sun = SUN.value.clone(); SUN.value.set(...tall ? [.5, .6, -.75] : [.75, .6, .15]).normalize();
  const t = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), px = new Uint8Array(W * H * 4), lit = env.uLit.value.clone(), at = env.uCam.value.clone(), glow = env.uGlow.value.clone(), k = renderer.getClearColor(new THREE.Color()), ka = renderer.getClearAlpha();
  env.uLit.value.set('#ffffff'); env.uGlow.value.set('#fffbe0'); env.uCam.value.copy(eye.position); renderer.setClearColor(0, 0); renderer.setRenderTarget(t); renderer.clear(); renderer.render(only, eye); renderer.readRenderTargetPixels(t, 0, 0, W, H, px); renderer.setRenderTarget(null); renderer.setClearColor(k, ka); env.uLit.value.copy(lit); env.uGlow.value.copy(glow); env.uCam.value.copy(at); SUN.value.copy(sun); t.dispose(); p.dispose(); wave?.use();
  const big = Object.assign(document.createElement('canvas'), { width: W, height: H }), out = Object.assign(document.createElement('canvas'), { width: w, height: h }), im = new ImageData(W, H);
  for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); big.getContext('2d').putImageData(im, 0, 0); const x = out.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, w, h); return out.toDataURL('image/webp', .86);
}
const redraw = new Set(FACE.style === 'natural' ? Object.keys(wear).filter(id => PEOPLE[id]) : Object.keys(PEOPLE));      // surfers whose picture no longer matches their clothes
const lookOf = id => JSON.stringify([id, wear[id] || 0, FACE.style, 2]);      // the last number goes up when the heads change, so no kept picture stays old
function faces() { for (const id of redraw) { redraw.delete(id); (STYLES[FACE.style].real ? loadHead(id) : Promise.resolve()).then(() => setTimeout(() => { try { const p = $('face-' + id).src = portrait(id); if (id === who) { drawYou(true); store.set('face', p); store.set('faceOf', lookOf(id)); if (mode === 'players') drawPlayers(true); } } catch {} }, 30)); return void setTimeout(faces, 250); } }
// The card on the start screen: who you are and what you ride
function drawYou(anew) {
  const b = boardOf(wear[who]?.board); $('youName').textContent = PEOPLE[who].name; $('youBoard').textContent = `${b.by} ${b.name}`; $('you').setAttribute('aria-label', `You: ${PEOPLE[who].name}, ${b.by} ${b.name}. Change surfer, outfit or board`);
  const is = lookOf(who), w = wear[who] || {}, plain = FACE.style === 'natural' && (w.cut || 'own') === 'own' && (w.col || 'own') === 'own' && (w.pat || 'plain') === 'plain' && (w.board || 'phantom') === 'phantom', kept = plain ? `img/you-${who}.webp` : store.get('youOf', '') === is && store.get('you', '');      // as they come, a picture is ready
  if (kept) $('youImg').src = kept; else if (anew) { const p = $('youImg').src = portrait(who, 300, 340, true); store.set('you', p); store.set('youOf', is); } else redraw.add(who);
}
function setWho(id, same) { if (id !== who && !same) { const p = $('face-' + id).src; store.set('face', p.startsWith('data:') ? p : ''); store.set('faceOf', ''); } who = id; store.set('who', id); dress(); for (const r of document.querySelectorAll('[name=who]')) r.checked = r.value === id; drawYou(); if (tuning) drawTune(); }
let shutLast = false;
function newWave() {
  const l = task?.lesson; wave = new Wave(l ? { ...SPOTS[spot], chop: 0, poise: !!l.poise, sections: l.sections, patience: l.patience ?? 1.4 } : going(SPOTS[spot], flip), Math.random, !l && mode === 'play' && bothWays(SPOTS[spot]) ? LEAD : 0); if (!l && mode === 'play') { for (let n = 0; shutLast && wave.shutAt < Infinity && n < 9; n++) wave = new Wave(going(SPOTS[spot], flip), Math.random, bothWays(SPOTS[spot]) ? LEAD : 0); shutLast = wave.shutAt < Infinity; }      // never two close-outs in a row
  ride = new Ride(wave, onEvent); bot = new Bot(); foam.clear(); wake.clear(); spray.clear(); mist.clear(); rider.reset(); camInit = true; endT = 0; goals = l || mode !== 'play' ? [] : GOALS[spot].filter(g => !beaten[g.id]).map(g => new Goal(g)); if (mode === 'play') news = []; later = [];
  $('pops').replaceChildren(); shown = {}; props.clear(); dares = l || mode !== 'play' ? null : new Dares(ride); shot = null; snap = false;
}
function menu(to = 'menu') { mode = typeof to === 'string' ? to : 'menu'; task = null; closeCard(); frozen = false; tasked(); paused = false; body.dataset.mode = mode; input.active = false; audio.quiet(); heat = []; sums = []; reel = null; { const home = store.get('spot', spot); if (mode !== 'learn' && SPOTS[home] && home !== spot) setSpot(home, true); } setSide(mode === 'learn' ? lessonSide() : sideFor(spot)); newWave(); skipPaddle(); drawBest(); spin.yaw = spin.pitch = 0; if (mode === 'menu' && arrived) return useSaved(arrived); if (mode === 'learn') drawLesson(); if (mode === 'goals') drawGoals(); if (mode === 'players') drawPlayers(); drawPlayer(); }
function skipPaddle() { while (ride.state === 'paddle' || ride.state === 'popup') ride.step(1 / 60, bot.input(ride)); }
function play() { if (idle() && tape?.idle > 9e4) tape.clear(); mode = 'play'; tape?.event('new wave', SPOTS[spot].name); paused = false; body.dataset.mode = 'play'; input.active = true; closeCard(); frozen = false; document.activeElement?.blur();
  setSide(task?.lesson ? lessonSide() : sideFor(spot));
  newWave(); if (task?.lesson) { task.coach.go(0); if (!task.lesson.paddle) { skipPaddle(); setUp(ride, task.lesson); $('pops').replaceChildren(); } } tasked(); audio.start(); slow = .4; $('waveNo').textContent = task ? (task.demo ? 'Watch and learn' : 'Practice') : `Wave ${heat.length + 1} of ${HEAT}`;
  if (task?.lesson && !task.demo && (!task.told || task.help)) showCard('step'); }
function pause(v) { if (mode !== 'play') return; paused = v; body.dataset.mode = v ? 'pause' : 'play'; input.active = !v; if (v) { audio.quiet(); $('pGoals').hidden = !!task; $('pGoals').replaceChildren(...(task ? [] : goalRows(spot, true))); $('resume').focus(); } else { audio.start(); slow = .15; } }

const many = n => (Math.round(n / 10) * 10).toLocaleString('en-US'), fmt = n => n.toFixed(2), sum = l => l.reduce((a, b) => a + b, 0);
let map = null;
// The balance in the barrel, over the surfer's head. The needle goes the way the thumb pushes it.
function gauge() {
  const on = ride.poised && ride.tubeT > .55, g = $('poise'); if (on !== shown.poise) g.classList.toggle('on', shown.poise = on); if (!on) return;
  const p = rider.J.head.clone().project(camera), w = 84, card = lesson && $('task').getBoundingClientRect(), x = clamp((p.x * (flip ? -1 : 1) + 1) / 2 * innerWidth, w + 10, innerWidth - w - 10), tip = $('tip').classList.contains('on') && body.classList.contains('touch') ? $('tip').getBoundingClientRect() : null, side = tip && (x + w < tip.left || x - w > tip.right), y = Math.max((1 - p.y) / 2 * viewH - 16, tip && !side ? tip.bottom + 60 : 60, card && card.width && card.bottom < viewH / 2 && x + w > card.left && x - w < card.right ? card.bottom + 72 : 0);
  g.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; $('needle').style.transform = `rotate(${(ride.bal * (flip ? -1 : 1) * 46).toFixed(1)}deg)`;
  const mood = Math.abs(ride.bal) > .72 ? 'off' : Math.abs(ride.bal) < .32 ? 'gold' : '', pay = 1 + Math.floor(ride.sure * 2 + .02), say = pay > 1 ? '×' + pay : ''; if (mood !== shown.mood) g.dataset.mood = shown.mood = mood; if (say !== shown.pay) { $('poiseX').textContent = shown.pay = say; if (say) audio.tick(true); }
  if (mood === 'off' && !shown.wob) { shown.wob = true; audio.tick(); } else if (mood !== 'off') shown.wob = false;
}
function drawBest() { if (map) aboutSpot(''); }
// Five goals at every spot. All of them count while you surf there; there is nothing to switch on.
let goals = [], news = [], later = [], dares = null, sums = []; const goalsDone = id => GOALS[id].filter(g => beaten[g.id]).length, allDone = () => Object.keys(GOALS).reduce((a, id) => a + goalsDone(id), 0), ALL = Object.values(GOALS).flat().length;
function reached(dt) {
  dares?.update(); for (const g of goals) if (g.update(ride, dt)) { beaten[g.c.id] = 1; store.set('beaten', beaten); news.push(g.c.id); later.push([goalsDone(spot) === GOALS[spot].length ? 'All goals done here' : 'Goal done', g.c.text, true]); audio.chime(6); }
  if (later.length && !ride.poised) { if (ride.state === 'wipe') later.length = 0; else pop(...later.shift()); }      // not over the balance gauge: the words wait until you are out
}
// How far this wave got, for the ones that are still open and more than a yes or no
function goalRows(id, live) { return GOALS[id].map(c => { const li = el('li', '', beaten[c.id] ? news.includes(c.id) && live ? 'done new' : 'done' : ''), g = live && goals.find(g => g.c === c); li.append(el('span', c.text)); if (g && !g.done && c.goal > 1 && g.best > 0) li.append(el('small', amount(c, Math.min(g.best, c.goal)))); li.prepend(el('i', beaten[c.id] ? '✓' : '')); if (beaten[c.id]) li.firstChild.setAttribute('aria-label', 'Done'); return li; }); }
// Something on the wave has just been done: the photo is taken, a friend is soaked, a letter is yours
function thingDone(t, x, y, z) {
  if (mode !== 'play') return; if (t.kind === 'photo' || t.kind === 'tube') { snap ||= !shot; $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); audio.tick(true); }
  if (t.kind === 'spray') { foam.burst(x, y + .8, z, phone ? 8 : 14, .5); audio.whoosh(.9); pop('Soaked!'); }
  if (t.kind === 'word') { audio.chime(goals.flatMap(g => g.things || []).filter(q => q.kind === 'word' && q.hit).length + 1); const L = goals.flatMap(g => g.things || []).filter(q => q.kind === 'word'); if (L.some(q => !q.hit)) pop(L.map(q => q.hit ? 'SURF'[q.i] : '·').join(' ')); }
}
// The picture the photographer took: the surfer in the middle of it, kept until the next wave
function takeShot() {
  const c = $('shot'), g = c.getContext('2d'), W = canvas.width, H = canvas.height, p = rider.C.clone().project(camera), w = Math.min(W, H * .9), h = w * c.height / c.width, x = clamp((p.x + 1) / 2 * W - w / 2, 0, W - w), y = clamp((1 - p.y) / 2 * H - h * .64, 0, H - h);
  g.save(); if (flip) { g.translate(c.width, 0); g.scale(-1, 1); } g.drawImage(canvas, x, y, w, h, 0, 0, c.width, c.height); g.restore(); shot = c;
}
function result() {
  if (task?.lesson) { if (!task.demo && ride.state === 'wipe') task.coach.fails++; struggling(); play(); return; }                          // practice never stops: straight onto the next wave
  mode = 'result'; body.dataset.mode = 'result'; input.active = false; audio.quiet();
  const s = ride.score; reached(0); heat.push(s); store.set('waves', ++taught);
  tally(); const done = heat.length >= HEAT, b = best[spot] ||= { wave: 0, heat: 0 }, cash = ride.cash, record = cash > (b.cash || 0), before = b.total || 0; b.wave = Math.max(b.wave, s); b.cash = Math.max(b.cash || 0, cash); sums.push(cash); if (done) b.total = Math.max(before, sum(sums)); store.set('best', best); cardT = 0;
  $('rScore').textContent = many(cash);
  $('rWord').textContent = s >= 9 ? 'Near perfect' : s >= 8 ? 'Excellent' : s >= 6 ? 'Good wave' : s >= 4 ? 'Solid' : s >= 2 ? 'Fair' : 'Paddle back out';
  $('rHow').textContent = `${ending}${record && s > 1 ? ' New personal best.' : ''}`;
  const group = {}; for (const m of ride.moves) { const g = group[m.name] ||= { n: 0, p: 0 }; g.n++; g.p += m.pts; }
  const rows = Object.entries(group).sort((a, b) => b[1].p - a[1].p).slice(0, 6), max = rows[0]?.[1].p || 1;
  $('rMoves').replaceChildren(...(rows.length ? rows.map(([n, g]) => { const li = document.createElement('li'), a = document.createElement('span'), i = document.createElement('i'); a.textContent = n + (g.n > 1 ? ` ×${g.n}` : ''); i.style.width = Math.max(4, g.p / max * 100) + '%'; const w = document.createElement('b'); w.append(i); li.append(a, w); return li; }) : [Object.assign(document.createElement('li'), { textContent: 'No scoring manoeuvres on that one.' })]));
  { const L = ride.best, on = L && L.n > 1; $('rLine').hidden = !on; if (on) { const l = L.names.slice(-4); $('rLine').replaceChildren(el('b', 'Best line:'), ` ${L.names.length > 4 ? '… ' : ''}${l.join(' + ')} `, el('b', `${many(L.cash)}`)); } }
  $('rHeat').replaceChildren(...Array.from({ length: HEAT }, (_, i) => { const d = document.createElement('div'); d.textContent = i < sums.length ? many(sums[i]) : 'Wave ' + (i + 1); d.className = i >= sums.length ? 'todo' : sums[i] > 0 && sums[i] === Math.max(...sums) ? 'counts' : ''; return d; }));
  const left = HEAT - heat.length; $('rTotal').textContent = `${many(sum(sums))} so far, ${left} ${left === 1 ? 'wave' : 'waves'} to go.${before ? ` High score ${many(before)}.` : ''}`; $('result').classList.toggle('done', done); $('result').classList.toggle('shot', !!shot); if (done) heatDone(before);
  { const L = goalRows(spot, true), won = L.filter(li => li.classList.contains('new')), open = L.filter(li => !li.className); $('rGoals').replaceChildren(...won, ...open.slice(0, Math.max(1, 3 - won.length))); } $('rGoalN').textContent = `Goals here, ${goalsDone(spot)} of ${GOALS[spot].length}`; $('next').textContent = done ? openHere() ? 'Try again' : `Surf ${SPOTS[onward()].name}` : 'Next wave'; $('toMenu').textContent = done ? 'All spots' : 'Change spot'; $('again').hidden = !done; $('again').textContent = openHere() ? `Surf ${SPOTS[onward()].name}` : 'Surf again';
  $('next').focus();
}
function next() { if (heat.length >= HEAT) surfAt(openHere() ? spot : onward()); else play(); }
// Three waves to get everything done and make a high score. Then the card is about the three together: goals still open here mean another go, else on to the next spot that has some.
const openHere = () => goalsDone(spot) < GOALS[spot].length;
const onward = () => { const L = Object.keys(SPOTS), i = L.indexOf(spot), rest = [...L.slice(i + 1), ...L.slice(0, i)]; return rest.find(id => goalsDone(id) < GOALS[id].length) || rest[0]; };
function heatDone(before) {
  const t = sum(sums), id = onward(), S = SPOTS[id], open = GOALS[id].find(g => !beaten[g.id]), here = openHere();
  $('rScore').textContent = many(t); $('rWord').textContent = t > before && before ? 'New high score' : t > before * .85 && before ? 'So close' : 'Three waves done';
  $('rHow').textContent = t > before ? before ? `The old one was ${many(before)}.` : 'Your first high score here.' : `Your high score here is ${many(before)}.`;
  $('rTotal').textContent = `Last wave: ${ending.replace(/\.$/, '').replace(/^./, c => c.toLowerCase())}.`;
  $('onward').replaceChildren(...(here ? [] : [el('b', `Next: ${S.name}, ${S.where || S.kind}`), el('span', open ? `Goal there: ${open.text.replace(/^./, c => c.toLowerCase())}` : 'All goals done there. Beat your high score.')]));
}
const amount = (c, v) => (c.unit === 's' ? v.toFixed(1) : c.unit === 'pts' ? many(v) : Math.floor(v)) + ` of ${c.unit === 'pts' ? many(c.goal) : c.goal}` + (c.unit && c.unit !== 'pts' ? ' ' + c.unit : '');

// --- surf school ---
const keysFor = () => { const u = flip ? 'right' : 'left', d = flip ? 'left' : 'right', arrow = { left: '←', right: '→' }, tch = body.classList.contains('touch'); return tch ? { up: `the stick ${u}`, down: `the stick ${d}`, pump: 'the stick up', stall: 'the stick down', act: 'Legs', askarms: 'Slide Legs up', asksnap: `slide Legs ${d}`, asklip: 'slide Legs to Re-entry', askcarve: `slide Legs ${u}` } : { up: arrow[u], down: arrow[d], pump: '↑', stall: '↓', act: 'Space', askarms: 'Press X', asksnap: 'press Z', asklip: 'press X', askcarve: 'press C' }; };
// Snap is always on the side of the whitewater, carve on the side of the open wall. Keys keep their place either way.
// In the air and in the barrel pointing is asking, for as long as you hold. A thumb that was already out there, choosing a turn, does not count,
// and letting go of a hold is not a choice either.
let stale = false, usedHold = false, wasOwn = false;
const four = () => ride.state === 'air' || ride.state === 'ride' && ride.tubed;
function held(k) {
  const own = four(); if (own && !wasOwn && ride.tubed && k.point !== null) stale = true; wasOwn = own;
  if (k.point === null) { const drop = (usedHold || stale && own) && k.call[0] === 'w'; usedHold = stale = false; return drop ? '' : asks(k.call); }
  if (!own || stale) return asks(k.call); usedHold = true; return pointed(k.point, flip, true);
}
let askFor = '';      // the move a lesson wants now
const asks = c => !c ? '' : c[0] === 'w' && c !== 'w' ? pointed(+c.slice(1), flip, four()) : c.length > 5 || ['air', 'float', 'cut', 'lay'].includes(c.replace('key ', '')) ? c.replace('key ', '') : c.endsWith('u') ? 'lip' : (c.endsWith('r')) === (!flip || c.startsWith('key')) ? 'snap' : 'carve';
const words = s => { const k = keysFor(); return s.replace(/\{(\w+)\}/g, (_, w) => k[w] ?? w); };
const byId = id => LESSONS.find(l => l.id === id), isNew = l => !learned[l.id];
const nextUp = () => LESSONS.find(l => !learned[l.id]), el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
let lesson = nextUp() || LESSONS[0];
function drawLesson() {
  let level = ''; const items = [];
  for (const l of LESSONS) {
    if (l.level !== level) items.push(el('h4', level = l.level));
    const b = el('button', l.name); b.type = 'button'; if (l === lesson) b.setAttribute('aria-current', 'true');
    b.append(el('i', learned[l.id] ? '✓' : '')); b.onclick = () => { lesson = l; drawLesson(); }; items.push(b);
  }
  $('moveList').replaceChildren(...items); { const L = $('moveList'), b = L.querySelector('[aria-current]'); L.scrollLeft = b.offsetLeft - L.offsetLeft - (L.clientWidth - b.offsetWidth) / 2; }
  const n = lesson.steps.length, done = !!learned[lesson.id], first = lesson.after && !learned[lesson.after];
  $('mName').textContent = lesson.name; $('mWhat').textContent = lesson.what; 
  $('mHint').textContent = first ? `Easier after: ${byId(lesson.after).name}` : ''; $('mHint').hidden = !first;
  // The whole move at a glance. The words for each step come during the ride, one at a time, while time waits.
  $('mSteps').replaceChildren(...lesson.steps.map((s, i) => el('li', `${i + 1} ${s.name}`)));
  for (const [id, a, b] of [['mWhere', 'Where: ', lesson.where], ['mMiss', 'Common mistake: ', lesson.mistake]]) { $(id).replaceChildren(el('b', a), b); }
  $('practise').textContent = done ? 'Practise it' : 'Start'; reel = null; $('mClip').setAttribute('aria-label', `A surfer doing a ${lesson.name.toLowerCase()}, on a loop. Tap to pause`); { const want = lesson.spot || 'point'; if (spot !== want) setSpot(want, true); } $('move').scrollTop = 0; spin.yaw = spin.pitch = 0; rewind();
  // The line to draw on the wave, seen from the beach
  const X = v => 20 + v * 280, Y = v => 112 - v * 74, p = lesson.path, hollow = lesson.id === 'tube' || lesson.id === 'inside', end = p.length - 1; let d = `M${X(p[0][0])} ${Y(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)]; const seg = `C${X(b[0] + (c[0] - a[0]) / 6)} ${Y(b[1] + (c[1] - a[1]) / 6)} ${X(c[0] - (e[0] - b[0]) / 6)} ${Y(c[1] - (e[1] - b[1]) / 6)} ${X(c[0])} ${Y(c[1])}`; d += seg; }
  const e = end || 1, ang = Math.atan2(Y(p[e][1]) - Y(p[e - 1][1]), X(p[e][0]) - X(p[e - 1][0])) * 180 / Math.PI, foam = [[8, 48, 24], [30, 72, 26], [6, 92, 28], [46, 100, 20], [44, 46, 15], [62, 84, 13]];
  $('mArt').setAttribute('aria-label', `The line of a ${lesson.name.toLowerCase()} on the wave`);
  $('mArt').innerHTML = `<g transform="${flip ? 'translate(320) scale(-1 1)' : ''}"><rect width="320" height="132" fill="#cfe6ec"/><path d="M0 34Q120 30 200 44T320 74V132H0Z" fill="#69b3b4"/><path d="M0 62Q130 58 220 72T320 92V132H0Z" fill="#2f7080"/><path d="M0 104Q150 98 320 112V132H0Z" fill="#2f6f8f"/>${hollow ? '<path d="M40 36Q104 30 122 52Q134 74 120 98Q112 60 84 56Q58 54 40 60Z" fill="#b5dfd0" stroke="#fff" stroke-width="3"/>' : ''}${foam.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`).join('')}<path d="${d}" fill="none" stroke="#34474e" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#efcf7d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${end ? '<path d="M-9 -8L6 0L-9 8Z"' : '<path'} transform="translate(${X(p[e][0])} ${Y(p[e][1])}) rotate(${ang})" fill="#efcf7d" stroke="#34474e" stroke-width="2.5"/></g>`
    + lesson.marks.map((m, i) => { const x = flip ? 320 - X(p[m][0]) : X(p[m][0]), y = Y(p[m][1]); return `<circle cx="${x}" cy="${y}" r="10" fill="#b8573f" stroke="#34474e" stroke-width="2.5"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">${i + 1}</text>`; }).join('');
}
// --- the clip on a lesson page: the move itself, over and over, drawn from the running game ---
let reel = null; const reeling = () => mode === 'learn' && !!reel && !tuning, clipX = $('mClip').getContext('2d'), stick = { x: 0, y: 0, a: 0 };
const reelKey = () => lesson.id + JSON.stringify(T);
function rewind() {
  const key = reelKey(), f = reel?.key === key ? reel.f : film(SPOTS[spot], lesson); [wave, ride] = opening(SPOTS[spot], lesson, f.seed, onEvent);
  foam.clear(); wake.clear(); spray.clear(); mist.clear(); rider.reset(); endT = acc = 0; slow = f.speed; reel = { f, key, k: 0, end: 0, stop: false };
  while (reel.k < f.from - 72) ride.step(1 / 90, f.keys[reel.k++]);
  camInit = true; moveCamera(.02); while (reel.k < f.from) { for (let i = 0; i < 3 && reel.k < f.from; i++) ride.step(1 / 90, f.keys[reel.k++]); surround(1 / 30); }      // a run-up nobody sees, so the board already has its track behind it
  camInit = true; $('pops').replaceChildren(); const i = f.keys[f.from] || { x: 0, y: 0, act: false }; Object.assign(stick, { x: i.x, y: i.y, a: +!!i.act });
}
function surround(dt) { rider.update(ride, dt); wake.update(ride, dt); sprayFromRail(dt); foam.update(wave, dt, camera.position, ride.tubed); }
function runReel(dt) {
  const f = reel.f; if (reel.stop) return 0; slow = f.speed; acc = Math.min(acc + dt * slow, .1);
  while (acc >= 1 / 90) { acc -= 1 / 90; if (reel.k < f.to) ride.step(1 / 90, lastIn = f.keys[reel.k++]); }
  if (reel.k >= f.to) { slow = 0; if ((reel.end += dt) > .7) { if (reel.key !== reelKey()) reel = { ...reel, key: '' }; rewind(); } }
  return slow;
}
function drawReel() {      // cut the middle out of the picture the game just drew, and put the thumbs on it
  const c = $('mClip'), w = c.clientWidth, h = c.clientHeight; if (!w) return; const d = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * d), H = Math.round(h * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const sh = Math.min(canvas.height, canvas.width * H / W), sw = sh * W / H, x = clipX, f = reel.f, i = f.keys[Math.min(reel.k, f.keys.length - 1)], e = .22; stick.x += (i.x - stick.x) * e; stick.y += (i.y - stick.y) * e; stick.a += (!!i.act - stick.a) * .35;
  x.setTransform(flip ? -1 : 1, 0, 0, 1, flip ? W : 0, 0); x.drawImage(canvas, (canvas.width - sw) / 2, (canvas.height - sh) / 2, sw, sh, 0, 0, W, H); x.setTransform(d, 0, 0, d, 0, 0);
  const R = 17, cx = R + 9, cy = h - R - 9, ink = '#34474e', sun = '#efcf7d', disc = (a, b, r, fill, line, wide) => { x.beginPath(); x.arc(a, b, r, 0, 7); if (fill) { x.fillStyle = fill; x.fill(); } if (line) { x.strokeStyle = line; x.lineWidth = wide; x.stroke(); } };
  const push = Math.hypot(stick.x, stick.y), q = push > 1 ? 1 / push : 1; disc(cx, cy, R, '#34474e66', '#fff', 2.5); disc(cx + stick.x * q * R * .62 * (flip ? -1 : 1), cy - stick.y * q * R * .62, 8.5, push > .3 ? sun : '#fff', ink, 2);
  const bx = w - R - 9, k = stick.a * 5; disc(bx, cy, R, stick.a > .5 ? sun : '#b8573f', ink, 2.5); x.strokeStyle = stick.a > .5 ? ink : '#fff'; x.lineWidth = 3.4; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(bx - 3, cy - 8 + k); x.lineTo(bx + 4 + k * .5, cy - 1 + k * .5); x.lineTo(bx - 3, cy + 6); x.moveTo(bx - 8, cy + 9.5); x.lineTo(bx + 8, cy + 9.5); x.stroke();
  if (reel.stop) { x.fillStyle = '#34474ecc'; disc(w / 2, h / 2, 20, '#34474ecc'); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(w / 2 - 6, h / 2 - 9); x.lineTo(w / 2 + 10, h / 2); x.lineTo(w / 2 - 6, h / 2 + 9); x.fill(); }
  let now = 0; for (const [at, n] of f.marks) if (at <= reel.k && (!f.won || at <= f.won)) now = n; if (reel.now !== now) { reel.now = now; [...$('mSteps').children].forEach((li, n) => li.classList.toggle('now', n === now)); }
}
function school(demo) {
  const want = lesson.spot || 'point'; task = { lesson, demo, coach: new Coach(lesson), told: true }; reel = null; if (spot !== want) setSpot(want, true); play();
}
// The card before a lesson, and again if it is not working yet. The wave holds still while you read it.
function showCard(kind) {
  const c = task.coach, l = task.lesson, s = c.stuck || l.steps[0], up = nextUp(); card = kind; body.classList.add('carded'); hold(true);
  for (let i = 0; i < 14; i++) rider.update(ride, .05); moveCamera(.016); water.update(wave, .016); scenery.update(wave, clock, camera.position);
  if (kind === 'step') {
    const help = task.help; task.help = false; task.told = true; task.tries = c.fails;
    $('bKind').textContent = help ? `${l.name}. Not quite yet` : 'Lesson'; $('bName').textContent = help ? s.name : l.name; $('bTrail').replaceChildren(...l.steps.map(x => el('li', x.name, help && x === s ? 'now' : ''))); $('bText').textContent = help ? words(s.text) + '.' : 'One ride, in slow motion. Time waits at each step and tells you what to do.';
    $('bWhy').textContent = help ? s.why : 'Land it three times and you have got it.'; $('bGo').textContent = help ? 'Try again' : 'Start'; $('bShow').textContent = 'Show me'; $('bShow').hidden = false;
  } else {
    const fresh = LESSONS.filter(x => x.after === l.id && !learned[x.id]).map(x => x.name.toLowerCase());
    $('bTrail').replaceChildren(); $('bKind').textContent = 'Learned'; $('bName').textContent = l.name; $('bText').textContent = l.steps.map(x => x.name).join(', then ').toLowerCase().replace(/^./, x => x.toUpperCase()) + '.'; $('bWhy').textContent = fresh.length ? `It helps with: ${fresh.join(' and ')}.` : 'Use it on a real wave, or try a challenge.'
    $('bGo').textContent = up ? `Next: ${up.name}` : 'All lessons'; $('bShow').textContent = 'All lessons'; $('bShow').hidden = !up;
  }
  $('bGo').focus({ preventScroll: true });
}
function closeCard() { card = null; body.classList.remove('carded'); }
function cardGo() { if (card === 'learned') { const up = nextUp(); if (!up) return menu('learn'); lesson = up; return menu('learn'); } closeCard(); document.activeElement?.blur(); hold(false); }
function cardShow() { if (card === 'learned') return menu('learn'); task.demo = task.preview = true; task.kept = task.coach; task.coach = new Coach(task.lesson); play(); }
function struggling() { if (task && !task.demo && task.coach.fails - (task.tries || 0) >= 2) task.help = true; }
// --- players: everyone on this phone has their own surfer, settings, scores and moves ---
const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
function tally() {      // what the last wave adds to a player's record
  const s = store.get('stats', {}), m = s.moves || {}; for (const v of ride.moves) { const n = v.sign ? v.name : v.air || v.name; m[n] = (m[n] || 0) + 1; if (v.air) s.airs = (s.airs || 0) + 1; if (v.grab) s.grabs = (s.grabs || 0) + 1; }
  store.set('stats', { ...s, moves: m, time: Math.round((s.time || 0) + ride.rideT), tube: Math.max(s.tube || 0, +(ride.bestTube || 0).toFixed(1)), fast: Math.max(s.fast || 0, Math.round((ride.vMax) * 3.6)) });
}
function drawPlayer() { $('pName').textContent = [...players.now.name.trim()][0]?.toUpperCase() || '?'; $('toPlayers').setAttribute('aria-label', `Players. ${players.now.name} is playing`); }
function drawPlayers(same) {      // same: only a face has been drawn anew, so a question that is open stays open
  drawPlayer(); const P = document.createElement.bind(document), top = b => Math.max(0, ...Object.values(b).map(x => x.wave || 0));
  const cards = players.list.map(p => { const b = P('button'), w = PEOPLE[players.read(p.id, 'who', 'maya')] ? players.read(p.id, 'who', 'maya') : 'maya', n = players.read(p.id, 'waves', 0), on = p.id === players.id; b.type = 'button'; if (on) b.setAttribute('aria-current', 'true'); b.append(Object.assign(new Image(), { src: players.read(p.id, 'face', '') || `img/${w}.webp`, alt: '' }), Object.assign(P('strong'), { textContent: p.name }), Object.assign(P('small'), { textContent: n ? count(n, 'wave') : 'No waves yet' })); b.onclick = () => { if (!on) { players.pick(p.id); swap(); } }; return b; });
  if (players.list.length < 8) { const add = P('button'); add.type = 'button'; add.id = 'pAdd'; add.textContent = 'New player'; add.onclick = () => { players.add(); swap(); $('pEdit').focus(); $('pEdit').select(); }; cards.push(add); }
  $('playerList').replaceChildren(...cards); $('pEdit').value = players.now.name;
  const s = store.get('stats', {}), fav = Object.entries(s.moves || {}).filter(m => !/take-off|Bottom turn/.test(m[0])).sort((a, b) => b[1] - a[1])[0];
  const rows = [['Waves', taught], ['Best wave', Math.max(0, ...Object.values(best).map(b => b.cash || 0)) ? many(Math.max(...Object.values(best).map(b => b.cash || 0))) : '–'], ['High score', Math.max(0, ...Object.values(best).map(b => b.total || 0)) ? many(Math.max(...Object.values(best).map(b => b.total || 0))) : '–'], ['Longest barrel', s.tube ? s.tube.toFixed(1) + ' s' : '–'], ['Top speed', s.fast ? s.fast + ' km/h' : '–'], ['Airs landed', s.airs || 0], ['Moves learned', `${LESSONS.filter(l => learned[l.id]).length} of ${LESSONS.length}`], ['Goals', `${allDone()} of ${ALL}`]]; if (fav) rows.push(['Favourite move', fav[0]]);
  $('pStats').replaceChildren(...rows.map(([k, v]) => { const d = P('div'); d.append(Object.assign(P('dt'), { textContent: k }), Object.assign(P('dd'), { textContent: v })); return d; }));
  const gone = $('pGone'); gone.hidden = players.list.length < 2; if (!same) { gone.textContent = `Remove ${players.now.name}`; delete gone.dataset.sure; }
}
function swap() {      // someone else picks up the phone
  for (const [o, k] of [[learned, 'learned'], [beaten, 'beaten'], [best, 'best'], [wear, 'wear']]) { for (const i in o) delete o[i]; Object.assign(o, store.get(k, {})); }
  taught = store.get('waves', 0); layOut(); load(store.get('tune', {})); const l = store.get('look', FIRST_LOOK); FACE.style = STYLES[l] ? l : FIRST_LOOK; lesson = LESSONS[0]; for (const k in PEOPLE) redraw.add(k);
  who = PEOPLE[store.get('who')] ? store.get('who') : 'maya'; spot = SPOTS[store.get('spot')] ? store.get('spot') : 'reef'; audio.mute(store.get('muted', false)); muteText(); setWho(who, true); for (const r of document.querySelectorAll('[name=side]')) r.checked = (r.value === 'right') === flip;
  light = store.get('light', 'own'); setSpot(spot, true); menu('players'); setTimeout(faces, 300);
}
function surfAt(id) { heat = []; sums = []; task = null; if (id !== spot) setSpot(id); play(); }
function drawGoals() {
  $('gCount').textContent = `${allDone()} of ${ALL}`;
  $('goalList').replaceChildren(...Object.keys(SPOTS).map(id => { const s = el('article', '', goalsDone(id) === GOALS[id].length ? 'all' : ''), h = el('header'), b = Object.assign(el('button', 'Surf'), { type: 'button' }), u = el('ul', '', 'goals'); b.setAttribute('aria-label', `Surf ${SPOTS[id].name}`); b.onclick = () => surfAt(id); h.append(el('h3', SPOTS[id].name), el('small', `${goalsDone(id)} of ${GOALS[id].length}`), b); u.append(...goalRows(id)); s.append(h, u); return s; }));
}
const lessonLine = () => task.demo ? `Show me: ${task.lesson.name}` : task.lesson.name;
function tasked() { clearHands(); if (task) { task.at = null; task.hold = task.cheer = 0; } $('caps').lastElementChild.textContent = body.classList.contains('touch') ? 'Power' : 'Space'; body.classList.toggle('tasked', !!task); body.classList.toggle('lesson', !!task?.lesson); body.classList.toggle('asking', ['choose', 'inside'].includes(task?.lesson?.id)); body.classList.toggle('demo', !!task?.demo); shown.task = null; if (!task) return; $('tKind').textContent = lessonLine(); $('tName').textContent = $('tNote').textContent = $('tText').textContent = ''; $('tDots').replaceChildren(...Array.from({ length: task.lesson ? 3 : 1 }, () => document.createElement('i'))); $('tDots').hidden = !!task.demo; }
// On a phone the lesson speaks through the stick and the button themselves: a yellow dot on the rim shows where to push,
// and in a demo the real stick and button move by themselves.
let handX = 0, handY = 0;
function showHands(press, need, dt) {
  if (!body.classList.contains('touch')) return;
  const m = flip ? -1 : 1, nx = need.includes('up') ? -m : need.includes('down') ? m : 0, ny = need.includes('pump') ? -1 : need.includes('stall') ? 1 : 0, l = Math.hypot(nx, ny), st = $('stick');
  st.classList.toggle('need', l > 0); if (l) { st.style.setProperty('--nx', nx / l); st.style.setProperty('--ny', ny / l); } $('act').classList.toggle('need', need.includes('act')); askFor = ride.call ? '' : need.find(k => NAMES[k]) || '';
  if (!task.demo) return; let x = lastIn.x * m, y = -lastIn.y; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
  handX += (x - handX) * Math.min(1, dt * 14); handY += (y - handY) * Math.min(1, dt * 14); $('knob').style.transform = `translate(${(handX * 46).toFixed(1)}px,${(handY * 46).toFixed(1)}px)`; $('act').classList.toggle('on', !!lastIn.act);
}
function clearHands() { handX = handY = 0; $('knob').style.transform = $('stick').style.left = $('stick').style.top = ''; $('act').classList.remove('on', 'need'); $('stick').classList.remove('on', 'need'); askFor = ''; }
let still = false;
let lastIn = { x: 0, y: 0, act: false };
// The lesson's line on the water and the body arrows. Worked out anew ten times a second from wherever you are.
let line = [], lineT = 0; const drawPose = makePose($('pose')), jv = new THREE.Vector3();
function guide(dt) {
  const c = mode === 'play' && task?.lesson && !card ? task.coach : null, film = reeling() && reel?.f, on = !!(c || film) && ['ride', 'popup', 'air', 'float', 'paddle'].includes(ride.state);
  if (!on) { drawPose(null); line = []; const out = mode === 'play' && !task?.demo && shutting() > 0 && ride.tubed && !deepIn(); return way.update(ride, out, clock, dt); }
  if ((lineT -= dt) <= 0) { lineT = .1; line = ride.tubed ? [] : film ? ahead(ride, null, film.keys.slice(reel.k), 1.3) : ahead(ride, c, null, c.lesson.id === 'cutback' ? 3 : 1.7); }
  const head = [ride.s, ride.pos[1], ride.pos[0]]; way.update(ride, true, clock, dt, line.length ? [head, ...line.slice(1)] : [], (c || reel.f).lesson?.id === 'cutback');
}
function pose() {      // after the camera and the body have moved
  const c = mode === 'play' && task?.lesson && !card && !paused && !(task.cheer > 0) && ['ride', 'popup', 'air', 'float'].includes(ride.state) ? task.coach : null, p = c && !c.judge && POSE[c.step.name]; if (!p) return drawPose(null);
  const at2 = (part, way) => { jv.copy(rider.J[part]); if (way) { jv.x += way[0]; jv.y += way[1]; jv.z += way[2]; } jv.project(camera); return [(flip ? 1 - jv.x : jv.x + 1) / 2 * innerWidth, (1 - jv.y) / 2 * viewH]; }, body2 = ['head', 'hip', 'hf', 'hb', 'ff', 'fb'].map(k => at2(k)), xs = body2.map(q => q[0]), ys = body2.map(q => q[1]);
  drawPose(typeof p === 'function' ? p(ride) : p, at2, innerWidth, viewH, [[Math.min(...xs) + 2, Math.min(...ys) - 6, Math.max(...xs) - 2, Math.max(...ys)], ...['task', 'stick', 'act', 'pauseBtn', 'picks', 'tube'].map(i => $(i).getBoundingClientRect()).filter(q => q.width && (q.height !== 0)).map(q => [q.left, q.top, q.right, q.bottom])]);
}
function trackTask(dt) {
  const aim = water.U.uAim; let to = null;
  if (task?.lesson && mode === 'play') {
    const c = task.coach;
    if (task.next) { if ((task.wait -= dt) <= 0) { const go = task.next; task.next = null; go(); } }
    else {
      const won = c.update(ride, dt, lastIn), after = (s, f) => { task.wait = s; task.next = f; };
      if (won) { audio.chime(4); task.cheer = 2.4; }
      if (task.demo) { if (won && task.preview) after(1.2, () => { task.demo = task.preview = false; task.coach = task.kept; play(); }); else if (won && c.wins === 2) after(1.6, () => menu('learn')); }
      else if (won) { c.say(c.wins < 3 ? 'That is it!' : 'You have got this one'); if (c.wins === 3) { const first = !learned[task.lesson.id]; learned[task.lesson.id] = 1; store.set('learned', learned); if (first) { pop('Learned: ' + task.lesson.name, '', true); after(1.5, () => showCard('learned')); } } }
      if (!task.next && task.lesson.paddle && ride.state === 'ride' && ride.stateT > 2.6) after(0, play);      // a take-off needs a new wave every time
      if (!task.next && !task.demo) { struggling(); if (task.help) after(.8, play); }
    }
    if (card || !task) return;
    const s = c.step, need = c.need(ride), cheer = task.cheer > 0 && !task.next, text = cheer ? task.demo ? 'Now once more at full speed, from the start.' : 'Now go again, from the first step.' : words(s.text), title = cheer ? `${task.lesson.name} done` : s.name, line = lessonLine();
    if ($('tKind').textContent !== line) $('tKind').textContent = line; if ($('tName').textContent !== title) $('tName').textContent = title; if (s.at && ride.state === 'ride' && !line.length) to = s.at;
    if (shown.task !== text) $('tText').textContent = shown.task = text;
    if (!task.demo && $('tNote').textContent !== c.note) { $('tNote').textContent = c.note; $('tNote').className = /^(That|Good|You have)/.test(c.note) ? 'good' : ''; }
    [...$('tDots').children].forEach((d, i) => d.style.setProperty('--w', (c.wins > i) ? '100%' : '0%'));
    const press = { [ride.call?.kind || '-']: true, pump: lastIn.y > .3, stall: lastIn.y < -.3, act: lastIn.act, [flip ? 'right' : 'left']: lastIn.x < -.25, [flip ? 'left' : 'right']: lastIn.x > .25 }, k2 = need.map(k => k === 'up' ? (flip ? 'right' : 'left') : k === 'down' ? (flip ? 'left' : 'right') : k);
    // Time waits: in a demo long enough to read, in a lesson until your hands do what the step asks
    if (!cheer && task.at !== s) { task.at = s; const rhythm = typeof s.need === 'function' || task.lesson.paddle; task.held = 0; task.hold = rhythm || learned[task.lesson.id] && !task.demo || task.demo && c.wins && !task.preview || !task.demo && c.wins ? 0 : task.demo ? 1.8 : 0; }
    if (task.hold > 0 && !task.demo && task.held > .5 && k2.every(k => press[k]) && (need.includes('act') || !lastIn.act)) task.hold = 0;
    for (const k of $('caps').children) { k.classList.toggle('need', k2.includes(k.dataset.k)); k.classList.toggle('down', !!press[k.dataset.k]); }
    showHands(press, need, dt / Math.max(.05, slow));
  } else if (!task && mode === 'play') reached(dt);
  aim.value += ((to ? .75 + Math.sin(clock * 6) * .2 : 0) - aim.value) * Math.min(1, dt * 8);
  if (to) { const s = to[0] * wave.H, q = ride.point(s, Math.min(.98, to[1])); water.U.uAimP.value.lerp(want2.set(s, q[1], q[0]), aim.value < .08 ? 1 : Math.min(1, dt * 6)); }
}
const want2 = new THREE.Vector3();

// --- settings drawer ---
let over = 0, above = 0; let tab = 'Light', poseT = 0, near = 0, nearer = 0, solo = false;      // solo: just the surfer and their clothes, opened by tapping on them
const YOU = ['Surfer', 'Outfit', 'Board'], tabsNow = () => solo ? YOU : ['Light', 'Controls', ...mode === 'menu' ? [] : YOU, ...Object.keys(GROUPS)], looking = () => tuning && (tab === 'Light' || YOU.includes(tab)), posing = () => tuning && YOU.includes(tab);      // on the start screen the surfer has their own card, so Settings leaves them out
function choices(label, list, now, pick) {       // list: [id, name, colours to show]
  const f = document.createElement('fieldset'); f.className = 'choice'; f.append(Object.assign(document.createElement('legend'), { textContent: label }));
  for (const [id, name, dots] of list) {
    const b = Object.assign(document.createElement('button'), { type: 'button' }); b.setAttribute('aria-pressed', id === now); if (dots) { const i = document.createElement('i'); i.style.background = dots; b.append(i); } b.append(name);
    b.onclick = () => { for (const x of f.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b); pick(id); }; f.append(b);
  }
  return f;
}
const bands = c => `linear-gradient(90deg,${c.map((x, i) => `${x} ${i / c.length * 100}% ${(i + 1) / c.length * 100}%`).join(',')})`;
const wearing = (k, v) => { wear[who] = { ...wear[who], [k]: v }; store.set('wear', wear); dress(); redraw.add(who); };
function drawLooks() {
  if (tab === 'Light') return [choices('Light and weather', [['own', 'As the spot has it'], ...Object.entries(LIGHTS).map(([id, l]) => [id, l.name, `linear-gradient(${l.sky[0]},${l.sky[1]} 45%,${l.sky[2]} 60%,${l.water.uMid} 61%,${l.water.uDeep})`])], light, setLight)];
  if (tab === 'Controls') return [choices('Legs button', [['right', 'On the right'], ['left', 'On the left']], store.get('hand', 'right'), v => { store.set('hand', v); layOut(); }), choices('Button size', [['small', 'Small'], ['normal', 'Normal'], ['large', 'Large']], store.get('buttons', 'normal'), v => { store.set('buttons', v); layOut(); }),
    Object.assign(document.createElement('p'), { className: 'saved', textContent: 'For playing with your thumbs. The steering appears wherever your other thumb lands.' })];
  const w = wear[who] || {}, put = k => v => { wearing(k, v); }, P = PEOPLE[who];
  if (tab === 'Board') {      // the rack: a drawing, a name, and what it is good for
    const say = Object.assign(document.createElement('p'), { className: 'saved' }), tell = id => { const b = boardOf(id); say.replaceChildren(Object.assign(document.createElement('strong'), { textContent: `${b.by} ${b.name}, ${b.size}` }), b.text); bars.replaceChildren(...BARS.map((n, i) => { const d = document.createElement('div'), m = document.createElement('i'); m.style.setProperty('--n', b.bars[i]); m.role = 'img'; m.setAttribute('aria-label', `${b.bars[i]} of 5`); d.append(n, m); return d; })); }, bars = Object.assign(document.createElement('div'), { className: 'feel' }), f = choices(`Board for ${P.name}`, Object.entries(BOARDS).map(([id, b]) => [id, b.name]), w.board || 'phantom', id => { put('board')(id); tell(id); over = 7; });
    f.classList.add('rack'); Object.values(BOARDS).forEach((b, i) => { const q = f.querySelectorAll('button')[i], n = Object.assign(document.createElement('span'), { textContent: b.name }); q.setAttribute('aria-label', `${b.by} ${b.name}`); q.innerHTML = drawing(b); q.append(n); }); tell(w.board); say.setAttribute('aria-live', 'polite'); return [say, f, bars];
  }
  if (tab === 'Surfer') return [
    (s => { const p = Object.assign(document.createElement('p'), { className: 'saved' }); p.append(el('strong', `Signature move: ${s.name}`), `${s.text}. Ready at full flow.`); return p; })(SIGNS[signOf(who)]),
    choices('Face, for all surfers', ['natural', 'story', 'dots', 'poster'].map(id => [id, STYLES[id].name]), FACE.style, id => { FACE.style = id; store.set('look', id); dress(); near = 9; for (const k in PEOPLE) redraw.add(k); }),
  ];
  return [
    choices('What to wear', Object.entries(CUTS).map(([id, c]) => [id, c.name]), w.cut || 'own', put('cut')),
    choices('Colours', Object.entries(COLOURS).map(([id, c]) => [id, c.name, bands([(c.top ? c : P).top, (c.top ? c : P).short, (c.top ? c : P).trim])]), w.col || 'own', put('col')),
    choices('Print', Object.entries(PATTERNS), w.pat || 'plain', put('pat')),
  ];
}
// Trying on clothes: away from a ride, the surfer stands still on a clean bit of wave and the camera walks round
function stand() {      // trimming along the middle of the wall, relaxed
  for (let i = 0; i < 40; i++) ride.step(1 / 60, { x: 0, y: 0, act: false }); Object.assign(ride, { head: .05, course: .05, turn: 0, want: 0, lean: 0, comp: .34, crouch: .34, tail: 0, foot: 0, stance: .85, u: .5 }); ride.place(); rider.reset(); for (let i = 0; i < 60; i++) rider.update(ride, .03);
}
function layOut() { input.layout.lefty = store.get('hand', 'right') === 'left'; body.classList.toggle('lefty', input.layout.lefty); body.dataset.buttons = store.get('buttons', 'normal'); }
layOut();
function strike() { body.classList.toggle('looking', looking()); body.classList.toggle('posing', posing()); body.classList.toggle('dressing', solo); $('turnHint').classList.toggle('on', !store.get('turned', false)); if (posing() && mode !== 'play') { newWave(); skipPaddle(); stand(); } if (tuning) camInit = true; }
function drawTune() {
  if (!tabsNow().includes(tab)) tab = tabsNow()[0]; $('tuneName').textContent = solo ? 'You' : 'Settings'; $('tune').dataset.tab = tab; $('tuneClose').textContent = 'Done';
  $('tabs').replaceChildren(...tabsNow().map(n => { const b = document.createElement('button'); b.type = 'button'; b.role = 'tab'; b.textContent = n; b.setAttribute('aria-selected', n === tab); b.onclick = () => { tab = n; drawTune(); strike(); $('knobs').scrollTop = $('tune').scrollTop = 0; }; return b; }));
  const save = () => { store.set('tune', changed()); $('code').value = JSON.stringify(changed()); };
  if (!GROUPS[tab]) { $('knobs').replaceChildren(...drawLooks()); return; }
  $('knobs').replaceChildren(...GROUPS[tab].map(([k, label, lo, hi, def, hint]) => {
    const row = document.createElement('div');
    if (typeof def === 'boolean') { row.className = 'knob'; const l = document.createElement('label'); l.className = 'switch'; l.style.gridColumn = '1/-1'; const i = Object.assign(document.createElement('input'), { type: 'checkbox', checked: T[k] }); i.onchange = () => { T[k] = i.checked; save(); }; l.append(Object.assign(document.createElement('span'), { textContent: label }), i); row.append(l); }
    else {
      const l = Object.assign(document.createElement('label'), { textContent: label, htmlFor: 'k-' + k }), v = Object.assign(document.createElement('button'), { type: 'button', title: 'Back to ' + def }), i = Object.assign(document.createElement('input'), { type: 'range', id: 'k-' + k, min: lo, max: hi, step: .01, value: T[k] });
      const show = () => { v.textContent = def === 1 ? Math.round(T[k] * 100) + '%' : (T[k] > 0 ? '+' : '') + +T[k].toFixed(2); v.setAttribute('aria-label', `${label} is ${v.textContent}. Reset`); row.className = 'knob' + (T[k] !== def ? ' changed' : ''); };
      i.oninput = () => { T[k] = Math.abs(i.value - def) < (hi - lo) * .012 ? def : +i.value; show(); save(); }; v.onclick = () => { T[k] = def; i.value = def; show(); save(); }; show(); row.append(l, v, i);
    }
    if (hint) row.append(Object.assign(document.createElement('small'), { textContent: hint })); return row;
  }));
  $('presets').replaceChildren($('presets').firstElementChild, ...Object.entries(PRESETS).map(([n, p]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => { load(p); save(); drawTune(); }; return b; }));
  save();
}
function dressUp(to = 'Surfer') { solo = true; tune(true, to); }
function tune(open, to) {
  if (open === tuning) return; tuning = open; if (to) tab = to; if (!open) { solo = false; near = nearer = over = 0; } else spin.yaw = spin.pitch = poseT = 0; body.classList.toggle('tuning', open); $('tune').inert = !open; $('tuneBtn').setAttribute('aria-expanded', open); $('liveRow').hidden = mode !== 'play';
  if (open) { drawTune(); $('tuneClose').focus({ preventScroll: true }); if (mode === 'play') hold(!!card || !$('live').checked); }
  else { faces(); if (mode === 'learn') rewind(); camInit = camInit || !!body.classList.contains('looking'); }
  strike(); if (open) $('tabs').querySelector('[aria-selected=true]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  else { $('code').hidden = true; if (mode === 'play') { if (paused) { body.dataset.mode = 'pause'; $('resume').focus(); } else { hold(!!card); if (card) $('bGo').focus(); } } else $('tuneBtn').focus({ preventScroll: true }); }
}
function hold(v) { frozen = v; input.active = !v && !paused; if (v) audio.quiet(); else if (!paused) { audio.start(); slow = .15; } }

// --- events from the ride ---
let wantWay = null, pushed = 0, ending = '', shown = {}, tipT = 0;
function pop(text, pts, big, fit) {
  const d = document.createElement('div'); d.className = 'pop' + (big ? ' big' : '') + (fit > 0 ? ' fit' : fit < 0 ? ' miss' : ''); const a = document.createElement('strong'); a.textContent = text; d.append(a);
  if (pts) { const s = document.createElement('span'); s.textContent = pts; d.append(s); if (/\+$/.test(pts)) { d.classList.add('chain'); $('pops').replaceChildren(); } }
  { const P = $('pops'); P.style.top = ''; const gap = task && body.classList.contains('touch') ? $('task').getBoundingClientRect().bottom + 24 - P.getBoundingClientRect().top : 0; if (gap > 0) P.style.top = P.offsetTop + gap + 'px'; }      // below the lesson card, however many lines it has: a name floats up as it fades
  $('pops').prepend(d); while ($('pops').children.length > 2) $('pops').lastChild.remove(); setTimeout(() => d.remove(), 1900);
}
// The line so far, above the name of the move that was just added to it
function lineSaid(e) { const L = ride.line?.names || [], n = L.length; if (/^Too /.test(e.note) || n < 2 || L.at(-1) !== e.name) return e.note; return (n > 3 ? '… ' : '') + L.slice(-3, -1).join(' + ') + ' +'; }
// The next stretch of wave, as a sign standing on it: what it is, and the turns that suit it. It comes to you as the wave does.
const DO = { photo: ['Photo: big move', []], tube: ['Photo: get barrelled', []], spray: ['Spray them', ['snap']], buoy: ['Fly over it', ['air']], dare: ['Bonus', []], end: ['End section', ['lip']] };
// The peak that comes from the other end: named from far off, so there is time to line it up
const endAhead = () => wave.meets && !ride.call && wave.gone(ride.s) < wave.spot.peel * 4 && wave.gone(ride.s) > wave.spot.peel * .8 ? { x: wave.broke + wave.far, kind: 'end', t: 1, end: true } : null;
const nextThing = () => { let best = null; for (const g of goals) if (!g.done) for (const t of g.things || []) if (!t.hit && t.kind !== 'word') { const d = away(t, ride); if (d > wave.peel * .35 && d < wave.peel * AHEAD && (!best || t.x < best.x)) best = { x: t.x, kind: t.kind, t }; } return best; };
const nextDare = () => { const d = dares && ride.dare; return d && d.x - wave.broke - ride.s > wave.peel * (d.tube ? .35 : 1.15) ? { x: d.x, kind: 'dare', t: d } : null; };
const AHEAD = 2.6, nextV = new THREE.Vector3(); let nextK = '';
function sign() {
  const box = $('ahead'), x = wave.broke + ride.s, N = ride.state === 'ride' && !ride.tubed && !task?.lesson && !wave.closing && ride.rideT > .4 ? endAhead() || nextThing() || nextDare() || nextSection(wave, x) : null, on = !!N && (N.end || (N.x - x) / wave.peel < AHEAD && (N.x - x) > wave.peel * (N.t ? .35 : .25) && (N.t || !!SECTION[N.kind]));
  const show = on && !$('pops').querySelector('.big'); box.classList.toggle('on', show); if (!show) return;
  const used = {}, turns = N.kind === 'dare' ? [N.t.move] : N.t ? DO[N.kind][1] : fits(N.kind, 1, used, ride.v), k = N.kind + turns + flip; if (k !== nextK) { nextK = k; box.firstElementChild.textContent = N.kind === 'dare' ? `Bonus: ${DEEDS[N.t.move] || NAMES[N.t.move]}` : N.t ? DO[N.kind][0] : SECTION[N.kind]; box.lastElementChild.innerHTML = turns.map(t => icon(t, flip, 24)).join(''); }
  const s = N.t ? N.x - wave.broke : N.x - wave.broke + wave.peel * .35, p = ride.point(s, .98); nextV.set(s, p[1], p[0]).project(camera); const w = box.offsetWidth / 2 + 10, sx = (flip ? 1 - nextV.x : nextV.x + 1) / 2 * innerWidth, behind = nextV.z > 1, W = innerWidth, low = viewH < 521, top = low ? 148 : Math.max(viewH * .36, 264), bot = low ? 172 : Math.max(viewH * .5, 270);
  box.style.transform = `translate(${clamp(behind ? (flip ? W : 0) : sx, w, W - w).toFixed(1)}px,${clamp((1 - nextV.y) / 2 * viewH - 14, top, bot).toFixed(1)}px) translate(-50%,-100%)`;
}
const countTrick = () => store.set('tricked', store.get('tricked', 0) + 1);
let bumpT = -9, handT = 0, aimedAt = '';
function onEvent(kind, e) {
  const live = mode === 'play', p = [ride?.s ?? 0, ride?.pos?.[1] ?? 0, ride?.pos?.[0] ?? 0];
  if (kind === 'bump') { audio.slap(e.power * (.4 + .6 * e.stiff)); if (live && e.stiff > .6) store.set('bumped', store.get('bumped', 0) + 1); const c = rider.C, F = rider.F; for (let i = e.power * 14; i > 0; i--) foam.drop(c.x + F.x * .5, c.y + .05, c.z + F.z * .5, .012 + Math.random() * .03, F.x * 2 + Math.random() * 3 - 1.5, 1 + Math.random() * 2.2, F.z * 2 + Math.random() * 3 - 1, .3 + Math.random() * .3); bumpT = clock; }
  if (kind === 'spit') { mist.spit(1); for (let i = 0; i < (phone ? 60 : 110); i++) foam.drop(-1 - Math.random() * 5, .6 + Math.random() * wave.H * .5, 1.5 + Math.random() * 2.5, .012 + Math.random() * Math.random() * .05, 14 + Math.random() * 14, Math.random() * 3, Math.random() * 3, .7 + Math.random() * .5); audio.whoosh(1); }
  if (kind === 'wipe') { foam.burst(...p, phone ? 14 : 24, 1.1); ending = e.why + '.' + (e.lost > 1 ? ` The bonus for ${e.lost} linked moves went with you.` : ''); }
  if (kind === 'out') ending = e.how + '.';
  if (kind === 'land') { foam.burst(p[0] - .8, p[1], p[2], 5, .3); ripple.drop(p[0], p[1], p[2], .8, 2.2, .6); }
  if (!live) return;
  if (taped()) tape.event(kind, typeof e === 'string' ? e : [e?.name, e?.why, e?.how, e?.note].filter(v => typeof v === 'string' && v).join(', '));
  task?.coach?.event(kind, e); for (const g of goals) g.event(kind, e);
  if (task?.lesson && (kind === 'move' || kind === 'takeoff') && !(typeof task.lesson.goal !== 'function' && task.lesson.goal.includes(e.air || e.name))) return;      // in a lesson only the move you are learning gets called out
  if (kind === 'call' && live) audio.tick(true);
  const dare = dares?.event(kind, e); if (dare) { pop(`${dare.dead ? 'Perfect' : 'Bonus'}: ${e.name}`, `+${many(dare.pay)}${dare.row > 1 ? `, ${dare.row} in a row` : ''}`, true); audio.chime(5 + Math.min(4, dare.row)); audio.whoosh(.5); if (e.trick) countTrick(); return; }
  if (kind === 'move') { if (e.trick) countTrick(); if (e.name !== 'Bottom turn' || taught < 2) pop(e.name, lineSaid(e), e.pts > 2.2, e.fit); audio.chime(e.combo + (e.pts > 3 ? 2 : 0)); if (e.pts > 1.5) audio.whoosh(.5); }
  if (kind === 'takeoff' && e.quality <= .97) pop(e.label);
  if (kind === 'line' && !task?.lesson && e.n > 2 && ride.state !== 'out') { pop(`${e.n} linked`, `+${many(e.cash)}`); audio.chime(4); }
  if (kind === 'flow' && !task?.lesson) { pop('Full flow', `${SIGNS[ride.sign].name} is ready`, true); audio.chime(7); }
  if (kind === 'sign') { store.set('signed', store.get('signed', 0) + 1); audio.whoosh(.7); }
  if (kind === 'move' && /arrel$/.test(e.name) && lastIn.y > .4) store.set('drove', store.get('drove', 0) + 1);
  if (kind === 'out' && String(e.how).includes('doggy')) store.set('doored', store.get('doored', 0) + 1);
  if (kind === 'move' && e.name === 'Roundhouse cutback') store.set('rounded', store.get('rounded', 0) + 1);
  if (kind === 'wipe') { pop('Wipeout', '', true); audio.whoosh(1.2); }
  if (kind === 'air') audio.whoosh(.4);
  if (kind === 'drive') { audio.whoosh(.45); $('legs').classList.remove('hit'); void $('legs').offsetWidth; $('legs').classList.add('hit'); }
  if (kind === 'pump' && e.good || kind === 'drive') { pushT = clock + .4; const b = $('act'); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }
}

// --- coaching: one line at a time, only while someone is still learning ---
// How much of the warning is left before the whole wall comes down, 1..0. Nothing while it is not about to.
const shutting = () => { if (ride.state !== 'ride' || ride.foamy) return 0; const left = wave.gone(ride.s) / Math.max(2, wave.peel), all = ride.tubed ? 3 : 2.4; if (left >= all && !wave.warned) return 0; return wave.warned = clamp(Math.min(left / all, wave.warned || 1), .01, 1); }, deepIn = () => ride.tubed && wave.sn(ride.s) < -.85;
function coach() {
  const shut = shutting(), tip = $('tip'), stick = $('stick'), warn = shut > 0 && !task?.lesson; tip.classList.toggle('warn', warn || ride.state === 'wipe'); if (warn !== shown.warn) { shown.warn = warn; } if (!task?.lesson && (warn && ride.tubed) !== shown.need) stick.classList.toggle('need', shown.need = warn && ride.tubed);
  if (warn || ride.state === 'wipe' && !task?.lesson) {
    const t = !warn ? ride.why : ride.tubed || task ? `Closing out! Steer ${flip ? 'left' : 'right'}` : ride.call ? 'Go for it!'  : `${wave.meets ? 'It closes from the other end!' : 'End section!'} ${body.classList.contains('touch') ? 'Choose Re-entry' : 'Press X'} and hit it`;
    if (warn) { tip.style.setProperty('--left', shut.toFixed(3)); stick.style.setProperty('--nx', flip ? -1 : 1); stick.style.setProperty('--ny', 0); } else tip.style.setProperty('--left', 0);
    if (t !== shown.tip) { shown.tip = t; tipT = clock; tip.textContent = t; } tip.classList.add('on'); return;
  }
  if (task || !T.tips) { $('tip').classList.remove('on'); shown.tip = null; return; }
  const wall = flip ? 'right' : 'left', off = wall === 'left' ? 'right' : 'left', key = body.classList.contains('touch') ? { pump: 'push up', act: 'Tap Legs', hold: 'hold Legs', stall: 'pull the stick down' } : { pump: 'hold ↑', act: 'Press Space', hold: 'hold Space', stall: 'hold ↓' };
  const sn = wave.sn(ride.s), h = wave.hollowS(ride.s), ahead = wave.hollowS(ride.s + wave.H * 2.5); let t = '';
  const next = wave.kind(wave.broke + ride.s + wave.peel * AHEAD), SAY = { race: 'Fast section ahead. Pump, or float over it', fat: 'Flat section ahead. Cut back to the foam', bowl: 'Bowl ahead. Hit the lip, or fly off it', steep: 'Steep section ahead. Hit the lip', wall: 'Open wall ahead. Draw long carves' };
  if (ride.sig || ride.call?.sign || ride.laid > .1 || ride.arch > .1) t = '';
  else if (forking()) t = body.classList.contains('touch') ? 'Which way? Tap, or push the stick' : 'Which way? Press ← or →';
  else if (ride.state === 'paddle' && taught > 2 && ride.s > 9.6 && goals.length) t = `Goal: ${goals.find(g => g.c.thing)?.c.text || goals[0].c.text}`;
  else if (input.resting > 140 && ride.state === 'ride' && !ride.tubed && store.get('gold', 0) < 4) { t = 'Gold marks the moves that fit here'; if (!shown.gold) { shown.gold = 1; store.set('gold', store.get('gold', 0) + 1); } }
  else if (ride.state === 'paddle') t = `${key.act} to stand up when the ring fills`;
  else if (ride.tubed && !ride.trick && ride.fits.length && ride.tubeT > .3 && sn > -3.1) t = `Bonus: ${DEEDS[ride.dare.move]}. ${body.classList.contains('touch') ? 'Slide Legs there and hold' : `Hold ${{ arms: 'X', both: 'Z', rail: 'V', free: 'C' }[ride.dare.move]}`}`;
  else if (ride.poised && Math.abs(ride.bal) > .5 && store.get('poised', 0) < 5) { t = body.classList.contains('touch') ? 'Keep the needle in the gold: small pushes on the stick' : 'Keep the needle in the gold: tap ← and →'; if (shown.poisedAt !== ride) { shown.poisedAt = ride; store.set('poised', store.get('poised', 0) + 1); } }
  else if (ride.tubed) t = ride.tubeT < 1.4 || sn > -3.1 ? (taught < 9 && ride.tubeT > .4 && lastIn.y < -.5 ? 'You are in. Let go of the stick' : ride.tubeT > .7 && !ride.spat && ride.hand < .5 && !ride.trick && store.get('handed', 0) < 2 ? `${body.classList.contains('touch') ? 'Hold Hand' : 'Hold Space'} to drag a hand and go deeper` : ride.hand > .6 && !ride.trick && sn < -2.1 && store.get('drove', 0) < 4 ? `The hand slows you down. Let go, then ${key.pump} to drive out` : ride.tubeT > .5 && !ride.trick && sn > -2.6 && store.get('tricked', 0) < 4 ? body.classList.contains('touch') ? 'Slide Legs and hold: tricks in the barrel' : 'Hold Z, X, C or V: tricks in the barrel' : ride.tubeT > 2.6 && sn > -2 && store.get('doored', 0) < 2 ? `Want out? Hold ${off}, under the lip` : '') : `Too deep. ${key.pump[0].toUpperCase() + key.pump.slice(1)} to drive out`;
  else if (ride.state === 'ride' && ride.lastTube > .7 && ride.clear < 2 && ahead > .7 && h > .7 && sn > -.2) t = `Still hollow. ${key.stall[0].toUpperCase() + key.stall.slice(1)} to go back in`;
  else if (ride.state === 'ride' && ahead > .6 && h < .95 && sn > .1 && sn < 5) t = `Hollow section: ${key.stall} and let the lip come over you`;
  else if (ride.state === 'ride' && ride.call?.kind === 'cut' && !ride.tubed) t = store.get('rounded', 0) < 4 && ride.call.home ? ride.call.home < 3 ? 'All the way back to the foam' : 'Off the foam and down the line' : '';
  else if (ride.state === 'ride' && !ride.call && !ride.tubed && sn > 2.8 && ride.rideT > 3 && store.get('rounded', 0) < 4) t = `Too far ahead. ${body.classList.contains('touch') ? 'Slide Legs to Cutback' : 'Press N'} for a roundhouse back to the foam`;
  else if (ride.state === 'ride' && taught < 9 && !ride.call && SAY[next] && next !== wave.kind(wave.broke + ride.s) && ride.rideT > 3) t = SAY[next];
  else if (ride.state === 'ride' && ride.ready && !(ride.wishT > 0) && !ride.call?.sign && store.get('signed', 0) < 3) t = `${body.classList.contains('touch') ? 'Tap' : 'Press E for'} ${SIGNS[ride.sign].name}`;
  else if (ride.state === 'ride' && clock - bumpT < 2.2 && store.get('bumped', 0) < 4 && ride.stiff > .5) t = `Bumpy: ${key.hold} and your knees soak it up`;
  else if (ride.state === 'ride' && taught < 12 && ride.line?.names.length && ride.quiet > 1.7 && ride.quiet < 3.2) t = 'Keep your flow. Link the next move';
  else if (ride.state === 'ride' && taught < 4) {
    const r = ride.rideT, pct = r % 60;
    if (sn < -.1 && h < .5) t = 'The foam is catching you. Pump!';
    else if (sn > 4.5) t = `Too far ahead. Turn ${off}, all the way back to the curl`;
    else if (pct < 5) t = `Steer ${off} to drop, and ${key.hold} to get low`;
    else if (pct < 10) t = `Steer ${wall} up the wall and let go: your legs spring you forward`;
    else if (pct < 15) t = `Hit the lip beside the whitewater, then turn hard ${off}`;
    else if (pct < 9 && body.classList.contains('touch')) t = 'Slide your thumb on Legs: down sinks lower, all the way up springs';
    else if (pct < 17.5) t = body.classList.contains('touch') ? 'Flick Legs toward a turn to choose it, or tap its name' : 'Press Z to snap, X for a re-entry, C to carve';
    else if (pct < 20) t = `Pump: ${key.hold}, let go, hold, let go. Leave the steering alone`;
    else if (pct < 26) t = `For an air, ${key.hold} on the climb and let go at the lip`;
    else if (pct < 32) t = body.classList.contains('touch') ? 'In the air: hold Legs to grab, steer to spin, pull the stick down to flip' : 'In the air: hold Space, Z, X or C to grab, steer to spin, ↓ to flip';
    else if (pct < 37) t = body.classList.contains('touch') ? 'Tap Snap or Carve twice to spin all the way round' : 'Press Z or C twice to spin all the way round';
  }
  if (t !== shown.tip) { if (!t && clock - tipT < 1.2 && ride.state !== 'wipe' && ride.state !== 'out' && !ride.sig && !ride.call?.sign) return; shown.tip = t; tipT = clock; if (t) $('tip').textContent = t; $('tip').classList.toggle('on', !!t); }
}
let legsUp = 0, pushT = 0;
function hud() {
  const s = many(ride.cash); if (s !== shown.s) $('score').textContent = shown.s = s;
  if (!task && wave.spot.real) { const n = wave.name(wave.broke + ride.s), t = `Wave ${heat.length + 1} of ${HEAT}` + (n ? `, ${n}` : ''); if (t !== shown.w) $('waveNo').textContent = shown.w = t; }
  const v = Math.round(ride.v * 3.6) + ' km/h'; if (v !== shown.v) $('speed').textContent = shown.v = v;
  $('meter').style.transform = `scaleX(${clamp((ride.v - 3) / 11)})`;
  { const on = !task?.lesson && !paused && !card && ride.ready && !ride.sig && ['ride', 'air', 'float'].includes(ride.state) && input.point === null, busy = ride.wishT > 0 || !!ride.call?.sign, key = on + ' ' + busy + ride.sign; if (key !== shown.sign) { shown.sign = key; $('sign').classList.toggle('on', on); $('sign').classList.toggle('busy', busy); if (ride.sign) $('signSay').textContent = SIGNS[ride.sign].name; } }
  if (!task?.lesson) { const k = ride.vibe.toFixed(2), n = ride.line?.names.length || 0, x = ride.line?.cash ? many(ride.line.cash) + (ride.times > 1 ? ` ×${ride.times}` : '') : '', thin = n > 1 && !ride.tubed && ride.quiet > ride.patience - 1.4; if (k !== shown.vibe) { shown.vibe = k; $('flowIn').style.transform = `scaleX(${k})`; $('flow').classList.toggle('full', ride.vibe >= 1); } if (x !== shown.links) $('flowN').textContent = shown.links = x; if (thin !== shown.thin) $('flow').classList.toggle('thin', shown.thin = thin); }
  // The button is the legs: the figure bends as they bend, it fills with power while you hold, and says when to let go
  const full = ride.state === 'ride' ? clamp(ride.coil) : 0, ripe = full > .92 && ride.act; if (body.classList.contains('touch')) { const c = ride.act ? full : 0; legsUp += (clamp(ride.comp) - legsUp) * .5; if (Math.abs(legsUp - shown.legs) > .015 || shown.legs === undefined) { shown.legs = legsUp; const k = legsUp, hip = 8 + k * 20, knee = 28 + k * 5, out = 34 + k * 12; $('legShape').setAttribute('d', `M${24 - k * 6} ${hip}L${out} ${knee}L27 46L38 46`); } const d = c.toFixed(2); if (d !== shown.press) $('act').style.setProperty('--d', shown.press = d);
    const say = ride.tubed ? ride.trick ? 'Hold' : 'Hand' : (ride.call && !(ride.call.sign && ride.call.turning) || ride.state === 'float') && !ride.act ? 'Cancel' : clock < pushT ? 'Push!' : ripe && (ride.beat || ride.course > .1) ? 'Let go!' : ride.state === 'air' ? ride.grab > .1 ? ride.grabKind : 'Grab' : ride.act ? 'Hold' : 'Legs'; if (say !== shown.say) { $('actSay').textContent = shown.say = say; $('act').classList.toggle('ripe', say === 'Let go!'); } }
  $('legsIn').style.transform = `scaleX(${full})`; $('legs').classList.toggle('load', ripe);
  const under = ride.coverT > .35, tube = under || ride.tubed && ride.tubeT > .3; $('tube').classList.toggle('on', tube); if (tube) { $('tubeT').textContent = (under ? ride.coverT : ride.tubeT).toFixed(1) + ' s'; const say = under ? 'Under the lip' : wave.sn(ride.s) < -1.9 ? 'Deep in the barrel' : 'In the barrel'; if (say !== shown.tubeSay) $('tube').firstElementChild.textContent = shown.tubeSay = say; }
  gauge();
  const up = ride.state === 'paddle'; $('ring').classList.toggle('on', up);
  if (up) { const [a, b] = Ride.WINDOW, k = clamp((15 - ride.s) / (15 - (a + b) / 2), 0, 1.4); $('ringIn').style.transform = `scale(${k})`; $('ring').classList.toggle('go', ride.s <= a && ride.s >= b); }
  const deep = ride.state === 'ride' && ride.tubed, up2 = ride.state === 'air' || deep; body.classList.toggle('airing', up2);
  { const p = input.point, aimed = p === null || stale ? '' : pointed(p, flip, up2), own = ride.sig || ride.call?.sign, now = own ? '' : deep ? Object.keys(TUBES).find(k => TUBES[k] === ride.trick) || '' : up2 ? ride.grab > .1 ? Object.keys(GRABS).find(k => GRABS[k] === ride.grabKind) || '' : '' : ride.call ? ride.call.whirl ? 'spin' : ride.call.kind : '';
    if (aimed !== aimedAt) { aimedAt = aimed; if (aimed) audio.tick(); }
    drawWheel({ deep, fit: task?.lesson || ride.call || ride.rideT < 1.5 ? [] : deep ? ride.fits.map(d => Object.keys(TUBES).find(k => TUBES[k] === d)) : ride.fits, far: ride.call?.home > 0 || wave.sn(ride.s) > 1.2, flip, up: up2, hot: aimed || now || askFor, lit: askFor, open: (!deep || ride.tubeT > .3) && (p !== null || !!askFor || input.resting > 140) }); }
  sign();
  const fork = forking(), key = fork + '' + flip; if (key !== shown.fork) {      // which side of the peak
    shown.fork = key; $('fork').classList.toggle('on', fork); body.classList.toggle('forking', fork); for (const b of $('fork').children) { const r = b.dataset.way === 'right', w = going(SPOTS[spot], r); b.classList.toggle('on', r === flip); b.lastElementChild.textContent = w.call ? (w.name !== SPOTS[spot].name ? w.name + ': ' + w.call.toLowerCase() : w.call) : ''; } }
  coach();
}

// --- camera: behind the surfer looking down the line, slipping inside when the tube closes over ---
const cam = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3(), aim = new THREE.Vector3(), seen = new THREE.Vector3(), mid = new THREE.Vector3(); let camInit = true, inside = 0, fresh = 0, shake = 0, wasFilm = false;
// The camera stays as far behind the surfer as it can. Only when the falling lip is in the way does it swing out toward the
// beach, and only as far as it takes to see them. blind: no place outside shows them, so it has to go in behind them.
let lostT = 0, swung = 0, blind = 0, tucked = 4, leaving = 0;      // leaving: 1 in the barrel, then runs down as the camera itself follows the surfer out through the mouth of it
// Turning the camera by hand: drag across the wave on the start screen, beside a surfer trying on clothes, or on a lesson clip
const spin = { yaw: 0, pitch: 0, id: null, x: 0, y: 0, moved: false, on: false };
const canTurn = () => !notes.on && (mode === 'menu' && !tuning || mode === 'learn' && !tuning || posing());
addEventListener('pointerdown', e => { spin.moved = false; if (spin.id !== null || e.button || !canTurn() || !(e.target === $('view') || e.target === $('mClip') || mode === 'menu' && !tuning && e.target.closest?.('#menu'))) return; spin.id = e.pointerId; spin.x = e.clientX; spin.y = e.clientY; });
addEventListener('pointermove', e => {
  if (e.pointerId !== spin.id) return; const dx = e.clientX - spin.x, dy = e.clientY - spin.y; if (!spin.moved && Math.hypot(dx, dy) < 9) return;
  if (!spin.moved) { spin.moved = spin.on = true; body.classList.add('turning'); store.set('turned', true); $('turnHint').classList.remove('on'); } spin.x = e.clientX; spin.y = e.clientY; spin.yaw += dx * .008 * (flip ? -1 : 1); spin.pitch = clamp(spin.pitch + dy * .006, -.5, 1.1);
});
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (e.pointerId !== spin.id) return; spin.id = null; spin.on = false; body.classList.remove('turning'); if (k === 'pointerup' && !spin.moved && mode === 'menu' && !tuning && (e.target === $('view') || e.target === $('menu') || e.target.classList?.contains('dock')) && spotAt(e.clientX, e.clientY).startsWith('surfer')) dressUp(); });
addEventListener('click', e => { if (spin.moved) { spin.moved = false; if (e.target.closest?.('#menu,#mClip')) { e.stopPropagation(); e.preventDefault(); } } }, true);      // the end of a drag is not a tap
function turned() {      // swing the wished-for camera round what it looks at, and keep it out of the water
  if (!spin.yaw && !spin.pitch) return; const H = wave.H, dx = want.x - aim.x, dy = want.y - aim.y, dz = want.z - aim.z, flat = Math.hypot(dx, dz), R = Math.hypot(flat, dy), wrap = v => Math.atan2(Math.sin(v), Math.cos(v)), up = clamp(Math.atan2(dy, flat) + spin.pitch, -.15, 1.35); let a = Math.atan2(dz, dx) + spin.yaw;
  if (!posing()) { const off = wrap(a - Math.PI / 2), keep = clamp(off, -1.75, 1.15); a = Math.PI / 2 + keep; spin.yaw += keep - off; }      // round the front of the wave only: from behind there is nothing but its back
  want.set(aim.x + Math.cos(a) * Math.cos(up) * R, aim.y + Math.sin(up) * R, aim.z + Math.sin(a) * Math.cos(up) * R);
  want.y = Math.max(want.y, heightAt(wave.sn(want.x), want.z / H, wave.hollowS(want.x)) * H * wave.size(wave.broke + want.x) + .55, .6);
}
const spot3 = { x: 0, y: 0, z: 0 }, body3 = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }], sees = (x, y, z) => { spot3.x = x; spot3.y = y; spot3.z = z; return body3.every(b => clearLine(wave, spot3, b)); };
function outside(s, y, z, back, round) {      // where the camera stands when it is swung out this far
  const H = wave.H, cs = lerp(s - back, s - Math.min(back, 2.6), round), sn = wave.sn(cs); let cz = Math.max(z + 3.2, H * .85) + T.camSide + round * H * 1.75, cy = lerp(y, H * .36, .6) + 1.05 + T.camHeight + round * H * .18;
  if (sn < 0) cz = Math.max(cz, lipAt(sn, 1, wave.hollowS(cs))[0] * H + .9); return [cs, Math.max(cy, waterAt(wave, cs, cz) + .7), cz];
}
function swing(s, y, z, back, dt) {
  const [a, b] = body3; a.x = b.x = s; a.y = y + .45; b.y = y + 1.35; a.z = b.z = z + .15; let k = 0;
  for (k = .125; k < 1.01; k += .125) if (sees(...outside(s, y, z, back, k))) break;
  const lost = k > 1, now = Math.min(1, k); blind = clamp(blind + (lost ? dt * 5 : -dt * 1.2)); if (leaving > 0 && !lost) return swung += (0 - swung) * Math.min(1, dt * .8);
  if (blind > 0 || ride.tubed) { let q = 4; while (q > 1.8 && !sees(s - q, y + .75, z + .55)) q -= .4; tucked += (q - tucked) * Math.min(1, dt * 5); } else tucked = 4;
  swung += (now - swung) * Math.min(1, dt * (now > swung ? 5 : 1.1)); return camInit ? swung = now : swung;      // out at once, back in slowly
}
function moveCamera(dt) {
  if (reeling()) {      // from the water, close enough to read the body; it follows the surfer along but stays level
    const [a, b, c] = reel.f.cam, H = wave.H, y = lerp(ride.pos[1], H * .5, .45) + Math.max(0, ride.pos[1] - H * 1.05) * .45; want.set(ride.s + a, Math.max(y + b, .8), Math.max(ride.pos[0], 0) * .5 + c); aim.set(ride.s, y + .15, ride.pos[0] * .8); inside = 0; shake = 0; turned();
    if (camInit) { cam.copy(want); look.copy(aim); camInit = false; } else { cam.lerp(want, Math.min(1, dt * (spin.on ? 16 : 5))); look.lerp(aim, Math.min(1, dt * 7)); }
    camera.position.copy(cam); camera.up.set(0, 1, 0); camera.lookAt(look); const c2 = $('mClip'), part = Math.min(1, camera.aspect * c2.clientHeight / (c2.clientWidth || 1)), fov = clamp(Math.atan(Math.tan(.33) / (part || 1)) * 360 / Math.PI, 20, 120); if (camera.view) camera.clearViewOffset(); if (Math.abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); } env.uCam.value.copy(cam); return;
  }
  const H = wave.H, s = ride.s, y = ride.pos[1], z = ride.pos[0], tall = smooth(1, .5, camera.aspect);
  // Coming out: no cut to the side, that would go straight through the falling lip. The camera stays on the surfer's tail until
  // it is out in the open too, and only then drifts back to its usual place.
  if (ride.tubed) leaving = 1; else if (ride.state === 'wipe' || camInit) leaving = 0; else if (leaving > 0) { const x = wave.sn(cam.x); leaving -= dt * (!sees(cam.x, cam.y, cam.z) ? 6 : lipReach(x, wave.hollowS(cam.x)) < .05 ? 2.2 : .3); }
  fresh = leaving > 0 ? 1 : Math.max(0, fresh - dt * .4);
  const riding = ride.state === 'ride' || ride.state === 'float', hid = riding && blind > .5;
  inside += ((ride.tubed || leaving > 0 || hid ? 1 : 0) - inside) * Math.min(1, dt * (ride.tubed ? 4.2 : hid ? 5 : lerp(3.4, 1.3, fresh)));
  if (ride.state !== 'wipe') swing(s, y, z, (5.5 + tall * 1.6) * T.camDist, dt);
  // From the open into the barrel and back the camera has to cross the falling lip. It never rests in between: where the way
  // there shows no surfer, it skips ahead until they are in sight.
  const A = outside(s, y, z, (5.5 + tall * 1.6) * T.camDist, swung), B = [s - tucked * lerp(1, T.camDist, .5), y + .75 + T.camHeight * .2, z + .55 + T.camSide * .2], goal = ride.tubed || leaving > 0 || hid ? 1 : 0, at = k => sees(lerp(A[0], B[0], k), lerp(A[1], B[1], k), lerp(A[2], B[2], k));
  if (riding && Math.abs(goal - inside) > .02) for (let k = inside, n = 0; n < 10; n++) { if (at(k)) { inside = k; break; } k += clamp(goal - k, -.125, .125); }
  let cs = lerp(A[0], B[0], inside), cy = lerp(A[1], B[1], inside), cz = lerp(A[2], B[2], inside);
  if (ride.state === 'air') cy += .5;
  if (idle()) { cz += mode === 'menu' ? .6 : 2.2; cy += .3; }
  const down = ride.state === 'wipe'; if (down) { cs = lerp(s, Math.max(s, -2.4 * H), smooth(.5, 2.2, ride.stateT)) - 2.5; cz = H * 3.5 + 2; cy = H * 1.25 + 1.4; }
  want.set(cs, cy, cz); aim.set(s + lerp(4.2, 7, inside) * T.camLead, lerp(y, H * .45, .5) + lerp(.6, .35, inside), lerp(z - .3, z + 1.4, inside));
  const film = T.beach && !down; if (film) { const far = (H * 2.6 + 7 + tall * 5) * T.camDist; want.set(s + 1.5 * T.camLead, H * .55 + 1.2 + T.camHeight, far + T.camSide); aim.set(s + .8 * T.camLead, lerp(y, H * .45, .45) + .3, 0); }
  if (film !== wasFilm) { wasFilm = film; camInit = true; }
  if (ride.gone) { const C = rider.C; want.set(C.x - 3.4, C.y + 2.1, C.z + 4.6); want.y = Math.max(want.y, ride.sea(want.x, want.z) + 1.1); aim.set(C.x + .9, C.y + .5, C.z - .6); }      // over the back: the camera comes along and leaves the wave to itself
  if (ride.foamy) { const C = rider.C; want.set(C.x - 5.5, C.y + 2.3, C.z + 6.5); aim.set(C.x + 1.2, C.y + .6, C.z - .5); }      // riding the foam to the beach
  if (down) { const C = rider.C, out = 5.4 + tall * 2.5 + (wave.closing ? H * .5 : 0), dx = C.x - 1.6, dh = wave.hollowS(dx), dz = Math.max(C.z + out, (lipReach(wave.sn(dx), dh) > .1 ? lipAt(wave.sn(dx), 1, dh)[0] : 0) * H + 4.2); want.set(dx, Math.max(C.y * .55 + 2.1, heightAt(wave.sn(dx), dz / H, dh) * H * wave.size(wave.broke + dx) + .8), dz); aim.set(C.x + .3, C.y + .35, C.z); if (inside > .25) { inside = 0; camInit = true; } }      // cut to the beach angle
  const pose = posing() && ride.state !== 'wipe';
  if (pose) {
    if (!spin.yaw && !spin.pitch) poseT += dt; near = Math.max(0, near - dt); nearer += ((near > 0 ? 1 : 0) - nearer) * Math.min(1, dt * 4); const C = rider.C, a = lerp(Math.sin(poseT * .38) * .8 + .5, 1.15 + Math.sin(poseT * .5) * .35, nearer), far = lerp(innerWidth < 700 ? 4.4 : 3.3, innerWidth < 700 ? 1.8 : 1.15, nearer);      // close up for a while after choosing a face
    want.set(C.x + Math.sin(a) * far, C.y + .55, C.z + Math.cos(a) * far); aim.set(C.x, C.y + .3, C.z); if (nearer > .01) { const hd = rider.J.head; aim.lerp(hd, nearer); want.set(lerp(want.x, hd.x + Math.sin(a) * far, nearer), lerp(want.y, hd.y + .1, nearer), lerp(want.z, hd.z + Math.cos(a) * far, nearer)); }
    over = Math.max(0, over - dt); above += ((tab === 'Board' ? over > 0 ? 1 : .45 : 0) - above) * Math.min(1, dt * 3); if (above > .01) { want.set(lerp(want.x, C.x + 1.0, above), lerp(want.y, C.y + (innerWidth < 700 ? 3.6 : 2.7), above), lerp(want.z, C.z + 1.5, above)); aim.y -= .35 * above; }      // look down on the deck after picking a board
    want.y = Math.max(want.y, heightAt(wave.sn(want.x), want.z / H, wave.hollowS(want.x)) * H * wave.size(wave.broke + want.x) + .5);
  }
  if (mode === 'menu' && !tuning && !down) { aim.set(s + .9, y + .35, z); if (inside < .5) { want.x = s - 4.2; want.z = Math.max(want.z, z + 4.8); } }      // the start screen is a portrait: the surfer stays in the open part of the picture
  if (pose || mode === 'menu' && !tuning && !down) turned();
  if (camInit) { cam.copy(want); look.copy(aim); camInit = false; }
  lostT = mode === 'play' && riding && !film && !sees(cam.x, cam.y, cam.z) && sees(want.x, want.y, want.z) ? lostT + dt : 0;
  const fd = dt * (spin.on ? 3.5 : T.camFollow) * (ride.foamy ? 3.2 : down ? 1.7 : lostT > .04 ? 5 : 1); cam.x += (want.x - cam.x) * Math.min(1, fd * 5); cam.y += (want.y - cam.y) * Math.min(1, fd * 4); cam.z += (want.z - cam.z) * Math.min(1, fd * 4.5); look.lerp(aim, Math.min(1, fd * 6));
  const fov = clamp(lerp(76, 60, smooth(.5, 1.7, camera.aspect)) + T.camFov, 25, 110); if (Math.abs(fov - camera.fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  shake = Math.max(ride.state === 'wipe' ? .25 * Math.max(0, 1 - ride.stateT) : 0, inside * .025, ride.state === 'ride' ? (ride.jolt || 0) * .035 : 0) * T.camShake;
  camera.position.copy(cam); camera.position.x += Math.sin(clock * 31) * shake * .4; camera.position.y += Math.sin(clock * 27) * shake * .5;
  // However narrow the screen, the surfer stays in the picture: past a third of the way to the edge, the camera turns with them
  if (!down) { const C = mid.copy(rider.C).lerp(rider.J.head, .55), p = camera.position, ax = look.x - p.x, az = look.z - p.z, a0 = Math.atan2(az, ax), d = Math.atan2(Math.sin(Math.atan2(C.z - p.z, C.x - p.x) - a0), Math.cos(Math.atan2(C.z - p.z, C.x - p.x) - a0)), half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect), lim = half * .3, over = Math.sign(d) * Math.max(0, Math.abs(d) - lim) * smooth(1.1, .8, camera.aspect); if (over) { const L = Math.hypot(ax, az), a = a0 + over; seen.set(p.x + Math.cos(a) * L, look.y, p.z + Math.sin(a) * L); } else seen.copy(look); } else seen.copy(look);
  camera.up.set(0, 1, 0); camera.lookAt(seen); camera.rotateZ(film ? 0 : clamp(ride.turn * .012 * T.camTilt, -.05 * T.camTilt, .05 * T.camTilt));
  const small = innerWidth <= 700, front = mode === 'menu' && !tuning, lift = front ? (small ? .2 : viewH < 520 ? .19 : .12) : small && tuning && viewH > 520 ? .2 : small && card ? .17 : 0, shift = looking() && (!small || viewH <= 520) ? $('tune').offsetWidth / innerWidth / 2 * (flip ? -1 : 1) : (idle() && !front && innerWidth > 760 || card && !small) ? (flip ? .16 : -.16) : 0;      // slide the surfer out from behind whatever panel is open
  if (shift || lift) camera.setViewOffset(innerWidth, viewH, innerWidth * shift, viewH * lift, innerWidth, viewH); else if (camera.view) camera.clearViewOffset();
  env.uCam.value.copy(camera.position);
}
const railAt = new THREE.Vector3(), railV = new THREE.Vector3();
// The fingers cut the wall: a furrow with white edges in the water itself, a fan of drops thrown up and back, and a little mist
let dragT = 0;
function trailHand(h, v, dt) {
  const k = clamp(v / 8, .6, 1.3), deep = ride.trick === 'both' ? 1.3 : 1, R = Math.random; if ((dragT += dt) > .018) { dragT = 0; ripple.drop(h.x - .08, h.y, h.z, .3 * deep, -1.7 * k, 1); }
  for (let n = dt * (phone ? 170 : 260) * k * deep; n > R(); n--) { const up = R(); foam.drop(h.x - R() * .12, h.y + .02, h.z + .05, .014 + R() * R() * .04, v * (.3 + R() * .5), .7 + up * 2.6 * k, R() * 1.5 * k, .3 + R() * .4); }      // slower over the ground than the hand, so they fall behind it
  if (dt * 26 * k > R()) foam.puff(h.x - .08, h.y + .04, h.z + .08, .08 + R() * .1, v * (.45 + R() * .3), .5 + R() * .9, .2 + R() * .6, .3 + R() * .3);
}
function sprayFromRail(dt) {
  mist.U.uPx.value = viewH * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360)); if (mist.update(ride, wave, dt) && mode === 'play') audio.whoosh(.4);
  if (ride.hand > .6 && rider.handOn && dt > 0) { if (!handT) store.set('handed', store.get('handed', 0) + 1); handT = 1; const h = rider.hand(), v = ride.v; trailHand(h, v, dt); } else if (ride.hand < .1) handT = 0;      // the wall peels off the fingers
  const r = ride, on = r.state === 'ride' && !r.tubed || r.state === 'float', dirn = Math.sign(r.turn), hard = clamp((Math.abs(r.turn) * r.v - 9) / 26), top = r.turn < 0 && r.u > .6 ? 1 : 0;
  const p = on ? clamp(hard * (top ? .75 + r.crit * .5 : .62)) : 0, { F, R, N, C } = rider;
  // Water leaves the buried rail near the tail and flies to the outside of the turn: over the lip off the top, low and flat off the bottom.
  railAt.copy(C).addScaledVector(F, -.62).addScaledVector(R, -.16 * dirn).addScaledVector(N, -.05);
  const up = (top ? 5.2 + 3.6 * p : 2.0 + 2.6 * p) * T.sprayHigh, out = (top ? 3.2 : 4.2) * (.5 + p) * dirn;
  railV.copy(R).multiplyScalar(out).addScaledVector(F, r.v * (top ? .30 : .16)); railV.y = railV.y * .4 + up; if (top) railV.z = Math.min(railV.z, -1.6);
  spray.emit(dt, railAt, railV, clamp(p * 1.15) * Math.min(1, T.spray)); spray.update(dt, wave.peel);
  if (p < .08 || T.drops <= 0) return;
  for (let i = p * dt * (phone ? 60 : 120) * T.drops * (.5 + T.spray * .5); i > Math.random(); i--) {
    const k = .55 + Math.random() * .65, j = () => (Math.random() - .5) * 1.8;
    foam.drop(railAt.x, railAt.y, railAt.z, (.010 + Math.random() * Math.random() * .045) * (.7 + p), railV.x * k + j() + wave.peel * 0, railV.y * k + j(), railV.z * k + j(), .5 + Math.random() * .5);
  }
}

// --- loop ---
let last = 0, acc = 0, slowFrames = 0, frames = 0, spent = 0, trial = null, settled = false, born = 0;
// A new move plays in slow motion, and time all but stops while you read each new step. It speeds up as you land it.
function lessonPace(dt) {
  if (!task?.demo) return 1; const c = task.coach, L = T.lessonSpeed, full = Math.max(L, .85); if (task.cheer > 0) task.cheer -= dt;
  if (task.hold > 0) { task.hold -= dt; task.held += dt; return .05; }
  if (c.t > 2.5) return Math.max(L, .75);                 // nothing to learn from waiting in slow motion
  if (task.demo) return c.wins && !task.preview && !(task.cheer > 0) ? full : L;
  return learned[task.lesson.id] ? full : L + (full - L) * Math.min(1, c.wins / 3);
}
function advance(dt, control) {
  clock += dt; env.uTime.value += dt; const reelOn = reeling() && !control; if (reelOn) runReel(dt); else {
  slow += (Math.min(ride.state === 'air' ? Math.max(.3, 1 - .22 * T.slowmo) : ride.tubed ? Math.max(.4, 1 - .12 * T.slowmo) : 1, lessonPace(dt)) * T.speed - slow) * Math.min(1, dt * (task?.hold > 0 ? 12 : 6));
  if (wantWay !== null) { goWay(wantWay); wantWay = null; }
  acc = Math.min(acc + dt * slow, .1);
  ride.sign = task?.lesson ? '' : signOf(who); ride.gusts = scenery.look.chop ?? 1; water.U.uChop.value = .55 + .9 * (SPOTS[spot].chop ?? .35) * ride.gusts;
  while (acc >= 1 / 90) {
    const i = control ? control(ride) : mode === 'play' ? (task?.demo ? task.coach.input(ride) : (k => ({ sign: k.sign, drop: k.drop, x: k.x * (flip ? -1 : 1), y: k.y, act: k.act, press: k.press, call: held(k), hold: k.hold, raw: k.x }))(input.read(1 / 90))) : bot.input(ride);
    lastIn = i; { const x = i.raw || 0, to = Math.abs(x) > .55 ? Math.sign(x) : Math.abs(x) < .3 ? 0 : pushed; if (to && to !== pushed && forking() && wantWay === null) wantWay = to < 0; pushed = to; }      // one push, one choice
    ride.step(1 / 90, i); if (taped()) tape.step(1 / 90, ride, i); trackTask(1 / 90); acc -= 1 / 90; if (card) { acc = 0; break; }
  }
  if (ride.state === 'wipe' || ride.state === 'out') { endT += dt; if (idle()) { if (endT > 2) { newWave(); skipPaddle(); } } else if (mode === 'play' && !card && !task?.next && endT > (task?.lesson ? 1.5 : ride.state === 'wipe' ? 2.7 : ride.gone ? 2.5 : ride.beached ? 3 : 1.9)) result(); }
  }
  if (reelOn && reel.stop) slow = 0;
  guide(dt);
  moveCamera(dt); rider.update(ride, dt * slow); water.update(wave, dt * slow); wake.update(ride, dt * slow); ripple.step(ride, dt * slow); sprayFromRail(dt * slow); foam.update(wave, dt * slow, camera.position, ride.tubed); if (mode === 'play') props.update(dares?.list ? [...goals, { things: dares.list }] : goals, ride, rider, flip, clock, dt * slow, camera); scenery.update(wave, clock, camera.position);
  { const f = ride.state === 'wipe' && rider.fall; if (f?.splash) { const c = rider.C; ripple.drop(c.x, c.y, c.z, .7 * f.splash + .2, 2.4 * f.splash, .5); if (f.splash > .6) foam.burst(c.x, c.y, c.z, phone ? 12 : 20, .9); for (let i = 0; i < 26; i++) foam.drop(c.x, c.y, c.z, .02 + Math.random() * .05, wave.peel + Math.random() * 5 - 2.5, 2 + Math.random() * 4, Math.random() * 5 - 1.5, .5 + Math.random() * .5); audio.whoosh(.9); } if (f && f.wet > .5 && f.wet < 1.15) for (let k = dt * slow * (phone ? 16 : 26); k > Math.random(); k--) foam.puff(rider.C.x + Math.random() * 2.4 - 1.2, rider.C.y - .15, rider.C.z + Math.random() * 1.4 - .9, .16 + Math.random() * .3, wave.peel + Math.random() * 2 - 1, .5 + Math.random(), 2.2 + Math.random(), .5 + Math.random() * .5); }
  rain.update(scenery.look.rain || 0, dt * slow, wave.peel, inside);
  water.U.uRider.value.set(ride.s, ride.state === 'air' ? ride.point(ride.s, .6)[1] : ride.pos[1], ride.state === 'air' ? ride.point(ride.s, .6)[0] : ride.pos[0]); water.U.uShadowR.value = ride.state === 'wipe' ? .01 : ride.state === 'air' ? .6 : .85;
  { const on = ride.state === 'ride' || ride.state === 'popup', sh = Math.sin(ride.head);      // the board shoves water aside: harder with speed and rail
    if (on) { water.U.uFwd.value.set(Math.cos(ride.head), sh * ride.tan[1], sh * ride.tan[0]); water.U.uUp.value.set(0, ride.normal[1], ride.normal[0]); } water.U.uPush.value += ((on ? clamp(ride.v / 11) * (.8 + .2 * clamp(Math.abs(ride.turn) * .5)) : 0) - water.U.uPush.value) * Math.min(1, dt * 8); }
  if (onCard()) { cardT += dt; tape?.wait(dt); } else if (mode !== 'result') photo = null;
  if (mode === 'play') { hud(); audio.update(ride); } pose();
}
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (paused && !tuning || document.hidden) return;
  // Too slow? Try fewer pixels, and keep that only if it really made the frames come faster. A phone held at 30 frames
  // a second by its battery saver gains nothing from it and would just look coarse.
  if (raw < .2 && now - (born ||= now) > 1600) { spent += raw; if (raw > .024) slowFrames++; frames++; }
  if (frames >= (trial || known !== null ? 90 : 45)) { const avg = spent / frames; if (trial) { if (avg > trial.avg * .88) { ratio = trial.ratio; settled = true; resize(); } else try { localStorage.setItem(PIXELS, JSON.stringify({ ratio, at: Date.now() })); } catch {} trial = null; } else if (!settled && slowFrames > frames / 2 && ratio > .9) { trial = { avg, ratio }; ratio = Math.max(.9, ratio * .68); resize(); } frames = slowFrames = spent = 0; }
  if (still) { /* a comment is being placed: nothing moves */ } else if (frozen || paused || posing() && mode !== 'play') { const d = clamp(raw, .001, .05); if (looking()) { env.uTime.value += d; rain.update(scenery.look.rain || 0, d, 0, inside); scenery.update(wave, env.uTime.value, camera.position); } moveCamera(d); rider.update(ride, 0); water.update(wave, d); } else advance(clamp(raw, .001, .05));      // while tuning mid-ride the wave holds still but still shows every change
  draw(); if (reeling()) drawReel(); if (taped() && !still && !frozen && !paused) tape.look(flip, () => ({ spots: spotList(), about: sceneNow(), w: innerWidth, h: viewH, boxes: mode === 'play' ? screenNow(viewH, '#pad *,#hud *').boxes : mode === 'result' ? cardNow() : [] }));
}

// --- wiring ---
$('sGo').append(...Object.keys(SPOTS).map(id => { const b = Object.assign(el('button', 'Surf'), { type: 'button', id: 'go-' + id, hidden: true }); b.setAttribute('aria-label', `Surf ${SPOTS[id].name}`); b.addEventListener('click', () => surfAt(id)); return b; }));
// The map above which the wave goes on breaking: a tap shows the spot up there and opens what there is to know about it
const visit = id => { if (mode === 'menu' && !tuning && id !== spot) { setSpot(id); newWave(); skipPaddle(); map.mark(spot, spotDone); } }, spotDone = id => goalsDone(id) === GOALS[id].length;
map = makeMap($('map'), id => { visit(id); aboutSpot(id); }, visit);
// The board that rides this wave best, one tap away
function drawAdvice(id) {
  const [best, why] = PLACES[id].board, b = boardOf(best), has = boardOf(wear[who]?.board) === b, t = el('p'), go = el('button', 'Use it'); t.append(el('strong', has ? `Your ${b.name} suits this wave` : `The ${b.name} suits this wave`), el('span', why)); go.type = 'button'; go.setAttribute('aria-label', `Use the ${b.by} ${b.name}`); go.onclick = () => { wearing('board', best); drawAdvice(id); drawYou(); faces(); $('go-' + id).focus({ preventScroll: true }); };
  $('sBoard').innerHTML = drawing(b); $('sBoard').append(t, has ? el('i', '✓') : go);
}
function aboutSpot(id) {
  const box = $('spot'); box.hidden = !id; body.classList.toggle('reading', !!id); if (!id) return map.mark(spot, spotDone);
  const s = SPOTS[id], o = s.other, p = PLACES[id];
  const b = best[id], fact = (k, v) => { const d = el('div'); d.append(el('dt', k), el('dd', v)); return d; }, way = s.side === 'left' ? '→' : '←';
  $('sName').textContent = s.name; $('sWhere').textContent = `${s.where}. ${s.kind}.`; $('sAbout').textContent = p.about; $('sLine').replaceChildren(lineUp(s.sections));
  $('sFacts').replaceChildren(fact('Breaks', bothWays(s) && !o ? `← or →, ${s.line[0].toLowerCase() + s.line.slice(1)}` : bothWays(s) ? `← ${s.side === 'left' ? o.call : s.call}, → ${s.side === 'left' ? s.call : o.call}` : `${s.side ? way + ' ' : ''}${s.line}`), ...(p.when ? [fact('Best season', p.when)] : []), ...(b?.total ? [fact('High score', many(b.total))] : []), ...(b?.cash ? [fact('Best wave', many(b.cash))] : []));
  drawAdvice(id);
  $('sGoalN').textContent = `Goals, ${goalsDone(id)} of ${GOALS[id].length}`; $('sGoals').replaceChildren(...goalRows(id)); for (const k in SPOTS) $('go-' + k).hidden = k !== id; box.scrollTop = 0; $('go-' + id).focus({ preventScroll: true });
}
$('sBack').addEventListener('click', () => { aboutSpot(''); $('pin-' + spot).focus({ preventScroll: true }); });
$('next').addEventListener('click', next); $('toMenu').addEventListener('click', () => menu()); $('again').addEventListener('click', () => surfAt(openHere() ? onward() : spot)); $('quit').addEventListener('click', () => menu(task ? 'learn' : 'menu'));
$('toLearn').addEventListener('click', () => menu('learn')); $('toGoals').addEventListener('click', () => menu('goals')); $('toPlayers').addEventListener('click', () => menu('players'));
$('pEdit').addEventListener('input', () => { players.rename($('pEdit').value); $('playerList').querySelector('[aria-current] strong').textContent = players.now.name; $('pGone').textContent = `Remove ${players.now.name}`; drawPlayer(); }); $('pEdit').addEventListener('blur', () => { $('pEdit').value = players.now.name; }); $('pEdit').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') $('pEdit').blur(); });
$('pGone').addEventListener('click', () => { const b = $('pGone'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = `Tap again to erase ${players.now.name}’s waves`; return; } players.remove(); swap(); });
 for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => menu());
$('mClip').addEventListener('click', () => { if (reel && !notes.on) reel.stop = !reel.stop; }); $('practise').addEventListener('click', () => school(false)); $('showMe').addEventListener('click', () => school(true));
$('bGo').addEventListener('click', cardGo); $('bShow').addEventListener('click', cardShow);
$('tuneBtn').addEventListener('click', () => tune(true)); $('tuneClose').addEventListener('click', () => tune(false)); $('live').addEventListener('change', e => { if (mode === 'play' && !paused && !card) { hold(!e.target.checked); e.target.blur(); } });
$('resetAll').addEventListener('click', () => { load({}); drawTune(); }); $('copy').addEventListener('click', async () => { const c = $('code'); c.hidden = false; c.select(); let ok = false; try { await navigator.clipboard.writeText(c.value); ok = true; } catch {} $('copy').textContent = ok ? 'Copied' : 'Select and copy below'; setTimeout(() => { $('copy').textContent = 'Copy my settings'; }, 2500); });
addEventListener('keydown', e => { if (e.code === 'KeyT' && !notes.on && !e.target.closest?.('input,textarea') && !e.repeat && !e.ctrlKey && !e.metaKey) tune(!tuning); });
for (const r of document.querySelectorAll('[name=side]')) { r.addEventListener('change', () => { store.set('flip', r.value === 'right'); setSide(r.value === 'right'); camInit = true; if (mode === 'learn') drawLesson(); }); }
$('tip').addEventListener('pointerdown', e => { if (ride.tubed && mode === 'play') { e.preventDefault(); ride.handT = 1.6; } });      // the words about the hand work as a button too
$('sign').addEventListener('pointerdown', e => { e.preventDefault(); input.sign(); });
for (const b of $('fork').children) b.addEventListener('pointerdown', e => { e.preventDefault(); wantWay = b.dataset.way === 'right'; });
$('who').append(...Object.entries(PEOPLE).map(([id, p]) => { const l = document.createElement('label'), i = Object.assign(document.createElement('input'), { type: 'radio', name: 'who', value: id, checked: id === who }), s = document.createElement('span'), pic = Object.assign(new Image(), { src: `img/${id}.webp`, alt: '', id: 'face-' + id }); s.append(pic, Object.assign(document.createElement('b'), { textContent: p.name })); l.append(i, s); i.addEventListener('change', () => setWho(id)); return l; })); $('you').addEventListener('click', () => dressUp()); $('you').addEventListener('keydown', e => { if (/Enter|Space/.test(e.code)) e.stopPropagation(); }); $('resume').addEventListener('click', () => pause(false)); $('pauseBtn').addEventListener('click', () => pause(true));
// Full screen, where the browser has it. iPhones only allow it for video, so there the button never shows.
const fullOn = () => document.fullscreenElement || document.webkitFullscreenElement, goFull = page.requestFullscreen || page.webkitRequestFullscreen;
if (goFull && (document.fullscreenEnabled || document.webkitFullscreenEnabled)) for (const b of document.querySelectorAll('.full')) { b.hidden = false; b.addEventListener('click', async () => { try { await (fullOn() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : goFull.call(page, { navigationUI: 'hide' })); if (fullOn() && phone) await screen.orientation?.lock?.('landscape').catch(() => {}); } catch { b.hidden = true; } }); }
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { for (const b of document.querySelectorAll('.full')) { const t = fullOn() ? 'Leave full screen' : 'Full screen'; if (b.dataset.icon) b.setAttribute('aria-label', t); else b.textContent = t; } });
// --- comments: freeze the moment, name what was tapped, say what was going on ---
const at3 = new THREE.Vector3();
// What is where in the picture now: [name, x, y, reach], as the player sees it
function spotList() {
  const H = wave.H, L = []; const add = (name, a, b, c, w = 1) => { at3.set(a, b, c).project(camera); if (at3.z < 1) L.push([name, (flip ? 1 - at3.x : at3.x + 1) / 2 * innerWidth, (1 - at3.y) / 2 * viewH, w]); };
  if (rider.group.visible) { const J = rider.J, C = rider.C, F = rider.F; for (const [n, k] of [['surfer, head', 'head'], ['surfer, body', 'chest'], ['surfer, hips and legs', 'hip'], ['surfer, front hand', 'hf'], ['surfer, back hand', 'hb'], ['surfer, front knee', 'kf'], ['surfer, back knee', 'kb']]) add(n, J[k].x, J[k].y, J[k].z, 2.4); for (const f of [-.8, -.4, 0, .4, .8]) add(f < -.5 ? 'board, tail' : f > .5 ? 'board, nose' : 'board', C.x + F.x * f, C.y + F.y * f, C.z + F.z * f, 2.2); for (const b of [1.5, 2.5, 3.5]) { const q = ride.point(ride.s - b, clamp(ride.u, -1, 1)); add('spray and track behind the board', ride.s - b, q[1], q[0], 1.4); } }
  for (let s = -8; s <= 9; s += .5) for (const u of [-1, -.5, 0, .25, .5, .75, 1]) { const q = ride.point(s * H, u), h = wave.hollowS(s * H); add(s < lerp(-1, -5, h) ? 'whitewater' : u < 0 ? 'flat water in front of the wave' : s < -.1 && h > .5 ? 'inside of the barrel' : u === 1 ? 'lip of the wave' : 'face of the wave', s * H, q[1], q[0]); }
  L.push(...still ? laid : buttonList());
  return L;
}
const buttonList = () => { const B = [];
  for (const [id, n] of [['act', 'legs button'], ['stick', 'stick'], ['sign', 'signature move button'], ['pauseBtn', 'pause button'], ['tip', 'tip'], ['flow', 'flow bar'], ['score', 'score']]) { const e = $(id), r = e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect(); if (r && r.width) B.push([n, r.left + r.width / 2, r.top + r.height / 2, 1, r.width / 2, r.height / 2]); }
  return B; };
// The card with the photo on it. The photo's canvas is used again for the next one, so the tape gets its own.
function cardNow() { return screenNow(viewH, '#result,#result *').boxes.map(b => { if (b.img !== $('shot')) return b; if (!photo) { photo = document.createElement('canvas'); photo.width = b.img.width; photo.height = b.img.height; photo.getContext('2d').drawImage(b.img, 0, 0); } return { ...b, img: photo }; }); }
let laid = [];      // where the buttons lay just before the comment view made everything smaller
function spotAt(px, py, L = spotList()) {
  let name = '', d = 1e9; for (const [n, x, y, w, rw, rh] of L) { if (rw) { if (Math.abs(px - x) < rw + 6 && Math.abs(py - y) < rh + 6) return n; continue; } const e = Math.hypot(x - px, y - py) / w; if (e < d) { d = e; name = n; } } return d < 70 ? name : py < viewH * .45 ? 'sky and scenery' : 'water';
}
function sceneNow() {
  const l = task?.lesson, c = task?.coach, screen = { menu: 'start screen', learn: `lesson page for ${lesson.name}`, goals: 'goals list', players: 'players page', result: 'result screen', pause: 'pause screen' }[mode === 'play' && paused && !wasLive ? 'pause' : mode];
  const title = screen || (l ? `${l.name} ${task.demo ? 'demo' : 'lesson'}, step ${Math.min(c.i + 1, l.steps.length)} ${l.steps[c.i]?.name || ''}` : `free surf at ${SPOTS[spot].name}`);
  const diff = Object.entries(T).filter(([k, v]) => v !== DEFAULTS[k]).map(([k, v]) => k + '=' + v).join(' ');
  return { title, detail: `${SPOTS[spot].name}, breaking ${flip ? 'right' : 'left'}, ${who} wearing ${Object.values(wear[who] || {}).join(' ') || 'own'}, light ${light}. ${shown.tip ? `tip "${shown.tip}". ` : ''}${ride.state}${ride.tubed ? ' in tube' : ''} t=${ride.t.toFixed(1)}s s/H=${(ride.s / wave.H).toFixed(2)} u=${ride.u.toFixed(2)} head=${ride.head.toFixed(2)} turn=${ride.turn.toFixed(1)} v=${ride.v.toFixed(1)} hollow=${wave.hollowS(ride.s).toFixed(2)} input x=${lastIn.x.toFixed(1)} y=${lastIn.y.toFixed(1)} act=${+!!lastIn.act}. Last moves: ${ride.moves.slice(-3).map(m => m.name).join(', ') || 'none'}. ${innerWidth}x${viewH} ${body.classList.contains('touch') ? 'touch' : 'keys'}${diff ? '. Settings: ' + diff : ''}` };
}
let wasLive = false;
// Everything Claude needs to see what the player saw. The game is drawn once more, so that its picture can be copied.
let cardT = 9, photo = null;
const onCard = () => mode === 'result' && cardT < .8;      // the result card belongs to the story as well: its first moments are kept
const taped = () => tape && (mode === 'play' || mode === 'menu' && !posing() || onCard());      // the wave behind the start screen is remembered too
function report(words, about, marks, i) {      // whatever goes wrong with the picture, the words still go out
  try { const r = picture(words, about, marks, i), jpg = r.image.toDataURL('image/jpeg', .8).split(',')[1]; if (!jpg) throw Error('empty picture'); return { log: r.log, jpg }; }
  catch (e) { let what = ''; try { const a = sceneNow(); what = `${a.title}. ${a.detail}`; } catch {} return { jpg: '', log: `${words}\n\nAbout: ${about}\n${what}\n\nNo picture: ${e?.message || e}\n${String(e?.stack || '').slice(0, 600)}` }; }
}
// A small picture of one moment as it will be sent, with what was drawn on it
function preview(marks, i, long) { const p = tape.pics[i], now = p?.c || (draw(), tape.now(flip)), ui = p ? { w: p.w, h: p.h, boxes: p.boxes || [] } : screenNow(viewH), k = long / Math.max(now.width, now.height), c = document.createElement('canvas'); c.width = now.width * k; c.height = now.height * k; paint(c.getContext('2d'), now, ui, marks, 0, 0, c.width, c.height); return c; }
function picture(words, about, marks, i) {
  const then = tape.pics[i], a = then?.about || sceneNow(), inset = ['t', 'b', 'l', 'r'].map(k => { const e = document.createElement('i'); e.style.cssText = `position:fixed;height:env(safe-area-inset-${{ t: 'top', b: 'bottom', l: 'left', r: 'right' }[k]},0px)`; document.body.append(e); const h = e.offsetHeight; e.remove(); return h; });
  const o = { words, about, marks, detail: `${a.title}. ${a.detail}`, screen: `screen ${screen.width}x${screen.height}, page ${innerWidth}x${innerHeight}, drawn ${viewH}, doc ${page.clientHeight}, edges ${inset.join('/')}, ${navigator.standalone ? 'home screen' : matchMedia('(display-mode: browser)').matches ? 'browser' : 'app'}, pixels ${ratio.toFixed(2)}, ${(navigator.userAgent.match(/OS [\d_]+|Android [\d.]+/) || ['desktop'])[0]}` };
  if (then) return { image: tape.sheet({ ...o, now: then.c, ui: { w: then.w, h: then.h, boxes: then.boxes || [] } }, i), log: tape.log(o, i) };
  const ui = screenNow(viewH); draw(); const now = tape.now(flip); if (!rewindable()) tape.clear();
  return { image: tape.sheet({ ...o, now, ui }), log: tape.log(o) };
}
const rewindable = () => tape?.pics.length > 1 && (mode === 'play' || mode === 'result' || tape.idle < 9e4);
// back: how many seconds before the button to start from. Nobody taps in time.
const notes = makeNotes({ spotAt, scene: sceneNow, report: tape && report, preview, rewind: () => rewindable() ? { pics: tape.pics, end: tape.time, events: tape.events, back: mode === 'play' ? 2 : 0 } : null, freeze() { laid = mode === 'play' ? buttonList() : []; still = true; wasLive = mode === 'play' && !paused && !card; if (mode === 'play' && !paused && !tuning) hold(true); }, thaw() { still = false; if (!tuning && mode === 'play' && !paused && !card) { hold(false); if (wasLive) pause(true); } wasLive = false; } });
const muteText = () => { for (const b of document.querySelectorAll('.mute')) { const t = audio.muted ? 'Sound off' : 'Sound on'; if (b.dataset.icon) { b.setAttribute('aria-label', t); b.classList.toggle('off', audio.muted); } else b.textContent = t; } }; muteText();
for (const b of document.querySelectorAll('.mute')) b.addEventListener('click', () => { audio.mute(!audio.muted); store.set('muted', audio.muted); muteText(); });
input.on(k => { if (notes.on) return; if (tuning) { if (k === 'pause') tune(false); return; } if (card) { if (k === 'confirm') cardGo(); else if (k === 'pause') menu('learn'); return; } if (k === 'pause' && mode === 'menu' && !$('spot').hidden) aboutSpot(''); else if (k === 'pause') pause(!paused); else if (k === 'blur' && mode === 'play' && !paused) pause(true); else if (k === 'confirm') { if (mode === 'result') next(); else if (mode === 'menu') { heat = []; play(); } else if (paused) pause(false); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !paused && !card && !notes.on) pause(true); });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') body.classList.add('touch'); });

let arrived = null;
function useSaved(s) {      // the account knew better than this browser: take it over, but never in the middle of a ride
  if (mode !== 'menu' || tuning) { arrived = s; return; } arrived = null;
  Object.assign(learned, s.learned); Object.assign(beaten, s.beaten); Object.assign(best, s.best); taught = Math.max(taught, s.waves || 0);
  for (const id in s.wear || {}) if (PEOPLE[id]) { wear[id] = s.wear[id]; redraw.add(id); } if (STYLES[s.look]) { FACE.style = s.look; for (const k in PEOPLE) redraw.add(k); } if (PEOPLE[s.who]) who = s.who; if (typeof s.light === 'string') light = s.light; if (typeof s.flip === 'boolean') flip = s.flip; load(s.tune || {});
  if (typeof s.muted === 'boolean') { audio.mute(s.muted); muteText(); } setWho(who); if (s.sides) store.set('sides', s.sides); store.set('flip', flip); setSpot(SPOTS[s.spot] ? s.spot : spot, true); store.set('spot', spot); menu(); setTimeout(faces, 300);
}
if (STYLES[FACE.style].real) await Promise.race([loadHead(who), new Promise(ok => setTimeout(ok, 5000))]);      // the surfer's own skin and hair before the curtain goes up
{ const kept = store.get('face', ''); if (kept && store.get('faceOf', '') === lookOf(who)) { $('face-' + who).src = kept; redraw.delete(who); } drawYou(); }      // their picture from last time, so the start stays smooth
setSpot(spot, true); menu(); connect(useSaved); body.classList.add('ready'); setTimeout(faces, 600); Object.keys(PEOPLE).forEach((id, i) => setTimeout(() => loadHead(id), 3500 + i * 1500));
if (location.hash === '#debug') window.surf = { T, tape, picture, run: () => frame(performance.now()), beat: g => Object.assign(beaten, g), goals: () => goals, sees, ripple, renderer, water, mist, way, spotAt, advance, play, menu, setSpot, setLight, portrait, foam, spray, rider: () => rider, tune, dress, wear, frame: d => { env.uTime.value += d; scenery.update(wave, env.uTime.value, camera.position); rain.update(scenery.look.rain || 0, d, 0, inside); moveCamera(d); rider.update(ride, 0); water.update(wave, d); draw(); }, result, render: () => { draw(); if (reeling()) drawReel(); }, reel: () => reel, eye: () => ({ swung, blind, inside, tucked, leaving, cam, want }), get ride() { return ride; }, get wave() { return wave; }, bot: () => bot, info: () => renderer.info.render, camera, foam, water, T, rider: () => rider, setWho, setSide, school: (id, demo) => { lesson = LESSONS.find(l => l.id === id); school(demo); }, challenge: id => challenge(CHALLENGES.find(c => c.id === id)), get task() { return task; }, get card() { return card; }, get frozen() { return frozen; } };
else requestAnimationFrame(frame);
