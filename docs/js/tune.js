// Every number a player may drag. T holds the live values; all other files read them each frame.
// [key, label, min, max, default, hint]   a boolean default makes it a switch
export const GROUPS = {
  Camera: [
    ['beach', 'Film from the beach', 0, 1, false, 'Side-on view, like a contest broadcast'],
    ['camDist', 'Distance', .5, 2.4, 1, 'How far behind the surfer'],
    ['camHeight', 'Height', -1, 4, 0, 'Metres up or down'],
    ['camSide', 'Sideways', -2, 6, 0, 'Metres toward the beach'],
    ['camLead', 'Look ahead', 0, 2.5, 1, 'How far down the line it looks'],
    ['camFov', 'Lens width', -20, 25, 0, 'Degrees. Wider feels faster'],
    ['camFollow', 'Follow speed', .3, 2.5, 1, 'Low is dreamy, high is locked on'],
    ['camTilt', 'Tilt in turns', 0, 6, 1, 'Camera rolls with the surfer'],
    ['camShake', 'Shake', 0, 3, 1, 'In the barrel and in wipeouts'],
  ],
  Water: [
    ['lines', 'Lines on the face', 0, 2, 1, 'Strokes of water drawn up the wave'],
    ['flow', 'Flow speed', 0, 3, 1, 'How fast water runs up the wave'],
    ['glints', 'Sun glints', 0, 2, 1, ''],
    ['spray', 'Spray sheet', 0, 2.5, 1, 'The curtain thrown off the rail'],
    ['sprayHigh', 'Spray height', .4, 2, 1, ''],
    ['drops', 'Droplets', 0, 2.5, 1, 'Loose drops around the sheet'],
    ['ripples', 'Ripples', 0, 2, 1, 'Waves and foam that spread from your board'],
    ['bumps', 'Water feel', 0, 2, 1, 'Chop and your own wake, felt through the board'],
    ['trail', 'Trail length', 0, 2, 1, 'The track the board leaves'],
    ['trailWide', 'Trail width', .4, 2.5, 1, ''],
    ['wind', 'Offshore wind', 0, 4, 1, 'Mist blown back off the lip'],
  ],
  Wave: [
    ['height', 'Height', .55, 1.7, 1, 'Times the normal size'],
    ['peel', 'Peel speed', .75, 1.25, 1, 'How fast the break runs down the line'],
    ['hollow', 'Hollowness', -1, 1, 0, 'Right for barrels, left for soft walls'],
    ['patience', 'Waits for you', 0, 1.8, 1, 'How much the wave slows when you fall behind'],
    ['length', 'Ride length', .5, 2.5, 1, 'Starts with your next wave'],
  ],
  Riding: [
    ['turn', 'Turn sharpness', .5, 1.8, 1, 'How tight an arc the board can draw'],
    ['react', 'Rail response', .4, 2.5, 1, 'How quickly a turn starts'],
    ['grip', 'Grip', .3, 2.5, 1, 'Low slides, high holds the line'],
    ['push', 'Wave push', .6, 1.6, 1, 'Speed the wave gives you'],
    ['drag', 'Water drag', .5, 1.8, 1, 'Speed the water takes away'],
    ['pump', 'Pump and spring power', 0, 2.5, 1, 'Speed your legs make'],
    ['spring', 'Leg spring speed', .5, 2, 1, 'Low is smooth, high is snappy'],
    ['air', 'Air height', .5, 1.8, 1, ''],
    ['feet', 'Back foot moves', 0, 1, true, 'Forward to trim, back to turn, on the tail to stall'],
    ['lean', 'Body lean', 0, 1.8, 1, 'Looks only'],
    ['arms', 'Arm movement', 0, 1.8, 1, 'Looks only'],
    ['loose', 'Looseness', .4, 2, 1, 'Looks only. High moves later and softer'],
    ['outline', 'Ink outline', 0, 2.5, 1, 'Looks only'],
  ],
  Game: [
    ['speed', 'Game speed', .5, 1.3, 1, 'Slow it down while you learn'],
    ['lessonSpeed', 'Show me speed', .25, 1, .5, 'How slow Show me plays'],
    ['slowmo', 'Slow motion', 0, 2.5, 1, 'In the air and in the barrel'],
    ['easy', 'Easy landings', 0, 1, false, 'Any landing angle is fine'],
    ['tips', 'Coach tips', 0, 1, true, ''],
  ],
};
export const PRESETS = {
  Standard: {},
  Mellow: { speed: .82, patience: 1.5, turn: 1.1, pump: 1.4, height: .85, easy: true },
  'Big day': { height: 1.45, push: 1.18, drag: .9, peel: 1.06, camDist: 1.3, camFov: 6, spray: 1.5, sprayHigh: 1.35, wind: 2.5, camShake: 1.6 },
  Loose: { grip: .55, react: 1.6, turn: 1.3, spring: 1.35, air: 1.35, camTilt: 3 },
};
export const DEFAULTS = {}; for (const g of Object.values(GROUPS)) for (const [k, , , , d] of g) DEFAULTS[k] = d;
export const T = { ...DEFAULTS };
export const changed = () => Object.fromEntries(Object.entries(T).filter(([k, v]) => v !== DEFAULTS[k]));
export function load(o = {}) { for (const k in DEFAULTS) T[k] = typeof o[k] === typeof DEFAULTS[k] ? o[k] : DEFAULTS[k]; }
