/* Spot the Difference: original standalone gameplay adapted to the shared floor-game canvas.
   The host supplies floor/mouse input; levels, generated scenes, scoring, and artwork stay in this module.
   KEYS: Esc back/pause | F3 debug | F11 fullscreen | P pause | H hint
         +/- or wheel zoom | arrows pan | C calibrate (on the menu) | B relearn LiDAR background */
(() => {
"use strict";
// ============================================================================
// 1. CONSTANTS AND HELPERS
// ============================================================================
const LOGICAL_W = 1600, LOGICAL_H = 1000;
const IMAGE_W = 1600, IMAGE_H = 1200;
const CARD_IMG_W = 756, CARD_IMG_H = 567, CARD_Y = 134, CARD_X = [28, 816];
const ZOOMS = [1.0, 1.5, 2.2];
const COUNTDOWN_S = 3.0;
const HINTS_PER_LEVEL = 2;
const MAX_PARTICLES = 400;
const SAVE_KEY = "myra_spot_difference";
const TAU = Math.PI * 2;

// Levels: [differences, seconds, allowed edit kinds]. Colours, scene tables, sound table.
const LEVELS = {
  1: [3, 120, ["missing", "color", "added"]],
  2: [4, 130, ["missing", "color", "added", "size"]],
  3: [5, 145, ["missing", "color", "size", "swap", "added"]],
  4: [6, 160, ["color", "size", "swap", "flip", "missing", "added"]],
  5: [7, 180, ["flip", "size", "color", "swap", "missing"]],
};
const WHITE = [255, 255, 255];
const INK = [24, 28, 52];
const GOLD = [255, 204, 60];
const GREEN = [70, 214, 120];
const RED = [240, 80, 90];
const BLUE = [70, 140, 250];
const PURPLE = [150, 100, 240];
const ORANGE = [255, 146, 50];
const TEAL = [40, 190, 190];
const BROWN = [140, 92, 52];
const SNOW = [240, 248, 255];
const P_GREEN = [[60, 160, 80], [90, 180, 60], [40, 140, 110]];
const P_WARM = [[230, 70, 70], [255, 150, 40], [240, 190, 40], [230, 90, 160]];
const P_COOL = [[60, 130, 230], [140, 90, 220], [30, 180, 190], [90, 190, 90]];
const P_ANY = P_WARM.concat(P_COOL);
const CATEGORIES = [["Jungle Safari", [90, 185, 235],
  [210, 240, 220],
  [110, 170, 70], "hills", "bird butterfly cloud sun balloon", "palm tree giraffe elephant monkey bush", "lion flower mushroom rock bush butterfly"],
  ["Underwater", [30, 140, 200],
  [8, 50, 110],
  [215, 185, 125], "water", "fish jellyfish bubbles fish", "fish seaweed coral jellyfish boat", "crab starfish shell coral seaweed rock"],
  ["Outer Space", [16, 14, 52],
  [60, 36, 110],
  [125, 110, 150], "space", "planet star ufo rocket moon", "rocket robot planet ufo flag", "robot rock flag star gift rocket"],
  ["Sunny Farm", [115, 190, 245],
  [225, 242, 255],
  [140, 190, 70], "hills", "sun cloud bird kite butterfly", "barn tree house fence cow", "cow pig duck apple flower bucket"],
  ["City Street", [140, 185, 240],
  [255, 225, 200],
  [90, 95, 112], "city", "cloud balloon bird sun kite", "house bus tree lamp flag clock", "car bus cat flower gift ball"],
  ["Happy Beach", [80, 180, 245],
  [220, 244, 255],
  [240, 212, 140], "sea", "sun cloud kite bird balloon", "boat palm umbrella flag duck", "crab shell starfish bucket ball icecream"],
  ["Winter Land", [130, 170, 225],
  [232, 240, 255],
  [232, 242, 252], "hills", "cloud star bird moon balloon", "pine snowman house penguin lamp", "penguin gift snowman rock pine cat"],
  ["Magic Kitchen", [255, 228, 190],
  [255, 205, 170],
  [176, 118, 72], "room", "clock cupcake lamp flag clock", "kettle pot mug books apple", "cupcake mug apple icecream pot cat"],
  ["Toy Playroom", [190, 220, 255],
  [232, 214, 250],
  [205, 160, 110], "room", "kite balloon clock star rocket", "teddy robot blocks books gift lamp", "ball blocks car duck teddy cupcake crown"],
  ["Fairytale Castle", [150, 130, 225],
  [255, 205, 220],
  [120, 180, 110], "hills", "cloud star bird balloon moon butterfly", "castle tree flag lamp castle pine", "crown mushroom flower duck bush gift"]];
const SCENE_NAMES = [["Lion's Morning", "Giraffe Valley", "Monkey Canopy", "Elephant Trail", "Sunset Safari"],
  ["Coral Garden", "Jellyfish Lagoon", "Crab Cove", "Deep Blue Reef", "Sunken Voyage"],
  ["Rocket Base", "Robot Moon", "Saucer Visit", "Ringed Worlds", "Star Station"],
  ["Red Barn Day", "Duck Pond Yard", "Harvest Field", "Piglet Paddock", "Kite Meadow"],
  ["Morning Commute", "Balloon Parade", "Market Lane", "Bus Stop Corner", "Evening Town"],
  ["Sandy Shore", "Sailboat Bay", "Ice Cream Coast", "Tide Pool Fun", "Golden Sunset"],
  ["Snowman Village", "Penguin Party", "Pine Forest", "Holiday Gifts", "Frosty Twilight"],
  ["Baker's Counter", "Tea Time", "Breakfast Rush", "Cupcake Shop", "Supper Stove"],
  ["Teddy's Corner", "Block Builders", "Robot Workshop", "Birthday Room", "Reading Nook"],
  ["Royal Gate", "Mushroom Kingdom", "Twin Towers", "Crown Festival", "Moonlit Keep"]];
const TINTS = [[1.0, 1.0, 1.0], [1.05, 0.96, 0.92], [0.88, 0.98, 1.05], [1.0, 0.9, 1.02], [1.08, 0.82, 0.72]];
const ZONES = [[24, 384, 5], [432, 800, 5], [828, 1184, 6]];
const SFX = {
  "hover": [[880], 0.04, "sine", 0.12, false],
  "dwell_tick": [[660], 0.03, "sine", 0.18, false],
  "select": [[523, 784], 0.07, "tri", 0.1, false],
  "back": [[523, 392], 0.07, "tri", 0.1, false],
  "correct": [[659, 784, 1047], 0.09, "bell", 0.15, true],
  "wrong": [[220, 165], 0.13, "soft", 0.4, true],
  "hint": [[988, 1319, 988], 0.09, "bell", 0.5, true],
  "zoom_in": [[440, 554, 659], 0.04, "sine", 0.15, false],
  "zoom_out": [[659, 554, 440], 0.04, "sine", 0.15, false],
  "pan": [[494], 0.06, "tri", 0.1, false],
  "countdown": [[587], 0.14, "bell", 0.3, true],
  "go": [[587, 880, 1175], 0.1, "bell", 0.5, true],
  "pause": [[659, 440], 0.09, "sine", 0.2, false],
  "resume": [[440, 659], 0.09, "sine", 0.2, false],
  "level_win": [[523, 659, 784, 1047, 784, 1047], 0.12, "bell", 1.0, true],
  "level_fail": [[392, 330, 262, 196], 0.18, "soft", 1.0, true],
  "star": [[1047, 1568], 0.09, "bell", 0.2, true],
  "achievement": [[523, 659, 784, 1047, 1319, 1568, 2093], 0.12, "bell", 2.0, true],
  "calibrate": [[784, 1175], 0.09, "tri", 0.3, false],
};
const params = new URLSearchParams(location.search);
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const int = Math.trunc;
const range = n => Array.from({length: n}, (_, i) => i);
const zip = (a, b) => range(Math.min(a.length, b.length)).map(i => [a[i], b[i]]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const css = (c, a = 1) => a === 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const sameColor = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const now = () => performance.now() / 1000;

function shade(c, f) {               // f < 1 darkens, f > 1 blends toward white
  if (f <= 1) return c.map(v => int(clamp(v * f, 0, 255)));
  const t = Math.min(1, f - 1);
  return c.map(v => int(v + (255 - v) * t));
}

function hsvToRgb(h, s, v) {
  if (s === 0) return [v, v, v];
  const i = int(h * 6), f = h * 6 - i;
  const p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f));
  return [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6];
}

function rgbToHsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d === 0) return [0, 0, mx];
  const rc = (mx - r) / d, gc = (mx - g) / d, bc = (mx - b) / d;
  let h = r === mx ? bc - gc : g === mx ? 2 + rc - bc : 4 + gc - rc;
  h = (h / 6) % 1;
  return [h < 0 ? h + 1 : h, d / mx, mx];
}

function hueShift(c, turn) {
  let [h, s, v] = rgbToHsv(c[0] / 255, c[1] / 255, c[2] / 255);
  if (s < 0.3) { s = 0.7; v = Math.max(v, 0.85); }  // near-neutral colours need saturation
  return hsvToRgb((h + turn) % 1, s, v).map(x => int(x * 255));
}

// boxes are [x, y, w, h]
const boxesOverlap = (a, b, m = 0) => !(a[0] + a[2] + m <= b[0] || b[0] + b[2] + m <= a[0]
  || a[1] + a[3] + m <= b[1] || b[1] + b[3] + m <= a[1]);
function unionBox(a, b) {
  const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]);
  return [x0, y0, Math.max(a[0] + a[2], b[0] + b[2]) - x0, Math.max(a[1] + a[3], b[1] + b[3]) - y0];
}

// Same generator as Python's random module, so a seed gives the same result as in the Python version.
class PyRandom {
  constructor(seed) {
    if (seed === undefined) seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const mt = this.mt = new Uint32Array(624), key = [], N = 624;
    for (let s = Math.abs(seed); s > 0; s = Math.floor(s / 2 ** 32)) key.push(s >>> 0);
    if (!key.length) key.push(0);
    mt[0] = 19650218;
    for (let i = 1; i < N; i++) mt[i] = Math.imul(1812433253, mt[i - 1] ^ (mt[i - 1] >>> 30)) + i;
    let i = 1, j = 0;
    const step = () => { if (++i >= N) { mt[0] = mt[N - 1]; i = 1; } };
    for (let k = Math.max(N, key.length); k; k--) {
      mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1664525)) + key[j] + j;
      step(); if (++j >= key.length) j = 0;
    }
    for (let k = N - 1; k; k--) { mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1566083941)) - i; step(); }
    mt[0] = 0x80000000;
    this.i = N;
  }
  u32() {
    const mt = this.mt;
    if (this.i >= 624) {
      for (let k = 0; k < 624; k++) {
        const y = (mt[k] & 0x80000000) | (mt[(k + 1) % 624] & 0x7fffffff);
        mt[k] = mt[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      this.i = 0;
    }
    let y = mt[this.i++];
    y ^= y >>> 11; y ^= (y << 7) & 0x9d2c5680; y ^= (y << 15) & 0xefc60000; y ^= y >>> 18;
    return y >>> 0;
  }
  random() { const a = this.u32() >>> 5, b = this.u32() >>> 6; return (a * 67108864 + b) / 9007199254740992; }
  below(n) {
    const bits = 32 - Math.clz32(n);
    let r;
    do r = this.u32() >>> (32 - bits); while (r >= n);
    return r;
  }
  uniform(a, b) { return a + (b - a) * this.random(); }
  randrange(a, b) { return b === undefined ? this.below(a) : a + this.below(b - a); }
  randint(a, b) { return a + this.below(b - a + 1); }
  choice(seq) { return seq[this.below(seq.length)]; }
  shuffle(x) { for (let i = x.length - 1; i > 0; i--) { const j = this.below(i + 1); [x[i], x[j]] = [x[j], x[i]]; } }
}

// ============================================================================
// 2. SAVE DATA (browser localStorage; damaged data falls back to defaults)
// ============================================================================
class SaveStore {
  constructor() {
    this.settings = {music: 0.5, sfx: 0.8, dwell: 1.0, fullscreen: true};
    this.unlocked = 1; this.best = {}; this.stars = {}; this.seen = []; this.cycles = 0; this.calibration = {};
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY)) || {};
      const num = (v, def) => v !== null && Number.isFinite(Number(v)) ? Number(v) : def;
      const table = t => Object.fromEntries(Object.entries(t || {}).map(([k, v]) => [k, int(num(v, 0))]));
      this.unlocked = clamp(int(num(d.unlocked, 1)), 1, 5);
      this.best = table(d.best); this.stars = table(d.stars);
      this.seen = (Array.isArray(d.seen) ? d.seen : []).filter(i => Number.isInteger(i) && i >= 0 && i < 50);
      this.cycles = int(num(d.cycles, 0));
      this.calibration = d.calibration || {};
    } catch (e) { /* defaults */ }
  }
  save() {
    try {
      const {unlocked, best, stars, seen, cycles, calibration} = this;
      localStorage.setItem(SAVE_KEY, JSON.stringify({unlocked, best, stars, seen, cycles, calibration}));
    } catch (e) { console.warn("[save] could not write", e); }
  }
  // Five unique scene ids, unseen first, preferring distinct categories.
  newSession(rng) {
    const unseen = range(50).filter(i => !this.seen.includes(i));
    rng.shuffle(unseen);
    if (unseen.length < 5) {         // finish the old cycle, then start a new one
      const rest = range(50).filter(i => !unseen.includes(i));
      rng.shuffle(rest);
      this.seen = []; this.cycles++;
      return unseen.concat(rest.slice(0, 5 - unseen.length));
    }
    const picks = [], cats = new Set();
    for (const i of unseen) {
      if (!cats.has(int(i / 5)) && picks.length < 5) { picks.push(i); cats.add(int(i / 5)); }
    }
    return picks.concat(unseen.filter(i => !picks.includes(i)).slice(0, 5 - picks.length));
  }
  markSeen(id) { if (!this.seen.includes(id)) this.seen.push(id); }
}

// ============================================================================
// 3. RENDERER: SCULPTED OBJECTS
//    Every prop is a list of simple shapes. Each shape is turned into a real surface
//    (height, normal, material), then lit per pixel: sun, sky light, reflections,
//    rim light, contact shadows and texture. The result is cached, so it costs
//    nothing while playing.
// ============================================================================
function makeCanvas(w, h, readable = false) {
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const g = cv.getContext("2d", readable ? {willReadFrequently: true} : undefined);
  g.imageSmoothingQuality = "high";
  return [cv, g];
}
function fillRound(g, x, y, w, h, r, color) {
  if (w <= 0 || h <= 0) return;
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  g.fill();
}
function strokeRound(g, x, y, w, h, r, width, color) {   // border lies inside the rectangle
  g.strokeStyle = color; g.lineWidth = width; g.lineJoin = "miter";
  g.beginPath();
  g.roundRect(x + width / 2, y + width / 2, w - width, h - width, Math.max(0, Math.min(r, w / 2, h / 2) - width / 2));
  g.stroke();
}
function circle(g, x, y, r, color, width = 0) {
  g.beginPath();
  g.arc(x, y, Math.max(0, width ? r - width / 2 : r), 0, TAU);
  if (width) { g.lineWidth = width; g.strokeStyle = color; g.stroke(); } else { g.fillStyle = color; g.fill(); }
}
function polygon(g, pts, color, width = 0) {
  g.beginPath();
  pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
  g.closePath();
  if (width) { g.lineWidth = width; g.lineJoin = "round"; g.strokeStyle = color; g.stroke(); }
  else { g.fillStyle = color; g.fill(); }
}
function ellipse(g, x, y, w, h, color) {
  g.fillStyle = color; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, TAU); g.fill();
}
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const LIN = new Float32Array(256).map((_, i) => (i / 255) ** 2.2);
const lin = c => [LIN[clamp(c[0] | 0, 0, 255)], LIN[clamp(c[1] | 0, 0, 255)], LIN[clamp(c[2] | 0, 0, 255)]];
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const TO8 = new Uint8ClampedArray(4097).map((_, i) => {          // filmic tone curve + gamma, as a table
  const x = i / 4096 * 4, y = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14); return Math.round(255 * Math.min(1, y) ** (1 / 2.2));
});
const tone = v => TO8[v <= 0 ? 0 : v >= 4 ? 4096 : v * 1024 | 0];

// Tileable noise textures; looking them up is far faster than computing noise per pixel.
const NS = 512, NM = NS - 1;
function noiseTile(seed, base, octaves, gain = 0.5) {
  const out = new Float32Array(NS * NS), r = new PyRandom(seed);
  let amp = 1, sum = 0;
  for (let o = 0, n = base; o < octaves; o++, n *= 2, amp *= gain) {
    const lat = new Float32Array(n * n).map(() => r.random()), step = n / NS; sum += amp;
    for (let y = 0, i = 0; y < NS; y++) {
      const fy = y * step, y0 = fy | 0, y1 = (y0 + 1) % n, ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < NS; x++, i++) {
        const fx = x * step, x0 = fx | 0, x1 = (x0 + 1) % n, tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
        const a = lat[y0 * n + x0], b = lat[y0 * n + x1], c = lat[y1 * n + x0], d = lat[y1 * n + x1];
        out[i] += amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
      }
    }
  }
  return out.map(v => clamp((v / sum - 0.5) * 1.5 + 0.5, 0, 1));
}
const SOFT = noiseTile(5, 4, 7), FINE = noiseTile(9, 64, 3, 0.6), CELL = noiseTile(12, 16, 3);
function tex(t, x, y) {              // bilinear, repeating
  const fx = Math.floor(x), fy = Math.floor(y), u = x - fx, v = y - fy, x0 = fx & NM, x1 = (fx + 1) & NM, y0 = (fy & NM) * NS, y1 = ((fy + 1) & NM) * NS;
  const a = t[y0 + x0], b = t[y0 + x1], c = t[y1 + x0], d = t[y1 + x1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

//                 gloss 0..1, reflection, texture bump, colour variation, rim light
const MATERIALS = {
  plastic: [0.85, 0.20, 0.00, 0.02, 0.20], paint: [0.75, 0.24, 0.02, 0.03, 0.18], rubber: [0.35, 0.05, 0.06, 0.05, 0.15],
  fur: [0.08, 0.00, 0.34, 0.34, 0.55], feather: [0.15, 0.02, 0.22, 0.24, 0.45], skin: [0.45, 0.06, 0.10, 0.09, 0.35],
  leaf: [0.35, 0.04, 0.10, 0.16, 0.30], petal: [0.25, 0.02, 0.10, 0.12, 0.45], wood: [0.30, 0.04, 0.18, 0.42, 0.10],
  stone: [0.12, 0.01, 0.50, 0.40, 0.10], metal: [0.95, 0.62, 0.02, 0.04, 0.20], glass: [1.00, 0.70, 0.00, 0.00, 0.30],
  cloth: [0.08, 0.00, 0.14, 0.12, 0.35], cloud: [0.00, 0.00, 0.10, 0.03, 0.10], glow: [0.20, 0.00, 0.02, 0.04, 0.00],
  sweet: [0.55, 0.08, 0.10, 0.10, 0.35], wall: [0.10, 0.01, 0.24, 0.18, 0.08], snow: [0.35, 0.02, 0.16, 0.04, 0.40],
};
const LIGHT = [-0.46, -0.62, 0.635], HALF = (() => { const l = Math.hypot(LIGHT[0], LIGHT[1], LIGHT[2] + 1); return [LIGHT[0] / l, LIGHT[1] / l, (LIGHT[2] + 1) / l]; })();
const D = {sd: 0, x: 0, y: 0, z: 1};     // result of the last surface function: distance to the edge (inside < 0), normal

class Pen {                          // unit-coordinate sculptor (0..1 inside the prop's rectangle)
  constructor(w, h, rect, flip, material) {
    Object.assign(this, {W: w, H: h, ox: rect[0], oy: rect[1], w: rect[2], h: rect[3], flip, base: material, over: null, halos: [], u: Math.min(rect[2], rect[3]), seed: 0});
    const n = w * h, f = () => new Float32Array(n);
    Object.assign(this, {R: f(), G: f(), B: f(), NX: f(), NY: f(), NZ: f().fill(1), A: f(), OC: f().fill(1), M: new Uint8Array(n), EM: f()});
  }
  X(x) { return this.ox + (this.flip ? 1 - x : x) * this.w; }
  Y(y) { return this.oy + y * this.h; }
  sub(x, y, w, h) { this.ox += x * this.w; this.oy += y * this.h; this.w *= w; this.h *= h; this.u = Math.min(this.w, this.h); }   // continue in a smaller rectangle
  mat(m) { this.over = m; return this; }     // material for the following shapes; mat(null) = automatic
  pick(c) {
    if (this.over) return this.over;
    if (sameColor(c, BROWN)) return "wood";
    if (sameColor(c, GOLD)) return "metal";
    if (c[2] > 225 && c[0] < 181 && c[1] > 200) return "glass";
    if (sameColor(c, INK)) return "plastic";
    return this.base;
  }
  // Rasterise one surface. f(px, py) fills D. The shape first drops a soft shadow on what is already there.
  stamp(x0, y0, x1, y1, f, c, o = {}) {
    if (o.soft > 1) { const e = o.soft / 2; x0 -= e; y0 -= e; x1 += e; y1 += e; }
    const {W, H, R, G, B, NX, NY, NZ, A, OC, M, EM} = this, name = o.mat || this.pick(c), id = MAT_ID[name], [, , bump, vary] = MATERIALS[name];
    const [r, g, b] = lin(c), k = o.shadow === 0 ? 0 : (o.shadow || 0.06) * this.u + 2, soft = o.soft || 1, decal = o.decal, dark = o.dark ?? 0.62, q = 170 / this.u, em = o.glow || (name === "glow" ? 0.55 : 0);
    const X0 = Math.max(0, Math.floor(x0 - k)), Y0 = Math.max(0, Math.floor(y0 - k)), X1 = Math.min(W - 1, Math.ceil(x1 + 2 * k)), Y1 = Math.min(H - 1, Math.ceil(y1 + 2 * k)), ox = this.ox, oy = this.oy;
    if (k) for (let y = Y0; y <= Y1; y++) for (let x = X0, i = y * W + X0; x <= X1; x++, i++) {
      if (A[i] < 0.02) continue;
      f(x + 0.5 - k * 0.45, y + 0.5 - k * 0.6);
      if (D.sd < k) { const t = 1 - Math.max(0, D.sd) / k; OC[i] *= 1 - dark * t * t; }
    }
    for (let y = Math.max(Y0, Math.floor(y0 - 2)); y <= Math.min(Y1, y1 + 2); y++) for (let x = Math.max(X0, Math.floor(x0 - 2)), i = y * W + x; x <= Math.min(X1, x1 + 2); x++, i++) {
      f(x + 0.5, y + 0.5);
      let a = clamp(0.5 - D.sd / soft, 0, 1);
      if (a <= 0) continue;
      if (soft > 1) a = a * a * (3 - 2 * a);
      let nx = D.x, ny = D.y, nz = D.z, v = 1;
      if (bump || vary) {
        const tx = (x - ox) * q, ty = (y - oy) * q;
        let n, m;
        if (name === "fur" || name === "feather") { const ang = nx * 60; n = tex(FINE, tx * 3 + ty * nx * 0.9, ty * 0.55 + ang * 0.1); m = tex(FINE, tx * 3 + 91 + ty * nx * 0.9, ty * 0.55); }
        else if (name === "wood") { const w = tex(SOFT, tx * 0.6, ty * 0.6) * 26; n = tex(FINE, tx * 1.9 + w, ty * 0.09); m = tex(FINE, tx * 0.7, ty * 0.06 + 40); }
        else if (name === "stone" || name === "wall") { n = tex(SOFT, tx * 2.1, ty * 2.1); m = tex(CELL, tx * 1.6 + 70, ty * 1.6); }
        else if (name === "cloth") { n = tex(FINE, tx * 3.4, ty * 3.4); m = 0.5 + 0.5 * Math.sin(tx * 2.4) * Math.sin(ty * 2.4); }
        else { n = tex(FINE, tx * 1.3, ty * 1.3); m = tex(SOFT, tx * 1.5, ty * 1.5 + 60); }
        nx += (n - 0.5) * bump * 1.7; ny += (m - 0.5) * bump * 1.7; v = 1 + ((n + m) - 1) * vary * 1.4;
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      }
      if (o.tone) v *= o.tone;
      if (decal && A[i] > 0.5) { nx = NX[i]; ny = NY[i]; nz = NZ[i]; }
      const j = 1 - a, e = o.fade ? 1 : 0;
      if (A[i] < 0.02) { R[i] = r * v; G[i] = g * v; B[i] = b * v; NX[i] = nx; NY[i] = ny; NZ[i] = nz; OC[i] = 1; M[i] = id; EM[i] = em; }
      else {
        R[i] = R[i] * j + r * v * a; G[i] = G[i] * j + g * v * a; B[i] = B[i] * j + b * v * a; EM[i] = EM[i] * j + em * a;
        NX[i] = NX[i] * j + nx * a; NY[i] = NY[i] * j + ny * a; NZ[i] = NZ[i] * j + nz * a; if (!decal && !e) OC[i] = OC[i] * j + a; if (a > 0.5) M[i] = id;
      }
      A[i] += (1 - A[i]) * a;
    }
  }
  oval(cx, cy, rx, ry, c, gloss = true, o = {}) {
    const x = this.X(cx), y = this.Y(cy), a = Math.max(1.5, rx * this.w), b = Math.max(1.5, ry * this.h), m = o.mat || this.pick(c), k = Math.min(a, b);
    if (m === "leaf" && k > 13 && gloss) return this.leaves(x, y, a, b, c);
    if (m === "cloud") o = {soft: k * 0.55, shadow: 0.10, dark: 0.16, ...o};
    const hair = m === "fur" && k > 9 && gloss ? 0.075 : 0, puff = m === "cloud" ? 0.36 : m === "snow" ? 0.03 : 0, q = 170 / this.u;
    if (!gloss) o = {decal: true, shadow: 0, ...o};
    this.stamp(x - a * 1.1, y - b * 1.1, x + a * 1.1, y + b * 1.1, (px, py) => {
      const dx = (px - x) / a, dy = (py - y) / b, r = Math.sqrt(dx * dx + dy * dy); let e = 0;
      if (r > 0.55 && hair) { const an = Math.atan2(dy, dx); e = hair * (tex(FINE, an * 95 + r * 3, r * 9 + x) - 0.35); }
      else if (puff) e = puff * (tex(SOFT, (px + x) * q * 1.5, (py + y) * q * 1.5) - 0.62);
      D.sd = (r - 1 - e) * k; const s = r > 0.985 ? 0.985 / r : 1; D.x = dx * s; D.y = dy * s; D.z = Math.sqrt(Math.max(0.03, 1 - (dx * dx + dy * dy) * s * s));
    }, c, o);
  }
  ball(cx, cy, r, c, gloss = true, o) { this.oval(cx, cy, r * this.u / this.w, r * this.u / this.h, c, gloss, o); }
  // Foliage: a dark core covered with many small leaves that follow the round shape.
  leaves(x, y, a, b, c, inside = null, count = 0) {
    const rng = new PyRandom((x * 7 + y * 13 | 0) + 77), k = Math.min(a, b);
    if (!inside) this.stamp(x - a, y - b, x + a, y + b, (px, py) => { const dx = (px - x) / a, dy = (py - y) / b, r = Math.hypot(dx, dy); D.sd = (r - 0.86 - 0.1 * tex(FINE, px * 1.7, py * 1.7)) * k; D.x = dx * 0.8; D.y = dy * 0.8; D.z = 0.7; }, shade(c, 0.5), {mat: "petal"});
    const n = count || int(46 + 60 * clamp(k / 60, 0, 1)), L = Math.max(4.5, this.u * 0.062);
    for (let i = 0; i < n; i++) {
      const an = rng.uniform(0, TAU), rr = Math.sqrt(1 - i / n * 0.96) * 0.96, dx = Math.cos(an) * rr, dy = Math.sin(an) * rr, lx = x + dx * a, ly = y + dy * b;
      if (inside && !inside(lx, ly)) continue;
      const dir = Math.atan2(dy + 0.35, dx) + rng.uniform(-0.8, 0.8), up = 0.9 - 0.32 * dy + rng.uniform(-0.16, 0.2), warm = rng.uniform(-10, 22);
      this.leaf(lx, ly, L * rng.uniform(0.8, 1.35), dir, shade([c[0] + warm, c[1] + warm * 0.7, c[2]].map(v => clamp(v, 0, 255)), clamp(up, 0.45, 1.25)), dx * 0.75, dy * 0.75);
    }
  }
  leaf(x, y, len, dir, c, nx = 0, ny = 0, fat = 0.46) {
    const co = Math.cos(dir), si = Math.sin(dir);
    this.stamp(x - len, y - len, x + len, y + len, (px, py) => {
      const dx = px - x, dy = py - y, u = (dx * co + dy * si) / len, v = (dy * co - dx * si) / len, half = fat * (1 - u * u) * (1 - 0.35 * u);
      D.sd = Math.max(Math.abs(v) - half, Math.abs(u) - 1) * len; const s = v > 0 ? 0.42 : -0.42; D.x = nx - si * s; D.y = ny + co * s; const l = Math.hypot(D.x, D.y, 0.75); D.x /= l; D.y /= l; D.z = 0.75 / l;
    }, c, {mat: "leaf", shadow: 0.018, dark: 0.42});
  }
  petal(x, y, len, dir, c, nx, ny) {
    const co = Math.cos(dir), si = Math.sin(dir), hl = len * 0.5;
    this.stamp(x - len, y - len, x + len, y + len, (px, py) => {
      const dx = px - x, dy = py - y, u = (dx * co + dy * si) / hl, v = (dy * co - dx * si) / hl, half = 0.62 * Math.sqrt(Math.max(0, 1 - u * u)) * (1 + 0.35 * u);
      D.sd = Math.max(Math.abs(v) - half, Math.abs(u) - 1) * hl; const s = clamp(v / 0.62, -1, 1) * 0.55; D.x = nx * (0.1 + 0.4 * u) - si * s; D.y = ny * (0.1 + 0.4 * u) + co * s; const l = Math.hypot(D.x, D.y, 0.8); D.x /= l; D.y /= l; D.z = 0.8 / l;
    }, c, {mat: "petal", shadow: 0.03, dark: 0.45});
  }
  rect(x, y, w, h, c, r = 0, edge = true, o = {}) {
    const W = Math.max(2, w * this.w), H = Math.max(2, h * this.h), X = this.X(this.flip ? x + w : x), Y = this.Y(y), cx = X + W / 2, cy = Y + H / 2, m = Math.min(W, H);
    const rad = Math.min(m / 2, Math.max(r * this.u, m * 0.1)), bev = Math.max(2, Math.min(m * 0.5, Math.max(rad, m * 0.16)));
    if (!edge) o = {shadow: 0.025, ...o};
    this.stamp(X, Y, X + W, Y + H, (px, py) => {
      const dx = px - cx, dy = py - cy, qx = Math.abs(dx) - W / 2 + rad, qy = Math.abs(dy) - H / 2 + rad, ax = Math.max(qx, 0), ay = Math.max(qy, 0), l = Math.hypot(ax, ay);
      D.sd = l + Math.min(Math.max(qx, qy), 0) - rad; let gx, gy; if (l > 0) { gx = ax / l * Math.sign(dx); gy = ay / l * Math.sign(dy); } else if (qx > qy) { gx = Math.sign(dx); gy = 0; } else { gx = 0; gy = Math.sign(dy); }
      const t = clamp(1 + D.sd / bev, 0, 1), s = t * t * 0.92; D.x = gx * s + dx / W * 0.5; D.y = gy * s + dy / H * 0.34; const z = Math.sqrt(Math.max(0.12, 1 - s * s)), n = Math.hypot(D.x, D.y, z); D.x /= n; D.y /= n; D.z = z / n;
    }, c, o);
  }
  poly(pts, c, edge = true, o = {}) {
    let p = pts.map(([x, y]) => [this.X(x), this.Y(y)]);
    if ((pts.length >= 8 || o.round) && edge && !o.sharp) {            // smooth outline through the points
      const at = i => p[(i + p.length) % p.length], q = [];
      p.forEach((b, i) => { const a = at(i - 1), d = at(i + 1), e = at(i + 2); for (let s = 0; s < 4; s++) { const t = s / 4; q.push([0, 1].map(k => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t))); } });
      p = q;
    }
    const n = p.length, xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), m = Math.min(x1 - x0, y1 - y0), bev = Math.max(2.5, m * (o.bevel || 0.17)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rad = Math.min(3, m * 0.05);
    const name = o.mat || this.pick(c); if (!edge) o = {shadow: 0.02, ...o};
    const sdf = (px, py) => {
      let best = 1e18, gx = 0, gy = 0, ins = false;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const ax = p[j][0], ay = p[j][1], ex = p[i][0] - ax, ey = p[i][1] - ay, wx = px - ax, wy = py - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1), qx = wx - ex * t, qy = wy - ey * t, d = qx * qx + qy * qy;
        if (d < best) { best = d; gx = qx; gy = qy; }
        if ((p[i][1] > py) !== (p[j][1] > py) && px < (p[j][0] - p[i][0]) * (py - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) ins = !ins;
      }
      const l = Math.sqrt(best); D.sd = (ins ? -l : l) - rad; const q = ins ? -1 : 1; if (l > 0) { gx = gx / l * q; gy = gy / l * q; }
      const t = clamp(1 + D.sd / bev, 0, 1), s = t * t * 0.86; D.x = gx * s + (px - cx) / (x1 - x0) * 0.6; D.y = gy * s + (py - cy) / (y1 - y0) * 0.4; const z = Math.sqrt(Math.max(0.14, 1 - s * s)), k = Math.hypot(D.x, D.y, z); D.x /= k; D.y /= k; D.z = z / k;
    };
    this.stamp(x0 - rad, y0 - rad, x1 + rad, y1 + rad, sdf, name === "leaf" && m > 26 && !o.plain ? shade(c, 0.55) : c, o);
    if (name === "leaf" && m > 26 && !o.plain) this.leaves(cx, cy, (x1 - x0) / 2, (y1 - y0) / 2, c, (px, py) => { sdf(px, py); return D.sd < 3; }, 150);
  }
  line(x1, y1, x2, y2, c, width = 0.02, o = {}) {
    const ax = this.X(x1), ay = this.Y(y1), bx = this.X(x2), by = this.Y(y2), r = Math.max(1.3, width * this.u / 2), ex = bx - ax, ey = by - ay, L = ex * ex + ey * ey || 1;
    this.stamp(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r, (px, py) => {
      const t = clamp(((px - ax) * ex + (py - ay) * ey) / L, 0, 1), dx = px - ax - ex * t, dy = py - ay - ey * t, d = Math.hypot(dx, dy); D.sd = d - r; const s = Math.min(0.97, d / r) / (d || 1); D.x = dx * s; D.y = dy * s; D.z = Math.sqrt(Math.max(0.05, 1 - D.x * D.x - D.y * D.y));
    }, c, {shadow: Math.min(0.05, width * 0.6), ...o});
  }
  // Smooth tube through the given points; w0 and w1 are the widths at both ends.
  curve(pts, c, w0, w1 = w0, o = {}) {
    const P = pts.map(([x, y]) => [this.X(x), this.Y(y)]), q = [], at = i => P[clamp(i, 0, P.length - 1)];
    for (let i = 0; i < P.length - 1; i++) for (let s = 0; s < 6; s++) {
      const t = s / 6, a = at(i - 1), b = at(i), d = at(i + 1), e = at(i + 2);
      q.push([0, 1].map(k => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t)));
    }
    q.push(P[P.length - 1]);
    const n = q.length - 1, r0 = Math.max(1, w0 * this.u / 2), r1 = Math.max(0.7, w1 * this.u / 2), m = Math.max(r0, r1), xs = q.map(p => p[0]), ys = q.map(p => p[1]), flat = o.flat || 0;
    this.stamp(Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m, (px, py) => {
      let best = 1e9, bx = 0, by = 0, br = 1;
      for (let i = 0; i < n; i++) {
        const ex = q[i + 1][0] - q[i][0], ey = q[i + 1][1] - q[i][1], t = clamp(((px - q[i][0]) * ex + (py - q[i][1]) * ey) / (ex * ex + ey * ey || 1), 0, 1), dx = px - q[i][0] - ex * t, dy = py - q[i][1] - ey * t, r = r0 + (r1 - r0) * (i + t) / n, d = Math.hypot(dx, dy) - r;
        if (d < best) { best = d; bx = dx; by = dy; br = r; }
      }
      const l = Math.hypot(bx, by), k = Math.min(0.96, l / br) / (l || 1) * (1 - flat); D.sd = best; D.x = bx * k; D.y = by * k; D.z = Math.sqrt(Math.max(0.08, 1 - D.x * D.x - D.y * D.y));
    }, c, {shadow: Math.min(0.05, w0 * 0.5), ...o});
  }
  eyes(x1, x2, y, r = 0.045) {
    r *= 1.12;
    for (const x of [x1, x2]) {
      this.ball(x, y, r * 1.12, [70, 48, 44], true, {mat: "skin", shadow: 0.02});
      this.ball(x, y, r, [250, 250, 252], true, {mat: "glass", shadow: 0, glow: 0.12});
      this.ball(x + 0.006, y + 0.006, r * 0.68, [92, 54, 28], false, {mat: "glass"});
      this.ball(x + 0.006, y + 0.006 + r * 0.14, r * 0.46, [190, 118, 52], false, {mat: "glass", soft: 4});
      this.ball(x + 0.006, y + 0.006, r * 0.4, [6, 6, 10], false, {mat: "glass"});
      this.ball(x - r * 0.24, y - r * 0.3, r * 0.24, WHITE, false, {mat: "glow", glow: 1.6});
      this.ball(x + r * 0.3, y + r * 0.34, r * 0.1, WHITE, false, {mat: "glow", glow: 0.8});
    }
  }
  smile(cx, cy, w, c = INK) {
    const dark = c === INK ? [64, 22, 26] : c;
    this.curve([[cx - w, cy], [cx - w * 0.5, cy + 0.036], [cx, cy + 0.047], [cx + w * 0.5, cy + 0.036], [cx + w, cy]], dark, 0.024, 0.024, {decal: true, shadow: 0, mat: "rubber"});
  }
  star(cx, cy, r, c, points = 5, o) {
    this.poly(range(points * 2).map(i => {
      const a = -Math.PI / 2 + i * Math.PI / points, rr = i % 2 === 0 ? r : r * 0.5;
      return [cx + Math.cos(a) * rr * this.u / this.w, cy + Math.sin(a) * rr * this.u / this.h];
    }), c, true, {bevel: 0.42, sharp: true, ...o});
  }
  halo(cx, cy, r, c, a = 0.8) { this.halos.push([this.X(cx), this.Y(cy), r * this.u, c, a]); }   // soft light around the prop
  // Light everything and return the finished picture.
  finish(env) {
    const {W, H, R, G, B, NX, NY, NZ, A, OC, M, EM} = this, img = new ImageData(W, H), px = img.data, [sr, sg, sb] = env.sky, [gr, gg, gb] = env.ground, [lr, lg, lb] = env.light, fog = env.fog || 0;
    for (let i = 0, p = 0; i < W * H; i++, p += 4) {
      const a = A[i]; if (a < 0.004) continue;
      const [gloss, refl, , , rim] = MAT_LIST[M[i]]; let nx = NX[i], ny = NY[i], nz = NZ[i]; const l = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
      const oc = OC[i], nl = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2], wrap = rim * 0.45, dif = Math.max(0, (nl + wrap) / (1 + wrap)) * (0.32 + 0.68 * oc), up = 0.5 - 0.5 * ny, ao = (0.35 + 0.65 * oc) * (0.62 + 0.38 * nz);
      const fr = (1 - Math.max(0, nz)) ** 3, ar = (gr + (sr - gr) * up) * ao, ag = (gg + (sg - gg) * up) * ao, ab = (gb + (sb - gb) * up) * ao;
      let r = R[i] * (lr * dif + ar), g = G[i] * (lg * dif + ag), b = B[i] * (lb * dif + ab);
      if (gloss) {
        const nh = Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]), s = gloss * gloss * (nh ** (12 + 150 * gloss * gloss)) * 1.5 * oc; r += lr * s; g += lg * s; b += lb * s;
        if (refl) {                                          // mirror of a simple studio: bright sky, horizon, window light, dark floor
          const rx = 2 * nz * nx, ry = 2 * nz * ny, h = smooth(0.28, -0.12, ry), win = smooth(0.12, 0.2, -ry) * smooth(0.86, 0.74, -ry) * smooth(-0.78, -0.68, rx) * smooth(-0.1, -0.2, rx) * 1.5, k = refl * (0.35 + 1.4 * fr) * (0.4 + 0.6 * oc), met = M[i] === MAT_ID.metal;
          const er = (gr * 0.5 + (sr * 1.5 - gr * 0.5) * h + win) * k, eg = (gg * 0.5 + (sg * 1.5 - gg * 0.5) * h + win) * k, eb = (gb * 0.5 + (sb * 1.5 - gb * 0.5) * h + win) * k;
          if (met) { r = r * 0.75 + er * R[i] * 3; g = g * 0.75 + eg * G[i] * 3; b = b * 0.75 + eb * B[i] * 3; } else { r += er; g += eg; b += eb; }
        }
      }
      const rm = rim * fr * (0.3 + 0.7 * up) * oc; r += sr * rm * (0.3 + R[i]); g += sg * rm * (0.3 + G[i]); b += sb * rm * (0.3 + B[i]);
      const e = EM[i]; if (e) { r += R[i] * e; g += G[i] * e; b += B[i] * e; }
      const lum = r * 0.3 + g * 0.55 + b * 0.15, sat = 1.02; r = Math.max(0, lum + (r - lum) * sat); g = Math.max(0, lum + (g - lum) * sat); b = Math.max(0, lum + (b - lum) * sat);
      if (fog) { r += (env.haze[0] - r) * fog; g += (env.haze[1] - g) * fog; b += (env.haze[2] - b) * fog; }
      const ex = 0.74; px[p] = tone(r * ex); px[p + 1] = tone(g * ex); px[p + 2] = tone(b * ex); px[p + 3] = a * 255;
    }
    const [cv, c] = makeCanvas(W, H, true); c.putImageData(img, 0, 0);
    c.globalCompositeOperation = "destination-over";
    for (const [x, y, r0, col, a] of this.halos) {
      const r = Math.min(r0, Math.max(x, W - x)), gr = c.createRadialGradient(x, y, 0, x, y, r); for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, css(col, a * (1 - i / 6) ** 2));
      c.save(); c.beginPath(); c.rect(1, 1, W - 2, H - 2); c.clip(); c.fillStyle = gr; c.fillRect(0, 0, W, H); c.restore();
    }
    return cv;
  }
}
const MAT_LIST = Object.values(MATERIALS), MAT_ID = Object.fromEntries(Object.keys(MATERIALS).map((k, i) => [k, i]));

// ============================================================================
// 4. PROP LIBRARY: prop(name, width/height, colours, [flippable], draw(pen, c, d))
//    c is the main (re-colourable) colour, d the accent
// ============================================================================
const PROPS = {};
function prop(name, aspect, palette, ...rest) {
  const draw = rest.pop();
  PROPS[name] = {draw, aspect, palette, flip: rest[0] === true};
}

function roof(p, x0, x1, xm0, xm1, y0, y1, c, rows = 7) {      // overlapping tiles
  p.poly([[x0, y1], [xm0, y0], [xm1, y0], [x1, y1]], shade(c, 0.6), true, {bevel: 0.05});
  for (let r = rows - 1; r >= 0; r--) { const t0 = r / rows, l = mix(xm0, x0, t0 + 1 / rows), q = mix(xm1, x1, t0 + 1 / rows), y = mix(y0, y1, t0), n = Math.max(2, Math.round((q - l) / 0.085)), w = (q - l) / n; for (let i = 0; i < n; i++) p.rect(l + i * w, y - 0.005, w * 0.97, (y1 - y0) / rows + 0.03, shade(c, 0.86 + 0.22 * (((i * 7 + r * 5) % 5) / 4)), 0.03, true, {shadow: 0.014, mat: "paint"}); }
}

function windowPane(p, x, y, w, h, frame = WHITE) {
  p.rect(x - 0.02, y - 0.02, w + 0.04, h + 0.04, frame, 0.02, true, {mat: "paint"}); p.rect(x, y, w, h, [96, 158, 205], 0.01, true, {mat: "glass", shadow: 0, glow: 0.15}); p.line(x + w / 2, y, x + w / 2, y + h, frame, 0.018, {shadow: 0.01}); p.line(x, y + h / 2, x + w, y + h / 2, frame, 0.018, {shadow: 0.01});
}

prop("tree", 0.9, P_GREEN, (p, c, d) => {
  p.curve([[0.5, 0.98], [0.49, 0.8], [0.51, 0.62], [0.5, 0.42]], BROWN, 0.17, 0.09);
  p.curve([[0.49, 0.72], [0.36, 0.6], [0.3, 0.46]], BROWN, 0.07, 0.03);
  p.curve([[0.51, 0.7], [0.62, 0.58], [0.7, 0.44]], BROWN, 0.07, 0.03);
  p.curve([[0.45, 0.94], [0.36, 0.985]], BROWN, 0.07, 0.02); p.curve([[0.55, 0.94], [0.65, 0.985]], BROWN, 0.07, 0.02);
  for (const [x, y, r] of [[0.25, 0.46, 0.24], [0.75, 0.46, 0.24], [0.5, 0.5, 0.24], [0.36, 0.26, 0.24], [0.66, 0.27, 0.24], [0.5, 0.16, 0.18]]) p.ball(x, y, r, c);
  p.mat("sweet");
  for (const [x, y] of [[0.28, 0.42], [0.62, 0.2], [0.72, 0.5], [0.44, 0.54], [0.4, 0.22], [0.82, 0.38]]) p.ball(x, y, 0.042, d);
});

prop("pine", 0.72, P_GREEN, (p, c, d) => {
  p.rect(0.43, 0.8, 0.14, 0.19, BROWN);
  const rng = new PyRandom(4);
  for (let row = 0; row < 15; row++) {                 // hanging needle branches, bottom to top
    const t = row / 14, y = 0.88 - 0.76 * t, half = 0.47 * (1 - t) ** 0.85 + 0.03, n = 9 + int(16 * (1 - t));
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1) * 2 - 1, x = 0.5 + s * half * rng.uniform(0.9, 1.05);
      p.leaf(p.X(x), p.Y(y + 0.035 * s * s + rng.uniform(-0.012, 0.012)), p.u * rng.uniform(0.09, 0.12), Math.PI / 2 - (p.flip ? -1 : 1) * s * 0.95 + rng.uniform(-0.15, 0.15), shade(c, rng.uniform(0.52, 0.86) + 0.25 * t), s * 0.75, 0, 0.3);
    }
  }
  p.mat("plastic");
  for (const [x, y] of [[0.36, 0.42], [0.62, 0.5], [0.3, 0.68], [0.52, 0.66], [0.74, 0.76], [0.5, 0.3], [0.44, 0.84]]) p.ball(x, y, 0.045, d);
  p.star(0.5, 0.1, 0.12, GOLD, 5, {glow: 0.3});
});

prop("palm", 0.95, P_GREEN, true, (p, c, d) => {
  p.sub(0.03, 0.13, 0.94, 0.87);
  for (const i of range(15)) { const t = i / 14; p.oval(0.42 + 0.14 * t * t, 0.96 - 0.64 * t, 0.075 - 0.025 * t, 0.03, shade(BROWN, 1.12), true, {mat: "wood"}); }
  const rng = new PyRandom(8);
  for (const [ex, ey, up] of [[0.05, 0.5, 0.16], [0.98, 0.52, 0.16], [0.03, 0.24, 0.1], [0.99, 0.26, 0.1], [0.22, 0.06, 0.06], [0.82, 0.05, 0.06], [0.5, 0.0, 0.02]]) {
    const mx = (0.56 + ex) / 2, my = Math.min(0.3, ey) - up;
    const at = t => [(1 - t) ** 2 * 0.56 + 2 * t * (1 - t) * mx + t * t * ex, (1 - t) ** 2 * 0.3 + 2 * t * (1 - t) * my + t * t * ey];
    for (let i = 0; i < 26; i++) for (const side of [-1, 1]) {
      const t = 0.08 + i / 26 * 0.92, [x, y] = at(t), [x2, y2] = at(Math.min(1, t + 0.04)), a = Math.atan2(p.Y(y2) - p.Y(y), p.X(x2) - p.X(x)), l = p.u * 0.105 * Math.sin(Math.PI * (0.16 + 0.78 * t));
      const dir = a + side * 0.95; p.leaf(p.X(x) + Math.cos(dir) * l * 0.8, p.Y(y) + Math.sin(dir) * l * 0.8 + l * 0.2, l, dir, shade(c, rng.uniform(0.62, 0.98) + (side < 0 ? 0.12 : 0)), 0, -0.2, 0.22);
    }
    p.curve([at(0), at(0.35), at(0.7), at(1)], shade(c, 1.25), 0.022, 0.006, {mat: "leaf", shadow: 0});
  }
  p.mat("wood"); p.ball(0.5, 0.35, 0.065, [120, 74, 44]); p.ball(0.63, 0.36, 0.065, [104, 62, 36]);
  p.mat("sweet"); p.ball(0.565, 0.4, 0.06, d);
});

prop("bush", 1.4, P_GREEN, (p, c, d) => {
  for (const [x, y, r] of [[0.22, 0.68, 0.29], [0.78, 0.68, 0.29], [0.38, 0.42, 0.3], [0.62, 0.42, 0.3], [0.5, 0.68, 0.32]]) p.ball(x, y, r, c);
  for (const [x, y] of [[0.24, 0.6], [0.44, 0.3], [0.68, 0.4], [0.5, 0.68], [0.8, 0.7]]) {
    p.mat("petal"); for (const i of range(5)) p.ball(x + 0.036 * Math.cos(i * TAU / 5), y + 0.05 * Math.sin(i * TAU / 5), 0.048, d, true, {shadow: 0.02}); p.ball(x, y, 0.03, GOLD, true, {mat: "sweet", shadow: 0.02});
  }
});

prop("flower", 0.7, P_ANY, (p, c, d) => {
  p.curve([[0.5, 0.36], [0.53, 0.6], [0.48, 0.8], [0.5, 0.98]], [70, 150, 60], 0.05, 0.065, {mat: "leaf"});
  p.leaf(p.X(0.29), p.Y(0.74), p.u * 0.27, p.flip ? 0.5 : Math.PI - 0.5 + Math.PI, [66, 150, 58], 0, 0, 0.36); p.leaf(p.X(0.72), p.Y(0.66), p.u * 0.27, -0.55, [84, 170, 66], 0, 0, 0.36);
  for (const [n, r, l, f] of [[11, 0.29, 0.25, 0.8], [9, 0.2, 0.21, 1.05]]) for (const i of range(n)) {
    const a = i * TAU / n + r * 9, co = Math.cos(a), si = Math.sin(a);
    p.petal(p.X(0.5) + co * r * p.u, p.Y(0.3) + si * r * 0.92 * p.u, l * p.u, a, shade(c, f), co, si);
  }
  p.mat("sweet"); p.ball(0.5, 0.3, 0.15, shade(d, 0.8)); const rng = new PyRandom(2);
  for (let i = 0; i < 60; i++) { const a = i * 2.4, r = 0.135 * Math.sqrt(i / 60); p.ball(0.5 + Math.cos(a) * r * p.u / p.w, 0.3 + Math.sin(a) * r * p.u / p.h, 0.017, shade(d, rng.uniform(0.9, 1.3)), true, {shadow: 0.01}); }
});

prop("mushroom", 1.0, P_WARM, (p, c, d) => {
  p.curve([[0.5, 0.42], [0.49, 0.7], [0.5, 0.88]], [240, 226, 198], 0.26, 0.36, {mat: "wall"});
  p.oval(0.5, 0.56, 0.4, 0.09, [214, 190, 156], true, {mat: "cloth"});
  for (const i of range(23)) { const s = i / 22 * 2 - 1; p.line(0.5 + s * 0.14, 0.53, 0.5 + s * 0.38, 0.585 - 0.03 * s * s, [178, 150, 118], 0.008, {shadow: 0}); }
  const top = range(25).map(i => { const a = Math.PI * i / 24; return [0.5 - 0.47 * Math.cos(a), 0.52 - 0.45 * Math.sin(a) ** 0.8]; });
  p.poly(top.concat([[0.75, 0.57], [0.5, 0.59], [0.25, 0.57]]), c, true, {bevel: 0.48});
  for (const [x, y, r] of [[0.3, 0.36, 0.075], [0.54, 0.2, 0.08], [0.74, 0.4, 0.08], [0.5, 0.44, 0.055], [0.18, 0.49, 0.04], [0.38, 0.18, 0.04], [0.67, 0.25, 0.035], [0.86, 0.5, 0.03]]) p.oval(x, y, r, r * 0.8, [252, 244, 228], true, {mat: "wall", shadow: 0.02});
});

prop("rock", 1.5, [[140, 140, 155], [170, 140, 110], [110, 130, 150]], (p, c, d) => {
  p.oval(0.74, 0.74, 0.25, 0.25, shade(c, 0.86)); p.oval(0.2, 0.8, 0.19, 0.19, shade(c, 0.92));
  p.poly([[0.1, 0.96], [0.14, 0.55], [0.3, 0.24], [0.48, 0.12], [0.66, 0.26], [0.78, 0.6], [0.82, 0.96]], c, true, {bevel: 0.45});
  p.poly([[0.3, 0.27], [0.48, 0.14], [0.6, 0.3], [0.46, 0.46], [0.32, 0.42]], shade(c, 1.18), true, {bevel: 0.4, shadow: 0.02, dark: 0.3});
  p.curve([[0.56, 0.36], [0.6, 0.52], [0.54, 0.64], [0.58, 0.8]], shade(c, 0.5), 0.018, 0.008, {shadow: 0});
  p.mat("leaf"); const rng = new PyRandom(6);
  for (let i = 0; i < 46; i++) p.leaf(p.X(rng.uniform(0.02, 0.98)), p.Y(rng.uniform(0.86, 0.95)), p.u * rng.uniform(0.05, 0.11), -Math.PI / 2 + rng.uniform(-0.5, 0.5), shade([96, 150, 62], rng.uniform(0.6, 1.1)), 0, 0, 0.2);
  p.mat("petal"); for (const [x, y] of [[0.9, 0.8], [0.12, 0.84], [0.68, 0.88]]) { for (const i of range(5)) p.ball(x + 0.026 * Math.cos(i * TAU / 5), y + 0.04 * Math.sin(i * TAU / 5), 0.038, d, true, {shadow: 0.01}); p.ball(x, y, 0.025, GOLD, true, {mat: "sweet", shadow: 0}); }
});

prop("cloud", 1.8, [[245, 248, 255], [255, 218, 232], [206, 226, 255]], (p, c, d) => {
  for (const [x, y, r] of [[0.2, 0.62, 0.25], [0.8, 0.62, 0.25], [0.36, 0.42, 0.31], [0.62, 0.38, 0.34], [0.5, 0.62, 0.31], [0.32, 0.68, 0.24], [0.68, 0.68, 0.24]]) p.ball(x, y, r, c);
});

prop("sun", 1.0, [[255, 190, 30], [255, 120, 30], [255, 225, 80]], (p, c, d) => {
  p.halo(0.5, 0.5, 0.52, shade(c, 1.3), 1);
  for (const i of range(16)) { const a = i * TAU / 16, r = i % 2 ? 0.4 : 0.46, h = 0.075, q = 0.27; p.poly([[0.5 + q * Math.cos(a - h * 2), 0.5 + q * Math.sin(a - h * 2)], [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)], [0.5 + q * Math.cos(a + h * 2), 0.5 + q * Math.sin(a + h * 2)]], c, true, {bevel: 0.45}); }
  p.ball(0.5, 0.5, 0.29, c); p.ball(0.33, 0.57, 0.05, [255, 120, 70], false, {mat: "skin", soft: p.u * 0.06}); p.ball(0.67, 0.57, 0.05, [255, 120, 70], false, {mat: "skin", soft: p.u * 0.06});
  p.eyes(0.41, 0.59, 0.45, 0.05); p.smile(0.5, 0.58, 0.1);
});

prop("moon", 1.0, [[240, 226, 170], [186, 200, 236], [255, 190, 140]], (p, c, d) => {
  p.halo(0.5, 0.5, 0.54, shade(c, 1.2), 1);
  p.ball(0.5, 0.5, 0.39, c, true, {glow: 0.12}); const rng = new PyRandom(21);
  for (let i = 0; i < 24; i++) { const a = rng.uniform(0, TAU), q = 0.33 * Math.sqrt(rng.random()), r = i < 5 ? rng.uniform(0.05, 0.085) : rng.uniform(0.012, 0.035), x = 0.5 + q * Math.cos(a), y = 0.5 + q * Math.sin(a); p.ball(x, y, r * 1.18, shade(c, 1.12), false, {soft: 3}); p.ball(x + r * 0.1, y + r * 0.12, r, shade(c, 0.62), false, {soft: 3}); }
});

prop("star", 1.0, [[255, 200, 40], [255, 90, 160], [60, 190, 255]], (p, c, d) => {
  p.halo(0.5, 0.52, 0.52, shade(c, 1.2), 1);
  p.star(0.5, 0.53, 0.44, c, 5, {mat: "plastic", glow: 0.25}); p.eyes(0.42, 0.58, 0.5, 0.042); p.smile(0.5, 0.6, 0.075);
});

prop("bird", 1.3, P_ANY, true, (p, c, d) => {
  for (const i of range(5)) p.curve([[0.24, 0.6], [0.12, 0.5 + i * 0.05], [0.015, 0.36 + i * 0.1]], shade(i % 2 ? d : c, 0.8), 0.09, 0.05);
  p.line(0.44, 0.82, 0.42, 0.96, ORANGE, 0.025); p.line(0.54, 0.82, 0.54, 0.96, ORANGE, 0.025); for (const x of [0.42, 0.54]) for (const q of [-0.04, 0, 0.05]) p.line(x, 0.95, x + q, 0.985, ORANGE, 0.02);
  p.oval(0.45, 0.58, 0.29, 0.28, c); p.oval(0.53, 0.68, 0.2, 0.17, shade(c, 1.55)); p.ball(0.7, 0.36, 0.235, c); p.oval(0.75, 0.46, 0.1, 0.09, shade(c, 1.55), true, {shadow: 0});
  p.poly([[0.84, 0.31], [0.995, 0.4], [0.84, 0.43]], ORANGE, true, {mat: "plastic", bevel: 0.4}); p.poly([[0.84, 0.41], [0.95, 0.43], [0.84, 0.48]], shade(ORANGE, 0.8), true, {mat: "plastic", bevel: 0.4});
  p.eyes(0.74, 0.74, 0.32, 0.055);
  for (const i of range(6)) p.curve([[0.56 - i * 0.03, 0.5 + i * 0.012], [0.4 - i * 0.02, 0.62 + i * 0.03], [0.2 + i * 0.03, 0.62 + i * 0.05]], shade(d, 0.75 + i * 0.09), 0.13, 0.045);
});

prop("butterfly", 1.2, P_ANY, (p, c, d) => {
  for (const s of [-1, 1]) {
    const m = pts => pts.map(([x, y]) => [0.5 + s * x, y]);
    p.poly(m([[0.02, 0.56], [0.2, 0.56], [0.36, 0.66], [0.37, 0.82], [0.25, 0.96], [0.12, 0.86]]), shade(c, 0.82), true, {round: true, bevel: 0.12}); p.poly(m([[0.06, 0.6], [0.19, 0.61], [0.31, 0.69], [0.31, 0.8], [0.23, 0.89], [0.14, 0.8]]), d, true, {round: true, bevel: 0.3, shadow: 0.01});
    p.poly(m([[0.02, 0.52], [0.1, 0.28], [0.27, 0.08], [0.44, 0.06], [0.48, 0.2], [0.44, 0.42], [0.3, 0.56], [0.12, 0.58]]), [40, 30, 44], true, {bevel: 0.1});
    p.poly(m([[0.05, 0.5], [0.13, 0.3], [0.28, 0.13], [0.41, 0.12], [0.43, 0.22], [0.39, 0.38], [0.27, 0.5], [0.12, 0.53]]), c, true, {round: true, bevel: 0.3, shadow: 0.01});
    for (const [x, y] of [[0.14, 0.32], [0.24, 0.2], [0.33, 0.15]]) p.curve([[0.5 + s * 0.05, 0.51], [0.5 + s * (x + 0.02), y + 0.14], [0.5 + s * (x + 0.12), y + 0.1]], [40, 30, 44], 0.014, 0.008, {shadow: 0});
    p.oval(0.5 + s * 0.3, 0.3, 0.06, 0.075, d, true, {shadow: 0.01}); p.oval(0.5 + s * 0.3, 0.3, 0.03, 0.038, [30, 24, 40], true, {shadow: 0});
    for (const [x, y] of [[0.445, 0.12], [0.46, 0.2], [0.445, 0.29], [0.41, 0.38]]) p.ball(0.5 + s * x, y, 0.014, WHITE, true, {shadow: 0});
    p.curve([[0.5, 0.24], [0.5 + s * 0.05, 0.12], [0.5 + s * 0.12, 0.05]], INK, 0.016); p.ball(0.5 + s * 0.12, 0.05, 0.02, INK);
  }
  p.mat("fur"); p.oval(0.5, 0.66, 0.035, 0.24, [58, 44, 50]); p.oval(0.5, 0.42, 0.046, 0.13, [74, 56, 58]); p.ball(0.5, 0.27, 0.055, [58, 44, 50]);
});

prop("fish", 1.45, P_ANY, true, (p, c, d) => {
  const fin = (a, b, col) => { for (const i of range(9)) { const t = i / 8; p.curve([a, [mix(a[0], mix(b[0], b[2], t), 0.6), mix(a[1], mix(b[1], b[3], t), 0.55)], [mix(b[0], b[2], t), mix(b[1], b[3], t)]], shade(col, i % 2 ? 0.92 : 1.12), 0.07, 0.05, {mat: "petal", shadow: 0.01}); } };
  fin([0.28, 0.5], [0.02, 0.12, 0.02, 0.88], d); fin([0.52, 0.32], [0.34, 0.08, 0.72, 0.1], d); fin([0.52, 0.76], [0.38, 0.96, 0.62, 0.94], d);
  p.oval(0.57, 0.52, 0.39, 0.33, c); p.oval(0.6, 0.67, 0.28, 0.14, shade(c, 1.6), true, {shadow: 0, soft: p.u * 0.1, mat: "skin"});
  for (let r = 0; r < 7; r++) for (let k = 0; k < 9; k++) { const x = 0.27 + k * 0.05 + (r % 2) * 0.025, y = 0.3 + r * 0.07; if (((x - 0.55) / 0.33) ** 2 + ((y - 0.52) / 0.28) ** 2 < 1 && x < 0.68) p.oval(x, y, 0.03, 0.046, shade(c, [0.84, 1.12, 0.96][(r + k * 2) % 3]), false, {soft: 2}); }
  p.curve([[0.5, 0.21], [0.47, 0.5], [0.5, 0.83]], d, 0.07, 0.07, {shadow: 0.01}); p.curve([[0.37, 0.3], [0.34, 0.5], [0.37, 0.74]], d, 0.055, 0.055, {shadow: 0.01});
  p.curve([[0.68, 0.32], [0.65, 0.52], [0.68, 0.72]], shade(c, 0.6), 0.022, 0.022, {shadow: 0}); fin([0.62, 0.62], [0.46, 0.6, 0.5, 0.8], shade(d, 1.1));
  p.eyes(0.79, 0.79, 0.42, 0.085); p.curve([[0.95, 0.6], [0.89, 0.65], [0.83, 0.64]], [90, 30, 40], 0.026, 0.02, {shadow: 0});
});

prop("jellyfish", 0.8, P_ANY, (p, c, d) => {
  p.halo(0.5, 0.4, 0.6, shade(c, 1.3), 0.8);
  for (const [i, x] of [0.17, 0.29, 0.41, 0.53, 0.65, 0.77, 0.85].entries()) p.curve(range(7).map(j => [x + 0.045 * Math.sin(j * 1.25 + i * 1.7) * (1 + j * 0.12), 0.42 + j * (i % 2 ? 0.09 : 0.075)]), i % 2 ? d : shade(d, 1.35), 0.05, 0.012, {mat: "skin", glow: 0.25});
  const dome = range(21).map(i => { const a = Math.PI * i / 20; return [0.5 - 0.43 * Math.cos(a), 0.44 - 0.4 * Math.sin(a) ** 0.85]; });
  p.poly(dome.concat(range(12).map(i => [0.93 - (i + 0.5) * 0.0717, i % 2 ? 0.44 : 0.52])), c, true, {bevel: 0.46, glow: 0.15});
  p.oval(0.5, 0.26, 0.24, 0.16, shade(c, 1.4), true, {shadow: 0, soft: p.u * 0.16, mat: "skin", tone: 1.1}); p.eyes(0.38, 0.62, 0.34, 0.055); p.smile(0.5, 0.42, 0.075);
});

prop("seaweed", 0.55, P_GREEN, true, (p, c, d) => {
  for (const [k, [x, top, w]] of [[0.2, 0.3, 0.13], [0.8, 0.36, 0.13], [0.36, 0.12, 0.15], [0.66, 0.18, 0.14], [0.5, 0.03, 0.17]].entries()) {
    const pts = range(8).map(j => [x + (0.5 - x) * (1 - j / 7) * 0.5 + 0.1 * Math.sin(j * 1.05 + k * 1.3), 0.98 - j * (0.98 - top) / 7]);
    p.curve(pts, shade(c, 0.7 + k * 0.09), w, 0.03, {mat: "petal", flat: 0.25}); p.curve(pts.map(([a, b]) => [a, b]), shade(c, 1.05 + k * 0.07), 0.022, 0.008, {mat: "leaf", shadow: 0});
    for (let j = 1; j < 7; j++) for (const s of [-1, 1]) p.leaf(p.X(pts[j][0] + s * w * 0.42), p.Y(pts[j][1]), p.u * 0.13, (p.flip ? -s : s) > 0 ? -0.75 : Math.PI + 0.75, shade(c, 0.75 + k * 0.09 + (s < 0 ? 0.12 : 0)), 0, 0, 0.34);
  }
});

prop("coral", 1.0, P_WARM.concat([[160, 90, 220]]), true, (p, c, d) => {
  p.oval(0.5, 0.93, 0.34, 0.07, [150, 138, 124], true, {mat: "stone"}); const rng = new PyRandom(15), tips = [];
  const grow = (x, y, a, l, w, n) => { const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; p.curve([[x, y], [(x + x2) / 2 + rng.uniform(-0.015, 0.015), (y + y2) / 2], [x2, y2]], shade(c, 0.78 + (4 - n) * 0.07), w, w * 0.78); if (n) for (const s of [-1, 1]) grow(x2, y2, a + s * rng.uniform(0.3, 0.55), l * rng.uniform(0.74, 0.88), w * 0.78, n - 1); else tips.push([x2, y2, w]); };
  grow(0.5, 0.94, -Math.PI / 2 - 0.5, 0.22, 0.1, 3); grow(0.52, 0.94, -Math.PI / 2 + 0.45, 0.22, 0.1, 3); grow(0.5, 0.94, -Math.PI / 2, 0.27, 0.11, 3);
  for (const [x, y, w] of tips) p.ball(x, y, w * 0.62, shade(c, 1.45), true, {shadow: 0.01});
});

prop("starfish", 1.0, P_WARM, (p, c, d) => {
  const arm = i => [Math.cos(-Math.PI / 2 + i * TAU / 5), Math.sin(-Math.PI / 2 + i * TAU / 5)];
  for (const i of range(5)) { const [x, y] = arm(i); p.curve([[0.5, 0.53], [0.5 + x * 0.24, 0.53 + y * 0.24], [0.5 + x * 0.44, 0.53 + y * 0.44]], c, 0.3, 0.1, {shadow: 0, mat: "sweet"}); }
  p.ball(0.5, 0.53, 0.2, c, true, {shadow: 0, mat: "sweet", soft: p.u * 0.12});
  for (const i of range(5)) { const [x, y] = arm(i); for (let k = 0; k < 6; k++) { const q = 0.2 + k * 0.045; p.ball(0.5 + x * q, 0.53 + y * q, 0.021 - k * 0.0015, shade(c, 1.6), true, {shadow: 0.012}); if (k < 5) for (const s of [-1, 1]) p.ball(0.5 + x * q - y * s * (0.075 - k * 0.011), 0.53 + y * q + x * s * (0.075 - k * 0.011), 0.013, shade(c, 1.45), true, {shadow: 0.01}); } }
  p.eyes(0.43, 0.57, 0.5, 0.045); p.smile(0.5, 0.6, 0.065);
});

prop("crab", 1.35, P_WARM, (p, c, d) => {
  for (const s of [-1, 1]) {
    for (const [y, e] of [[0.6, 0.72], [0.68, 0.85], [0.75, 0.96]]) p.curve([[0.5 + s * 0.2, y], [0.5 + s * 0.38, y - 0.05], [0.5 + s * 0.46, e]], shade(c, 0.85), 0.065, 0.02);
    p.curve([[0.5 + s * 0.22, 0.56], [0.5 + s * 0.36, 0.52], [0.5 + s * 0.38, 0.34]], c, 0.08, 0.09);
    p.oval(0.5 + s * 0.38, 0.23, 0.1, 0.17, c); p.poly([[0.5 + s * 0.385, 0.25], [0.5 + s * 0.35, 0.02], [0.5 + s * 0.42, 0.03]], [34, 22, 30], true, {mat: "rubber", shadow: 0, bevel: 0.1}); 
    p.curve([[0.5 + s * 0.46, 0.2], [0.5 + s * 0.47, 0.1], [0.5 + s * 0.42, 0.035]], shade(c, 1.15), 0.075, 0.02); p.curve([[0.5 + s * 0.31, 0.2], [0.5 + s * 0.29, 0.1], [0.5 + s * 0.35, 0.03]], shade(c, 1.15), 0.075, 0.02);
    p.curve([[0.5 + s * 0.08, 0.45], [0.5 + s * 0.1, 0.32]], c, 0.055);
  }
  p.oval(0.5, 0.65, 0.32, 0.27, c); p.oval(0.5, 0.77, 0.24, 0.13, shade(c, 1.45), true, {shadow: 0, soft: p.u * 0.1, mat: "skin"});
  for (const [x, y] of [[0.36, 0.52], [0.43, 0.47], [0.5, 0.45], [0.57, 0.47], [0.64, 0.52]]) p.ball(x, y, 0.024, shade(c, 1.4), true, {shadow: 0.015});
  p.eyes(0.4, 0.6, 0.27, 0.075); p.smile(0.5, 0.67, 0.085);
});

prop("shell", 1.1, [[255, 170, 190], [255, 200, 120], [170, 190, 255]], (p, c, d) => {
  const pts = [[0.5, 0.95]].concat(range(11).map((i) => [0.5 - 0.47 * Math.cos(Math.PI * i / 10), 0.6 - 0.5 * Math.sin(Math.PI * i / 10)]));
  p.poly(pts, c);
  for (const [x, y] of pts.slice(2, -1)) {
    p.line(0.5, 0.92, x, y, shade(c, 0.7), 0.025);
  }
  p.ball(0.5, 0.9, 0.1, d);
});

prop("bubbles", 0.8, [[120, 205, 255], [205, 150, 255], [130, 245, 200]], (p, c, d) => {
  for (const [x, y, r] of [[0.35, 0.72, 0.28], [0.68, 0.42, 0.21], [0.3, 0.24, 0.16], [0.72, 0.12, 0.1], [0.78, 0.74, 0.08], [0.12, 0.46, 0.05]]) {
    p.ball(x, y, r, shade(c, 0.9), true, {mat: "glass"}); p.ball(x + r * 0.05, y + r * 0.08, r * 0.82, shade(c, 1.35), false, {mat: "glass", soft: r * p.u * 0.55});
    p.oval(x - r * 0.42, y - r * 0.36, r * 0.24, r * 0.13, WHITE, false, {mat: "glow", glow: 1.4, soft: 2}); p.ball(x + r * 0.45, y + r * 0.42, r * 0.09, WHITE, false, {mat: "glow", glow: 0.8, soft: 2});
  }
});

prop("boat", 1.25, P_ANY, true, (p, c, d) => {
  p.curve([[0.48, 0.03], [0.48, 0.72]], BROWN, 0.034, 0.045); p.curve([[0.48, 0.64], [0.88, 0.63]], BROWN, 0.025);
  p.poly([[0.51, 0.07], [0.62, 0.2], [0.78, 0.4], [0.9, 0.61], [0.7, 0.6], [0.51, 0.61]], [250, 246, 236], true, {mat: "cloth", bevel: 0.35}); for (const t of [0.24, 0.42]) p.curve([[0.515, t], [0.58, t + 0.015], [0.5 + (t - 0.07) * 0.72, t + 0.01]], shade(d, 1), 0.03, 0.02, {mat: "cloth", shadow: 0});
  p.poly([[0.445, 0.15], [0.44, 0.6], [0.28, 0.6], [0.1, 0.61], [0.28, 0.4]], d, true, {mat: "cloth", bevel: 0.35}); p.poly([[0.48, 0.015], [0.66, 0.06], [0.48, 0.115]], c, true, {mat: "cloth"});
  p.oval(0.5, 0.68, 0.44, 0.045, [178, 122, 74], true, {mat: "wood"});
  p.poly([[0.03, 0.66], [0.25, 0.7], [0.5, 0.715], [0.75, 0.7], [0.97, 0.655], [0.88, 0.84], [0.76, 0.96], [0.24, 0.96], [0.12, 0.84]], c, true, {bevel: 0.4}); p.curve([[0.05, 0.69], [0.25, 0.735], [0.5, 0.75], [0.75, 0.735], [0.95, 0.685]], WHITE, 0.035, 0.035, {shadow: 0.01}); p.curve([[0.17, 0.9], [0.5, 0.92], [0.83, 0.9]], shade(c, 0.6), 0.03, 0.03, {shadow: 0});
  for (const x of [0.32, 0.5, 0.68]) { p.ball(x, 0.825, 0.048, GOLD); p.ball(x, 0.825, 0.032, [150, 215, 250], true, {mat: "glass"}); }
});

prop("house", 1.05, P_ANY, true, (p, c, d) => {
  p.rect(0.69, 0.1, 0.12, 0.3, [176, 86, 66], 0.01, true, {mat: "stone"}); p.rect(0.675, 0.08, 0.15, 0.045, [206, 196, 184], 0.01);
  p.rect(0.13, 0.44, 0.74, 0.54, [244, 226, 190], 0.01); for (const i of range(8)) p.line(0.15, 0.53 + i * 0.056, 0.85, 0.53 + i * 0.056, [214, 192, 154], 0.007, {shadow: 0});
  p.rect(0.11, 0.93, 0.78, 0.06, [150, 142, 138], 0.01, true, {mat: "stone"}); roof(p, 0.02, 0.98, 0.3, 0.7, 0.12, 0.5, c);
  p.rect(0.21, 0.62, 0.22, 0.35, WHITE, 0.02, true, {mat: "paint"}); p.rect(0.235, 0.645, 0.17, 0.325, d, 0.02, true, {mat: "paint"}); for (const y of [0.68, 0.82]) p.rect(0.265, y, 0.11, 0.1, shade(d, 0.8), 0.01, true, {mat: "paint", shadow: 0.01}); p.ball(0.385, 0.815, 0.016, GOLD);
  windowPane(p, 0.55, 0.6, 0.24, 0.2); p.rect(0.52, 0.825, 0.3, 0.045, BROWN, 0.01); p.mat("petal"); for (const i of range(7)) p.ball(0.545 + i * 0.042, 0.815, 0.027, i % 2 ? RED : GOLD, true, {shadow: 0.01, mat: "petal"});
});

prop("castle", 1.0, P_COOL.concat([[230, 90, 160]]), (p, c, d) => {
  const stone = [196, 190, 196], wall = (x, y, w, h, f = 1) => { p.rect(x, y, w, h, shade(stone, 0.72 * f), 0.01); const rh = 0.052, rows = Math.ceil(h / rh); for (let r = 0; r < rows; r++) for (let q = x - (r % 2) * 0.035; q < x + w; q += 0.072) { const a = Math.max(x, q), b = Math.min(x + w, q + 0.067), yy = y + r * rh; if (b - a > 0.014) p.rect(a, yy, b - a, Math.min(rh - 0.006, y + h - yy), shade(stone, f * (0.88 + 0.2 * ((r * 3 + int(q * 40) * 7) % 5) / 4)), 0.01, true, {shadow: 0.006, dark: 0.35}); } };
  const cone = (x, w, y0, y1) => { const m = x + w / 2; p.poly([[x - 0.03, y1], [m, y0], [x + w + 0.03, y1], [m, y1 + 0.03]], c, true, {bevel: 0.5, mat: "paint"}); for (const t of [0.35, 0.55, 0.75, 0.93]) { const h = (w / 2 + 0.03) * t; p.curve([[m - h, mix(y0, y1, t)], [m, mix(y0, y1, t) + 0.03 * t], [m + h, mix(y0, y1, t)]], shade(c, 0.6), 0.012, 0.012, {shadow: 0}); } p.ball(m, y0, 0.018, GOLD); };
  wall(0.36, 0.3, 0.28, 0.3, 0.92); cone(0.36, 0.28, 0.1, 0.32); p.line(0.5, 0.11, 0.5, 0.015, BROWN, 0.014); p.poly([[0.5, 0.012], [0.68, 0.045], [0.5, 0.085]], d, true, {mat: "cloth"});
  wall(0.22, 0.54, 0.56, 0.44); for (const i of range(5)) p.rect(0.265 + i * 0.1, 0.49, 0.065, 0.07, stone, 0.01); for (const x of [0.04, 0.72]) { wall(x, 0.36, 0.24, 0.62, 1.06); cone(x, 0.24, 0.07, 0.38); p.oval(x + 0.12, 0.52, 0.036, 0.055, [70, 50, 50], true, {shadow: 0}); p.oval(x + 0.12, 0.525, 0.027, 0.045, [255, 206, 110], true, {mat: "glow", shadow: 0, glow: 0.7}); }
  p.rect(0.37, 0.64, 0.26, 0.35, shade(stone, 0.62), 0.12); p.rect(0.395, 0.67, 0.21, 0.32, BROWN, 0.1); for (const x of [0.45, 0.5, 0.55]) p.line(x, 0.69, x, 0.97, [90, 56, 32], 0.008, {shadow: 0}); for (const y of [0.76, 0.88]) p.line(0.405, y, 0.595, y, [70, 72, 84], 0.02, {mat: "metal", shadow: 0.01}); p.oval(0.5, 0.4, 0.034, 0.05, [255, 206, 110], true, {mat: "glow", glow: 0.7});
});

function _wheels(p, xs, y, r) {
  for (const x of xs) {
    p.ball(x, y, r * 1.12, [22, 22, 28], true, {mat: "rubber"}); p.ball(x, y, r, [44, 44, 50], true, {mat: "rubber", shadow: 0}); p.ball(x, y, r * 0.62, [120, 124, 134], true, {mat: "metal"}); p.ball(x, y, r * 0.52, [58, 60, 70], true, {mat: "metal", shadow: 0});
    for (const i of range(5)) { const a = i * TAU / 5 - 0.3; p.line(x, y, x + Math.cos(a) * r * 0.54 * p.u / p.w, y + Math.sin(a) * r * 0.54 * p.u / p.h, [214, 218, 226], r * 0.2, {mat: "metal", shadow: 0.01}); } p.ball(x, y, r * 0.17, [232, 234, 240], true, {mat: "metal", shadow: 0.01});
  }
}

prop("car", 1.7, P_ANY, true, (p, c, d) => {
  p.poly([[0.18, 0.5], [0.25, 0.3], [0.34, 0.13], [0.5, 0.09], [0.64, 0.13], [0.75, 0.3], [0.84, 0.5]], c, true, {bevel: 0.3, round: true}); const gl = [86, 128, 160];
  p.poly([[0.26, 0.46], [0.31, 0.3], [0.37, 0.18], [0.49, 0.155], [0.49, 0.46]], gl, true, {mat: "glass"}); p.poly([[0.53, 0.155], [0.62, 0.18], [0.7, 0.32], [0.76, 0.46], [0.53, 0.46]], gl, true, {mat: "glass"});
  p.rect(0.025, 0.43, 0.95, 0.36, c, 0.17); p.rect(0.03, 0.7, 0.94, 0.1, [66, 70, 82], 0.05, true, {mat: "rubber", shadow: 0.01}); p.line(0.06, 0.6, 0.94, 0.6, [226, 230, 236], 0.024, {mat: "metal", shadow: 0.01});
  for (const x of [0.51, 0.78]) p.curve([[x, 0.47], [x + 0.005, 0.68]], shade(c, 0.45), 0.012, 0.012, {shadow: 0}); p.rect(0.42, 0.515, 0.07, 0.03, [226, 230, 236], 0.01, true, {mat: "metal"}); p.oval(0.77, 0.42, 0.035, 0.05, shade(c, 0.9));
  p.oval(0.94, 0.555, 0.032, 0.085, [255, 246, 200], true, {mat: "glass", glow: 0.7}); p.rect(0.028, 0.49, 0.04, 0.12, [230, 30, 40], 0.02, true, {mat: "glass", glow: 0.35});
  for (const x of [0.24, 0.77]) p.ball(x, 0.76, 0.24, [18, 18, 22], true, {mat: "rubber", shadow: 0}); _wheels(p, [0.24, 0.77], 0.785, 0.185);
});

prop("bus", 1.7, P_WARM, true, (p, c, d) => {
  p.rect(0.02, 0.08, 0.96, 0.74, c, 0.13); p.rect(0.06, 0.045, 0.6, 0.07, [226, 228, 234], 0.03, true, {mat: "paint"}); p.rect(0.05, 0.19, 0.92, 0.27, [40, 46, 58], 0.05, true, {mat: "glass", shadow: 0});
  for (const i of range(4)) p.rect(0.065 + i * 0.185, 0.205, 0.165, 0.24, [104, 150, 182], 0.03, true, {mat: "glass", glow: 0.1}); p.rect(0.815, 0.205, 0.075, 0.55, [104, 150, 182], 0.02, true, {mat: "glass"}); p.line(0.853, 0.21, 0.853, 0.75, [50, 56, 66], 0.014, {shadow: 0}); p.poly([[0.91, 0.2], [0.975, 0.22], [0.98, 0.47], [0.91, 0.47]], [104, 150, 182], true, {mat: "glass"});
  p.rect(0.03, 0.53, 0.77, 0.075, d, 0.01, true, {mat: "paint", shadow: 0.008}); p.rect(0.03, 0.72, 0.94, 0.09, [60, 62, 72], 0.04, true, {mat: "rubber", shadow: 0.01}); p.oval(0.955, 0.63, 0.02, 0.05, [255, 246, 200], true, {mat: "glass", glow: 0.8}); p.rect(0.022, 0.6, 0.022, 0.1, [230, 30, 40], 0.01, true, {mat: "glass", glow: 0.4});
  for (const x of [0.22, 0.7]) p.ball(x, 0.79, 0.23, [18, 18, 22], true, {mat: "rubber", shadow: 0}); _wheels(p, [0.22, 0.7], 0.81, 0.17);
});

prop("balloon", 0.68, P_ANY, (p, c, d) => {
  p.poly([[0.24, 0.52], [0.76, 0.52], [0.62, 0.71], [0.38, 0.71]], shade(c, 0.8), true, {mat: "cloth"}); p.ball(0.5, 0.33, 0.47, c, true, {mat: "cloth"});
  for (const [q, col] of [[0.62, d], [0.36, c], [0.13, d]]) p.oval(0.5, 0.335, 0.47 * q * 1.05, 0.318, col, true, {mat: "cloth", shadow: 0.012, dark: 0.3}); p.oval(0.5, 0.42, 0.44, 0.035, WHITE, false, {soft: 2, mat: "cloth"}); p.oval(0.5, 0.405, 0.44, 0.03, shade(c, 0.8), false, {soft: 2, mat: "cloth"});
  for (const [a, b] of [[0.36, 0.38], [0.64, 0.62], [0.45, 0.46], [0.55, 0.54]]) p.line(a, 0.69, b, 0.83, [120, 88, 56], 0.014, {mat: "wood"}); p.ball(0.5, 0.735, 0.04, [255, 170, 50], true, {mat: "glow", glow: 1.2, soft: 6});
  p.rect(0.35, 0.82, 0.3, 0.17, [186, 128, 72], 0.05, true, {mat: "wood"}); for (const y of [0.86, 0.905, 0.95]) p.line(0.36, y, 0.64, y, [122, 78, 42], 0.012, {shadow: 0.01}); for (const i of range(6)) p.line(0.385 + i * 0.046, 0.84, 0.385 + i * 0.046, 0.98, [140, 92, 50], 0.01, {shadow: 0}); p.rect(0.335, 0.805, 0.33, 0.035, [110, 66, 40], 0.02, true, {mat: "wood"});
});

prop("kite", 0.7, P_ANY, true, (p, c, d) => {
  p.poly([[0.5, 0.02], [0.92, 0.3], [0.5, 0.66], [0.08, 0.3]], c);
  p.poly([[0.5, 0.02], [0.92, 0.3], [0.5, 0.3]], d);
  p.poly([[0.5, 0.3], [0.5, 0.66], [0.08, 0.3]], d);
  const pts = [[0.5, 0.66], [0.36, 0.75], [0.6, 0.85], [0.44, 0.97]];
  for (const [a, b] of zip(pts, pts.slice(1))) {
    p.line(a[0], a[1], b[0], b[1], INK, 0.025);
  }
  for (const [x, y] of pts.slice(1)) {
    p.ball(x, y, 0.06, GOLD);
  }
});

prop("rocket", 0.6, P_ANY, (p, c, d) => {
  p.halo(0.5, 0.92, 0.3, [255, 150, 40], 1); p.oval(0.5, 0.895, 0.1, 0.055, [255, 226, 120], true, {mat: "glow", glow: 1.8, soft: 6, shadow: 0}); p.poly([[0.38, 0.81], [0.62, 0.81], [0.67, 0.88], [0.33, 0.88]], [120, 124, 136], true, {mat: "metal"});
  p.poly([[0.29, 0.5], [0.13, 0.64], [0.03, 0.88], [0.2, 0.82], [0.33, 0.8]], c, true, {bevel: 0.35}); p.poly([[0.71, 0.5], [0.87, 0.64], [0.97, 0.88], [0.8, 0.82], [0.67, 0.8]], c, true, {bevel: 0.35});
  const side = [[0.5, 0.01], [0.6, 0.07], [0.7, 0.18], [0.77, 0.32], [0.78, 0.5], [0.74, 0.68], [0.65, 0.83]]; p.poly(side.concat(side.slice(1).reverse().map(([x, y]) => [1 - x, y])), [238, 240, 246], true, {bevel: 0.49});
  p.poly([[0.5, 0.01], [0.6, 0.07], [0.7, 0.18], [0.735, 0.235], [0.5, 0.26], [0.265, 0.235], [0.3, 0.18], [0.4, 0.07]], c, true, {bevel: 0.49, shadow: 0.012}); p.curve([[0.24, 0.65], [0.5, 0.69], [0.76, 0.65]], c, 0.09, 0.09, {shadow: 0.01}); p.curve([[0.225, 0.56], [0.5, 0.6], [0.775, 0.56]], d, 0.03, 0.03, {shadow: 0.01});
  p.ball(0.5, 0.41, 0.2, [206, 210, 220], true, {mat: "metal"}); p.ball(0.5, 0.41, 0.15, [50, 110, 160], true, {mat: "glass"}); for (const i of range(8)) p.ball(0.5 + 0.173 * Math.cos(i * TAU / 8), 0.41 + 0.173 * p.w / p.h * Math.sin(i * TAU / 8), 0.013, [150, 154, 166], true, {mat: "metal"}); p.curve([[0.5, 0.62], [0.5, 0.75], [0.5, 0.92]], shade(c, 0.85), 0.07, 0.04);
});

prop("planet", 1.4, P_ANY, true, (p, c, d) => {
  const ring = (a0, a1) => { for (const [r, w, f] of [[0.485, 0.05, 1], [0.43, 0.055, 1.35], [0.385, 0.03, 0.8]]) p.curve(range(15).map(i => { const a = mix(a0, a1, i / 14); return [0.5 + r * Math.cos(a), 0.52 + r * 0.42 * Math.sin(a) - 0.13 * Math.cos(a)]; }), shade(d, f), w, w, {mat: "stone", flat: 0.7, shadow: r > 0.45 ? 0.03 : 0}); };
  ring(-Math.PI, 0); p.ball(0.5, 0.5, 0.39, c, true, {glow: 0.06}); const rng = new PyRandom(9);
  for (const i of range(9)) { const y = 0.2 + i * 0.075, h = Math.sqrt(Math.max(0, 0.36 ** 2 - (y - 0.5) ** 2)) * p.h / p.w; p.curve([[0.5 - h, y - 0.02], [0.5, y + 0.035 + rng.uniform(-0.01, 0.01)], [0.5 + h, y - 0.02]], shade(c, i % 2 ? 0.66 : 1.28), rng.uniform(0.03, 0.07), 0.04, {decal: true, shadow: 0, soft: 7}); }
  p.oval(0.42, 0.62, 0.05, 0.035, shade(c, 0.45), false, {soft: 6}); ring(0, Math.PI);
});

prop("ufo", 1.6, P_COOL, (p, c, d) => {
  p.poly([[0.38, 0.7], [0.62, 0.7], [0.8, 0.98], [0.2, 0.98]], [255, 240, 150], false, {mat: "glow", glow: 0.8, soft: 8, tone: 0.9});
  p.ball(0.5, 0.36, 0.16, [110, 205, 90], true, {mat: "skin"}); p.curve([[0.47, 0.24], [0.45, 0.14]], [110, 205, 90], 0.025); p.curve([[0.53, 0.24], [0.55, 0.14]], [110, 205, 90], 0.025); p.ball(0.45, 0.13, 0.03, d); p.ball(0.55, 0.13, 0.03, d); p.eyes(0.465, 0.535, 0.34, 0.052); p.smile(0.5, 0.41, 0.025);
  for (const [a, b, w] of [[Math.PI, TAU, 0.022]]) p.curve(range(13).map(i => [0.5 + 0.23 * Math.cos(mix(a, b, i / 12)), 0.48 + 0.42 * Math.sin(mix(a, b, i / 12))]), [190, 232, 255], w, w, {mat: "glass", shadow: 0, glow: 0.3}); p.curve([[0.33, 0.36], [0.36, 0.22], [0.42, 0.13]], WHITE, 0.03, 0.012, {mat: "glass", shadow: 0, glow: 0.8});
  p.oval(0.5, 0.6, 0.485, 0.19, c); p.oval(0.5, 0.53, 0.33, 0.09, shade(c, 1.25)); p.oval(0.5, 0.505, 0.24, 0.05, [190, 196, 208], true, {shadow: 0.01}); p.oval(0.5, 0.72, 0.2, 0.06, shade(c, 0.6));
  for (const i of range(7)) { const s = (i - 3) / 3; p.ball(0.5 + s * 0.41, 0.655 - 0.065 * s * s, 0.055, [70, 74, 90]); p.ball(0.5 + s * 0.41, 0.65 - 0.065 * s * s, 0.04, d, true, {mat: "glass", glow: 0.8}); }
});

prop("robot", 0.75, P_ANY, (p, c, d) => {
  const steel = [168, 174, 188]; p.line(0.5, 0.15, 0.5, 0.06, steel, 0.03); p.ball(0.5, 0.045, 0.055, d, true, {mat: "glass", glow: 0.8});
  for (const s of [-1, 1]) { const m = x => 0.5 + s * x; for (const i of range(4)) p.ball(m(0.33 + i * 0.028), 0.5 + i * 0.045, 0.052, steel); p.ball(m(0.42), 0.69, 0.075, c); p.curve([[m(0.39), 0.73], [m(0.37), 0.79], [m(0.41), 0.82]], steel, 0.045, 0.03); p.curve([[m(0.45), 0.73], [m(0.475), 0.79], [m(0.44), 0.82]], steel, 0.045, 0.03);
    for (const i of range(3)) p.rect(m(0.15) - 0.05, 0.8 + i * 0.04, 0.1, 0.04, steel, 0.02); p.rect(m(0.16) - 0.105, 0.91, 0.21, 0.08, c, 0.05); p.rect(m(0.3) - 0.03, 0.22, 0.06, 0.12, steel, 0.02); }
  p.rect(0.42, 0.41, 0.16, 0.05, steel, 0.02); p.rect(0.19, 0.44, 0.62, 0.38, c, 0.09); p.rect(0.21, 0.12, 0.58, 0.31, c, 0.12); p.rect(0.26, 0.165, 0.48, 0.225, [34, 40, 58], 0.08, true, {mat: "glass"});
  for (const x of [0.38, 0.62]) { p.ball(x, 0.255, 0.075, [70, 220, 255], true, {mat: "glow", glow: 1.2, soft: 9, shadow: 0}); p.ball(x, 0.255, 0.045, [225, 255, 255], true, {mat: "glow", glow: 1.4, soft: 3, shadow: 0}); } p.curve([[0.41, 0.34], [0.5, 0.365], [0.59, 0.34]], [110, 235, 255], 0.024, 0.024, {mat: "glow", glow: 1.2, shadow: 0});
  p.rect(0.31, 0.5, 0.38, 0.2, [214, 218, 228], 0.03); for (const [i, col] of [RED, GOLD, GREEN].entries()) p.ball(0.39 + i * 0.11, 0.57, 0.04, col, true, {mat: "glass", glow: 0.7}); for (const i of range(3)) p.line(0.36, 0.635 + i * 0.022, 0.64, 0.635 + i * 0.022, [90, 94, 108], 0.01, {shadow: 0}); for (const [x, y] of [[0.235, 0.485], [0.765, 0.485], [0.235, 0.775], [0.765, 0.775]]) p.ball(x, y, 0.017, steel);
});

prop("snowman", 0.7, P_ANY, (p, c, d) => {
  for (const s of [-1, 1]) { p.curve([[0.5 + s * 0.22, 0.56], [0.5 + s * 0.36, 0.5], [0.5 + s * 0.48, 0.4]], BROWN, 0.045, 0.025); p.curve([[0.5 + s * 0.4, 0.47], [0.5 + s * 0.4, 0.4]], BROWN, 0.022, 0.012); p.curve([[0.5 + s * 0.42, 0.45], [0.5 + s * 0.49, 0.47]], BROWN, 0.022, 0.012); }
  p.ball(0.5, 0.8, 0.33, SNOW); p.ball(0.5, 0.57, 0.26, SNOW); p.ball(0.5, 0.33, 0.21, SNOW); p.mat("cloth");
  p.curve([[0.32, 0.42], [0.42, 0.465], [0.58, 0.465], [0.68, 0.42]], c, 0.105, 0.105); for (const i of range(6)) p.line(0.36 + i * 0.056, 0.405 + 0.03 * Math.sin(i / 5 * Math.PI), 0.35 + i * 0.056, 0.475 + 0.02 * Math.sin(i / 5 * Math.PI), shade(c, 1.45), 0.024, {shadow: 0}); p.curve([[0.62, 0.46], [0.66, 0.55], [0.64, 0.66]], c, 0.1, 0.11); for (const y of [0.55, 0.61]) p.line(0.6, y, 0.7, y, shade(c, 1.45), 0.024, {shadow: 0});
  p.oval(0.5, 0.215, 0.29, 0.034, d); p.rect(0.35, 0.03, 0.3, 0.18, d, 0.05); p.rect(0.35, 0.155, 0.3, 0.04, c, 0.01, true, {shadow: 0.01}); p.mat(null); p.eyes(0.42, 0.58, 0.3, 0.042); p.poly([[0.49, 0.325], [0.8, 0.37], [0.49, 0.385]], [255, 130, 40], true, {mat: "sweet", bevel: 0.45}); for (const i of range(5)) p.ball(0.42 + i * 0.04, 0.4 + 0.012 * Math.sin(i / 4 * Math.PI), 0.013, INK, true, {mat: "stone"}); for (const y of [0.56, 0.66, 0.78]) p.ball(0.49, y, 0.034, [40, 40, 48], true, {mat: "stone"});
});

prop("gift", 0.95, P_ANY, (p, c, d) => {
  p.rect(0.1, 0.4, 0.8, 0.58, c, 0.02); for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) if (k !== 2) p.star(0.18 + k * 0.16, 0.54 + r * 0.125 + (k % 2) * 0.04, 0.03, shade(c, 1.45), 5, {shadow: 0, mat: "metal"});
  p.rect(0.42, 0.41, 0.16, 0.56, d, 0.01, true, {mat: "cloth", shadow: 0.02}); p.rect(0.04, 0.28, 0.92, 0.17, c, 0.03); p.rect(0.41, 0.28, 0.18, 0.17, d, 0.01, true, {mat: "cloth", shadow: 0.01}); p.mat("cloth");
  for (const s of [-1, 1]) { p.curve([[0.5, 0.25], [0.5 + s * 0.16, 0.3], [0.5 + s * 0.27, 0.41]], shade(d, 0.85), 0.07, 0.09, {flat: 0.4}); p.curve([[0.5, 0.24], [0.5 + s * 0.14, 0.06], [0.5 + s * 0.31, 0.08], [0.5 + s * 0.29, 0.21], [0.5, 0.25]], d, 0.09, 0.09); } p.ball(0.5, 0.235, 0.075, shade(d, 1.1));
});

prop("ball", 1.0, P_ANY, (p, c, d) => {
  p.ball(0.5, 0.52, 0.46, c); const seg = [WHITE, d, WHITE]; for (const [i, q] of [0.78, 0.5, 0.2].entries()) p.oval(0.52 - i * 0.012, 0.52, 0.45 * q, 0.452, seg[i], false, {mat: "plastic"}); p.oval(0.495, 0.52, 0.03, 0.45, c, false, {mat: "plastic"}); p.ball(0.5, 0.115, 0.065, c, false, {mat: "plastic"}); p.oval(0.31, 0.27, 0.09, 0.06, WHITE, false, {mat: "glow", glow: 0.6, soft: 9});
});

prop("umbrella", 0.95, P_ANY, true, (p, c, d) => {
  p.curve([[0.5, 0.1], [0.53, 0.5], [0.56, 0.86], [0.6, 0.96], [0.68, 0.95], [0.69, 0.87]], BROWN, 0.034, 0.036); p.mat("cloth"); const n = 8, X = i => 0.5 - 0.485 * Math.cos(Math.PI * i / n);
  p.oval(0.5, 0.485, 0.44, 0.05, shade(c, 0.4));
  for (const i of [0, 7, 1, 6, 2, 5, 3, 4]) { const a = X(i), b = X(i + 1), m = (a + b) / 2, arc = (x, t) => [mix(0.5, x, Math.sin(t * Math.PI / 2)), 0.5 - 0.42 * Math.cos(t * Math.PI / 2)]; p.poly(range(9).map(k => arc(a, k / 8)).concat([[m, 0.455]], range(8).map(k => arc(b, 1 - k / 8))), i % 2 ? d : c, true, {bevel: 0.32, shadow: 0.008, dark: 0.4}); }
  p.ball(0.5, 0.075, 0.03, GOLD); p.line(0.5, 0.06, 0.5, 0.015, GOLD, 0.016);
});

prop("bucket", 0.95, P_ANY, true, (p, c, d) => {
  p.curve([[0.13, 0.42], [0.18, 0.2], [0.35, 0.07], [0.65, 0.07], [0.82, 0.2], [0.87, 0.42]], [190, 194, 204], 0.035, 0.035, {mat: "metal"}); p.rect(0.4, 0.045, 0.2, 0.05, d, 0.03); p.oval(0.5, 0.41, 0.38, 0.07, shade(c, 0.4)); p.oval(0.5, 0.4, 0.33, 0.075, [232, 200, 130], true, {mat: "wall"});
  p.poly([[0.12, 0.42], [0.3, 0.465], [0.5, 0.48], [0.7, 0.465], [0.88, 0.42], [0.76, 0.93], [0.64, 0.97], [0.36, 0.97], [0.24, 0.93]], c, true, {bevel: 0.42}); p.curve([[0.1, 0.41], [0.3, 0.47], [0.5, 0.485], [0.7, 0.47], [0.9, 0.41]], d, 0.075, 0.075); p.curve([[0.24, 0.87], [0.5, 0.92], [0.76, 0.87]], d, 0.035, 0.035, {shadow: 0.01}); p.star(0.5, 0.7, 0.14, GOLD);
});

prop("apple", 0.95, [[215, 30, 36], [130, 196, 40], [250, 150, 30]], true, (p, c, d) => {
  const side = [[0.5, 0.29], [0.62, 0.22], [0.8, 0.24], [0.93, 0.4], [0.94, 0.58], [0.87, 0.79], [0.74, 0.93], [0.61, 0.965], [0.5, 0.935]]; p.poly(side.concat(side.slice(1, -1).reverse().map(([x, y]) => [1 - x, y])), c, true, {bevel: 0.5}); p.oval(0.5, 0.3, 0.13, 0.045, shade(c, 0.42), false, {soft: 8});
  const rng = new PyRandom(3); for (let i = 0; i < 60; i++) p.ball(rng.uniform(0.14, 0.86), rng.uniform(0.36, 0.88), 0.006, shade(c, 1.6), false); p.curve([[0.5, 0.32], [0.51, 0.18], [0.57, 0.05]], BROWN, 0.034, 0.05); p.leaf(p.X(0.73), p.Y(0.15), p.u * 0.2, p.flip ? Math.PI + 0.25 : -0.25, [72, 158, 52], 0, -0.1, 0.42); p.oval(0.28, 0.42, 0.06, 0.09, WHITE, false, {mat: "glow", glow: 0.35, soft: 14});
});

prop("mug", 1.1, P_ANY, true, (p, c, d) => {
  for (const [x, k] of [[0.3, 0], [0.45, 1], [0.6, 2]]) p.curve([[x, 0.27], [x + 0.04, 0.2], [x - 0.03, 0.12], [x + 0.02, 0.03]], [235, 240, 248], 0.05, 0.02, {mat: "cloud", soft: 9, shadow: 0});
  p.curve([[0.74, 0.48], [0.9, 0.46], [0.96, 0.62], [0.88, 0.79], [0.73, 0.8]], c, 0.085, 0.085); p.poly([[0.11, 0.35], [0.3, 0.385], [0.45, 0.39], [0.6, 0.385], [0.79, 0.35], [0.77, 0.87], [0.7, 0.955], [0.45, 0.975], [0.2, 0.955], [0.13, 0.87]], c, true, {bevel: 0.45});
  p.oval(0.45, 0.35, 0.345, 0.075, shade(c, 1.3)); p.oval(0.45, 0.352, 0.3, 0.055, [84, 46, 26], true, {mat: "glass", shadow: 0}); p.oval(0.42, 0.35, 0.14, 0.02, [170, 112, 68], false, {soft: 4}); p.star(0.44, 0.66, 0.16, d, 5, {shadow: 0.015});
});

prop("pot", 1.25, P_ANY, (p, c, d) => {
  for (const s of [-1, 1]) p.curve([[0.5 + s * 0.38, 0.5], [0.5 + s * 0.48, 0.48], [0.5 + s * 0.48, 0.6], [0.5 + s * 0.38, 0.6]], [46, 46, 56], 0.055, 0.055, {mat: "rubber"});
  p.poly([[0.1, 0.36], [0.3, 0.4], [0.7, 0.4], [0.9, 0.36], [0.89, 0.84], [0.82, 0.95], [0.5, 0.975], [0.18, 0.95], [0.11, 0.84]], c, true, {bevel: 0.45, mat: "paint"}); p.curve([[0.11, 0.7], [0.5, 0.76], [0.89, 0.7]], d, 0.07, 0.07, {shadow: 0.01, mat: "paint"});
  p.oval(0.5, 0.37, 0.43, 0.085, [196, 200, 210]); p.oval(0.5, 0.31, 0.38, 0.13, shade(c, 1.12), true, {mat: "paint"}); p.line(0.5, 0.2, 0.5, 0.14, [196, 200, 210], 0.05); p.ball(0.5, 0.11, 0.085, [46, 46, 56], true, {mat: "plastic"});
});

prop("kettle", 1.15, P_ANY, true, (p, c, d) => {
  p.curve([[0.2, 0.5], [0.18, 0.22], [0.36, 0.06], [0.6, 0.06], [0.76, 0.22], [0.74, 0.48]], [196, 200, 210], 0.035, 0.035); p.curve([[0.27, 0.14], [0.38, 0.065], [0.58, 0.065], [0.69, 0.14]], [40, 40, 50], 0.075, 0.075, {mat: "rubber"});
  p.curve([[0.74, 0.7], [0.88, 0.6], [0.92, 0.42], [0.985, 0.36]], c, 0.16, 0.06, {mat: "paint"}); p.poly([[0.32, 0.4], [0.62, 0.4], [0.78, 0.55], [0.86, 0.78], [0.82, 0.93], [0.7, 0.97], [0.24, 0.97], [0.12, 0.93], [0.08, 0.78], [0.16, 0.55]], c, true, {bevel: 0.46, mat: "paint"}); p.curve([[0.1, 0.87], [0.47, 0.92], [0.84, 0.87]], [196, 200, 210], 0.04, 0.04, {shadow: 0.01});
  p.oval(0.47, 0.4, 0.17, 0.055, [196, 200, 210]); p.oval(0.47, 0.375, 0.13, 0.05, shade(c, 1.15), true, {mat: "paint"}); p.ball(0.47, 0.305, 0.055, d, true, {mat: "plastic"}); p.mat("paint"); for (const i of range(6)) p.ball(0.46 + 0.075 * Math.cos(i * TAU / 6), 0.69 + 0.085 * Math.sin(i * TAU / 6), 0.05, d, true, {shadow: 0.01}); p.ball(0.46, 0.69, 0.042, GOLD, true, {shadow: 0.01});
});

prop("teddy", 0.82, [[180, 120, 70], [235, 190, 120], [230, 130, 160], [120, 150, 220]], (p, c, d) => {
  for (const x of [0.28, 0.72]) {
    p.ball(x, 0.12, 0.13, c);
    p.ball(x, 0.12, 0.06, shade(c, 1.4));
    p.ball(x - (x < 0.5 ? 0.08 : -0.08), 0.62, 0.13, c);
    p.ball(x, 0.89, 0.14, c);
  }
  p.oval(0.5, 0.68, 0.27, 0.25, c);
  p.ball(0.5, 0.3, 0.3, c);
  p.oval(0.5, 0.39, 0.15, 0.09, shade(c, 1.5));
  p.eyes(0.4, 0.6, 0.25, 0.04);
  p.ball(0.5, 0.36, 0.045, INK);
  p.poly([[0.36, 0.52], [0.5, 0.57], [0.36, 0.63]], RED);
  p.poly([[0.64, 0.52], [0.5, 0.57], [0.64, 0.63]], RED);
});

prop("blocks", 1.0, P_ANY, true, (p, c, d) => {
  p.rect(0.04, 0.54, 0.44, 0.44, c, 0.05);
  p.rect(0.52, 0.54, 0.44, 0.44, d, 0.05);
  p.rect(0.24, 0.08, 0.44, 0.44, shade(c, 1.35), 0.05);
  p.star(0.26, 0.76, 0.13, GOLD);
  p.ball(0.74, 0.76, 0.12, SNOW);
  p.poly([[0.46, 0.18], [0.59, 0.42], [0.33, 0.42]], d);
});

prop("books", 1.2, P_ANY, true, (p, c, d) => {
  p.rect(0.05, 0.72, 0.9, 0.25, c, 0.04);
  p.rect(0.12, 0.47, 0.72, 0.25, d, 0.04);
  p.rect(0.2, 0.22, 0.66, 0.25, shade(c, 1.3), 0.04);
  for (const [x, y] of [[0.18, 0.845], [0.24, 0.595], [0.32, 0.345]]) {
    p.rect(x, y - 0.045, 0.3, 0.09, SNOW, 0.02, false);
  }
});

prop("clock", 0.95, P_ANY, (p, c, d) => {
  for (const x of [0.2, 0.8]) {
    p.ball(x, 0.16, 0.14, d);
  }
  p.line(0.28, 0.84, 0.18, 0.97, INK, 0.05);
  p.line(0.72, 0.84, 0.82, 0.97, INK, 0.05);
  p.ball(0.5, 0.54, 0.42, c);
  p.ball(0.5, 0.54, 0.32, SNOW, false);
  for (const i of range(12)) {
    const a = i * Math.PI / 6;
    p.ball(0.5 + 0.26 * Math.cos(a), 0.54 + 0.26 * Math.sin(a), 0.018, INK, false);
  }
  p.line(0.5, 0.54, 0.5, 0.34, INK, 0.035);
  p.line(0.5, 0.54, 0.66, 0.6, RED, 0.035);
});

prop("fence", 1.6, [[210, 160, 100], [240, 240, 250], [190, 110, 80]], (p, c, d) => {
  p.rect(0.02, 0.48, 0.96, 0.1, c);
  p.rect(0.02, 0.74, 0.96, 0.1, c);
  for (const i of range(5)) {
    const x = 0.05 + i * 0.195;
    p.poly([[x, 0.97], [x, 0.3], [x + 0.06, 0.17], [x + 0.12, 0.3], [x + 0.12, 0.97]], c);
  }
});

prop("barn", 1.05, [[190, 40, 36], [50, 104, 160], [66, 132, 76]], (p, c, d) => {
  p.poly([[0.1, 0.97], [0.1, 0.42], [0.25, 0.2], [0.5, 0.07], [0.75, 0.2], [0.9, 0.42], [0.9, 0.97]], c, true, {bevel: 0.03}); for (let x = 0.15; x < 0.9; x += 0.055) p.line(x, x < 0.25 || x > 0.75 ? 0.46 : 0.3 - 0.1 * (1 - Math.abs(x - 0.5) * 3), x, 0.96, shade(c, 0.55), 0.007, {shadow: 0});
  for (const s of [-1, 1]) { p.curve([[0.5 + s * 0.47, 0.5], [0.5 + s * 0.4, 0.38]], [92, 88, 96], 0.05); p.line(0.5 + s * 0.46, 0.48, 0.5 + s * 0.26, 0.18, [92, 88, 96], 0.055, {mat: "stone"}); p.line(0.5 + s * 0.26, 0.18, 0.5, 0.045, [92, 88, 96], 0.055, {mat: "stone"}); }
  p.rect(0.28, 0.54, 0.44, 0.44, SNOW, 0.01, true, {mat: "paint"}); p.rect(0.3, 0.56, 0.4, 0.42, shade(c, 0.75), 0.01); for (const q of [0.3, 0.5]) { p.line(q + 0.015, 0.58, q + 0.185, 0.96, SNOW, 0.022, {mat: "paint"}); p.line(q + 0.185, 0.58, q + 0.015, 0.96, SNOW, 0.022, {mat: "paint"}); } p.line(0.5, 0.56, 0.5, 0.97, SNOW, 0.026, {mat: "paint"});
  p.rect(0.385, 0.25, 0.23, 0.2, SNOW, 0.01, true, {mat: "paint"}); p.rect(0.405, 0.27, 0.19, 0.16, [70, 44, 28], 0.01, true, {shadow: 0}); const rng = new PyRandom(5); for (let i = 0; i < 40; i++) { const x = rng.uniform(0.42, 0.58), y = rng.uniform(0.35, 0.43); p.line(x, y, x + rng.uniform(-0.04, 0.04), y + rng.uniform(-0.03, 0.02), [236, 196, 90], 0.01, {mat: "cloth", shadow: 0.006}); }
});

prop("flag", 0.8, P_ANY, true, (p, c, d) => {
  p.oval(0.16, 0.955, 0.13, 0.03, [130, 126, 132], true, {mat: "stone"}); p.line(0.16, 0.06, 0.16, 0.95, [204, 208, 218], 0.05, {mat: "metal"}); p.ball(0.16, 0.045, 0.05, GOLD);
  const n = 12, wave = i => 0.045 * Math.sin(i / n * 7.2 + 0.3); for (let i = 0; i < n; i++) { const x = 0.2 + i * 0.063, a = wave(i), b = wave(i + 1), s = Math.cos((i + 0.5) / n * 7.2 + 0.3); p.poly([[x, 0.09 + a], [x + 0.066, 0.09 + b], [x + 0.066, 0.48 + b], [x, 0.48 + a]], shade(c, 1 + 0.24 * s), true, {bevel: 0.02, shadow: 0}); }
  p.star(0.57, 0.29, 0.17, d, 5, {mat: "cloth", shadow: 0.012, bevel: 0.1});
});

prop("lamp", 0.55, [[255, 206, 80], [110, 210, 255], [255, 130, 190]], (p, c, d) => {
  const iron = [58, 64, 84]; p.halo(0.5, 0.23, 0.62, shade(c, 1.2), 1); p.rect(0.28, 0.92, 0.44, 0.07, iron, 0.03); p.rect(0.35, 0.86, 0.3, 0.07, iron, 0.03); p.line(0.5, 0.36, 0.5, 0.88, iron, 0.13); for (const y of [0.44, 0.66, 0.8]) p.oval(0.5, y, 0.11, 0.016, shade(iron, 1.3));
  p.poly([[0.28, 0.12], [0.72, 0.12], [0.63, 0.34], [0.37, 0.34]], c, true, {mat: "glass", glow: 0.9, bevel: 0.3}); p.ball(0.5, 0.23, 0.12, [255, 252, 230], true, {mat: "glow", glow: 1.6, soft: 10, shadow: 0}); p.line(0.42, 0.12, 0.45, 0.34, iron, 0.025); p.line(0.58, 0.12, 0.55, 0.34, iron, 0.025); p.rect(0.33, 0.33, 0.34, 0.035, iron, 0.02); p.poly([[0.2, 0.13], [0.38, 0.05], [0.62, 0.05], [0.8, 0.13]], iron, true, {bevel: 0.4}); p.ball(0.5, 0.035, 0.05, iron);
});

prop("icecream", 0.6, [[255, 130, 170], [130, 220, 180], [120, 74, 48], [255, 215, 110]], (p, c, d) => {
  p.poly([[0.2, 0.52], [0.8, 0.52], [0.53, 0.985], [0.47, 0.985]], [222, 160, 84], true, {mat: "wood", bevel: 0.4}); for (const i of range(5)) { const t = i * 0.16; p.line(0.22 + t * 0.2, 0.55 + t * 0.55, 0.76 - t * 0.62, 0.62 + t * 0.62 > 0.95 ? 0.95 : 0.62 + t * 0.62, [160, 98, 44], 0.022, {shadow: 0}); p.line(0.78 - t * 0.2, 0.55 + t * 0.55, 0.24 + t * 0.62, 0.62 + t * 0.62 > 0.95 ? 0.95 : 0.62 + t * 0.62, [160, 98, 44], 0.022, {shadow: 0}); }
  const scoop = (y, r, col) => { p.ball(0.5, y, r, col); for (const i of range(9)) { const s = (i - 4) / 4; p.ball(0.5 + s * r * 0.95, y + 0.11 * r / 0.3 - 0.02 * s * s + (i % 2) * 0.012, r * 0.26, shade(col, 1.02), true, {shadow: 0.015}); } }; scoop(0.41, 0.36, c); scoop(0.2, 0.29, d);
  const rng = new PyRandom(12); for (let i = 0; i < 20; i++) { const a = rng.uniform(Math.PI, TAU), r = rng.uniform(0.06, 0.24), x = 0.5 + Math.cos(a) * r, y = 0.21 + Math.sin(a) * r * 0.55, q = rng.uniform(0, 3); p.line(x, y, x + 0.04 * Math.cos(q), y + 0.024 * Math.sin(q), rng.choice(P_ANY), 0.024, {mat: "plastic", shadow: 0.01}); } p.ball(0.5, 0.055, 0.085, [214, 20, 40], true, {mat: "glass"}); p.curve([[0.5, 0.04], [0.55, 0.01], [0.62, 0.005]], [90, 130, 50], 0.02, 0.014);
});

prop("cupcake", 0.95, P_ANY, (p, c, d) => {
  p.poly([[0.15, 0.56], [0.85, 0.56], [0.74, 0.95], [0.6, 0.98], [0.4, 0.98], [0.26, 0.95]], d, true, {mat: "cloth", bevel: 0.4}); for (const i of range(11)) { const s = (i - 5) / 5; p.line(0.5 + s * 0.33, 0.6, 0.5 + s * 0.235, 0.95, shade(d, i % 2 ? 0.6 : 1.4), 0.024, {shadow: 0}); } p.oval(0.5, 0.57, 0.37, 0.08, [196, 136, 74], true, {mat: "wall"});
  for (const [y, r, n] of [[0.53, 0.33, 9], [0.42, 0.27, 8], [0.31, 0.2, 7], [0.21, 0.12, 5]]) { p.oval(0.5, y, r * 1.05, 0.085, c, true, {mat: "sweet"}); for (const i of range(n)) { const s = (i - (n - 1) / 2) / ((n - 1) / 2); p.curve([[0.5 + s * r + 0.03, y - 0.05], [0.5 + s * r * 1.08, y + 0.01], [0.5 + s * r * 1.02 - 0.03, y + 0.055 - 0.03 * s * s]], shade(c, 1 + 0.12 * (i % 2)), 0.075, 0.055, {mat: "sweet", shadow: 0.02, dark: 0.4}); } }
  const rng = new PyRandom(31); for (let i = 0; i < 26; i++) { const y = rng.uniform(0.2, 0.55), h = 0.1 + (y - 0.2) * 0.75, x = 0.5 + rng.uniform(-h, h), a = rng.uniform(0, 3); p.line(x, y, x + 0.03 * Math.cos(a), y + 0.03 * Math.sin(a), rng.choice(P_ANY), 0.02, {mat: "plastic", shadow: 0.01}); } p.ball(0.5, 0.115, 0.085, [214, 20, 40], true, {mat: "glass"}); p.curve([[0.5, 0.05], [0.53, 0.02], [0.6, 0.008]], [90, 130, 50], 0.018, 0.012);
});

prop("crown", 1.3, [[255, 190, 40], [200, 205, 220], [240, 140, 90]], (p, c, d) => {
  p.oval(0.5, 0.78, 0.42, 0.08, shade(c, 0.45)); p.poly([[0.07, 0.86], [0.03, 0.26], [0.17, 0.42], [0.28, 0.56], [0.4, 0.34], [0.5, 0.1], [0.6, 0.34], [0.72, 0.56], [0.83, 0.42], [0.97, 0.26], [0.93, 0.86], [0.5, 0.94]], c, true, {bevel: 0.09, sharp: true}); p.curve([[0.08, 0.72], [0.5, 0.79], [0.92, 0.72]], shade(c, 1.1), 0.05, 0.05); p.curve([[0.08, 0.89], [0.5, 0.965], [0.92, 0.89]], shade(c, 1.1), 0.06, 0.06);
  for (const [x, col] of [[0.2, BLUE], [0.35, GREEN], [0.5, RED], [0.65, GREEN], [0.8, BLUE]]) { const y = 0.85 - 0.06 * ((x - 0.5) / 0.42) ** 2 + 0.01; p.oval(x, y, 0.045, 0.055, shade(c, 0.8)); p.oval(x, y, 0.035, 0.045, col, true, {mat: "glass", glow: 0.25}); }
  p.poly([[0.5, 0.34], [0.55, 0.5], [0.5, 0.64], [0.45, 0.5]], d, true, {mat: "glass", bevel: 0.45, glow: 0.25}); for (const [x, y] of [[0.045, 0.23], [0.5, 0.08], [0.955, 0.23]]) p.ball(x, y, 0.058, d, true, {mat: "glass", glow: 0.15});
});

prop("duck", 1.15, [[255, 200, 40], [246, 244, 238], [120, 180, 80]], true, (p, c, d) => {
  p.line(0.38, 0.86, 0.38, 0.96, ORANGE, 0.03); p.line(0.52, 0.86, 0.52, 0.96, ORANGE, 0.03); for (const x of [0.4, 0.54]) p.oval(x, 0.965, 0.065, 0.022, ORANGE, true, {mat: "skin"}); for (const i of range(4)) p.curve([[0.2, 0.66], [0.09, 0.56 - i * 0.035], [0.02 + i * 0.03, 0.44 - i * 0.02]], shade(c, 0.86 + i * 0.05), 0.1, 0.045);
  p.oval(0.44, 0.7, 0.37, 0.23, c); p.curve([[0.6, 0.66], [0.66, 0.5], [0.68, 0.36]], c, 0.26, 0.22, {shadow: 0}); p.ball(0.68, 0.27, 0.225, c, true, {shadow: 0.02}); for (const i of range(7)) p.curve([[0.56 - i * 0.03, 0.62 + i * 0.008], [0.4 - i * 0.01, 0.72 + i * 0.016], [0.18 + i * 0.025, 0.62 + i * 0.033]], shade(c, 0.74 + i * 0.05), 0.11, 0.04);
  p.poly([[0.83, 0.23], [0.93, 0.27], [0.995, 0.32], [0.93, 0.35], [0.82, 0.34]], ORANGE, true, {mat: "plastic", bevel: 0.4}); p.curve([[0.83, 0.32], [0.9, 0.325], [0.975, 0.325]], shade(ORANGE, 0.6), 0.012, 0.01, {shadow: 0}); p.eyes(0.74, 0.74, 0.21, 0.05); p.curve([[0.66, 0.06], [0.63, 0.02], [0.58, 0.03]], c, 0.035, 0.012);
});

function _body(p, c, belly, tail) {           // small sitting body; the face is then drawn in the upper part
  const s = shade(c, 0.92);
  if (tail === "long") p.curve([[0.7, 0.9], [0.9, 0.88], [0.95, 0.72], [0.88, 0.62]], c, 0.09, 0.05);
  if (tail === "tuft") { p.curve([[0.7, 0.9], [0.88, 0.88], [0.93, 0.74]], s, 0.05, 0.035); p.ball(0.93, 0.7, 0.05, shade(c, 0.5)); }
  if (tail === "curl") p.curve([[0.74, 0.84], [0.84, 0.8], [0.84, 0.88], [0.78, 0.86], [0.86, 0.78]], s, 0.035, 0.03);
  p.oval(0.5, 0.76, 0.27, 0.215, c); p.oval(0.5, 0.79, 0.16, 0.15, belly, true, {shadow: 0, soft: p.u * 0.06});
  for (const q of [-1, 1]) { p.oval(0.5 + q * 0.24, 0.9, 0.15, 0.085, s); p.curve([[0.5 + q * 0.2, 0.66], [0.5 + q * 0.17, 0.8], [0.5 + q * 0.13, 0.92]], c, 0.15, 0.12); p.oval(0.5 + q * 0.13, 0.94, 0.09, 0.045, belly); for (const t of [-0.035, 0, 0.035]) p.line(0.5 + q * 0.13 + t, 0.935, 0.5 + q * 0.13 + t, 0.965, shade(belly, 0.55), 0.01, {shadow: 0}); }
  p.sub(0.5 - 0.31 / 0.8, 0.0, 0.62 / 0.8, 0.66);
}

function _face(p, c, ears, muzzle) {
  for (const x of [0.2, 0.8]) {
    const s = x < 0.5 ? -1 : 1;
    if (ears === "round") { p.ball(x, 0.24, 0.17, c); p.ball(x, 0.25, 0.1, muzzle, true, {mat: "skin", shadow: 0.02}); }
    else if (ears === "point") { p.poly([[x - 0.14, 0.4], [x + s * 0.02 - 0.05, 0.14], [x + s * 0.03, 0.04], [x + s * 0.02 + 0.05, 0.14], [x + 0.14, 0.36]], c, true, {bevel: 0.3}); p.poly([[x - 0.07, 0.34], [x + s * 0.025, 0.12], [x + 0.07, 0.32]], [240, 160, 165], true, {mat: "skin", bevel: 0.3, shadow: 0.01}); }
    else if (ears === "flap") { p.oval(x < 0.5 ? 0.13 : 0.87, 0.46, 0.125, 0.2, shade(c, 0.85)); p.oval(x < 0.5 ? 0.14 : 0.86, 0.48, 0.075, 0.13, [240, 170, 170], true, {mat: "skin", shadow: 0.02}); }
  }
  p.ball(0.5, 0.56, 0.37, c); p.oval(0.32, 0.66, 0.12, 0.1, c, true, {shadow: 0, tone: 1.08}); p.oval(0.68, 0.66, 0.12, 0.1, c, true, {shadow: 0, tone: 1.08});
  p.oval(0.43, 0.71, 0.13, 0.12, muzzle, true, {shadow: 0.03}); p.oval(0.57, 0.71, 0.13, 0.12, muzzle, true, {shadow: 0.03}); p.oval(0.5, 0.8, 0.1, 0.07, muzzle, true, {shadow: 0.015});
  p.eyes(0.36, 0.64, 0.48, 0.07);
}

prop("lion", 0.8, [[214, 100, 24], [150, 66, 26], [206, 52, 40]], (p, c, d) => {
  _body(p, [226, 164, 74], [250, 226, 186], "tuft");
  p.mat("fur"); for (const [n, r, w] of [[26, 0.44, 0.13], [22, 0.38, 0.14], [18, 0.31, 0.14]]) for (const i of range(n)) { const a = i * TAU / n + r * 7, x = Math.cos(a), y = Math.sin(a); p.curve([[0.5 + x * 0.2, 0.52 + y * 0.2], [0.5 + x * r * 0.75, 0.52 + y * r * 0.75], [0.5 + x * r + y * 0.035, 0.52 + y * r - x * 0.035]], shade(c, (0.72 + (0.44 - r) * 2.4) * (0.92 + 0.16 * (i % 3) / 2)), w * 1.5, 0.05, {shadow: 0.03, dark: 0.4}); }
  p.mat(null); for (const x of [0.24, 0.76]) { p.ball(x, 0.28, 0.09, [226, 164, 74]); p.ball(x, 0.285, 0.05, [150, 90, 60], true, {mat: "skin", shadow: 0.02}); }
  _face(p, [236, 176, 84], "none", [252, 230, 196]); p.poly([[0.435, 0.6], [0.565, 0.6], [0.53, 0.67], [0.5, 0.685], [0.47, 0.67]], [92, 44, 40], true, {mat: "skin", bevel: 0.4}); p.curve([[0.5, 0.68], [0.5, 0.74]], [80, 36, 34], 0.016, 0.016, {shadow: 0}); p.smile(0.5, 0.735, 0.09); for (const s of [-1, 1]) for (const [x, y] of [[0.1, 0.7], [0.14, 0.73], [0.09, 0.75]]) p.ball(0.5 + s * x, y, 0.009, [110, 70, 50], false);
});

prop("cow", 0.8, [[244, 242, 240], [170, 110, 70], [236, 206, 160]], (p, c, d) => {
  _body(p, c, [250, 236, 226], "tuft");
  for (const s of [-1, 1]) p.curve([[0.5 + s * 0.17, 0.27], [0.5 + s * 0.27, 0.18], [0.5 + s * 0.27, 0.05]], [226, 206, 164], 0.085, 0.025, {mat: "wood"}); _face(p, c, "flap", [246, 178, 178]); p.oval(0.68, 0.42, 0.17, 0.2, [58, 46, 46], false, {soft: 5, mat: "fur"}); p.oval(0.42, 0.28, 0.1, 0.08, [58, 46, 46], false, {soft: 5, mat: "fur"}); p.oval(0.5, 0.75, 0.25, 0.14, [240, 170, 170], true, {mat: "skin"}); p.oval(0.41, 0.72, 0.034, 0.045, [110, 50, 60], false, {soft: 3}); p.oval(0.59, 0.72, 0.034, 0.045, [110, 50, 60], false, {soft: 3}); p.smile(0.5, 0.8, 0.09); p.eyes(0.36, 0.64, 0.46, 0.07);
});

prop("pig", 0.8, [[246, 160, 166], [220, 120, 136], [244, 184, 146]], (p, c, d) => {
  _body(p, c, shade(c, 1.2), "curl");
  _face(p, c, "point", shade(c, 0.98)); p.ball(0.24, 0.68, 0.07, [240, 110, 120], false, {soft: 18}); p.ball(0.76, 0.68, 0.07, [240, 110, 120], false, {soft: 18}); p.oval(0.5, 0.66, 0.16, 0.115, shade(c, 0.92)); p.oval(0.5, 0.655, 0.13, 0.09, shade(c, 1.12), true, {shadow: 0}); for (const x of [0.445, 0.555]) p.oval(x, 0.66, 0.028, 0.042, shade(c, 0.36), false, {soft: 3}); p.smile(0.5, 0.81, 0.08);
});

prop("cat", 0.8, [[232, 130, 46], [138, 138, 152], [66, 58, 70], [226, 190, 142]], (p, c, d) => {
  _body(p, c, [250, 244, 238], "long");
  _face(p, c, "point", [250, 244, 238]); const s = shade(c, 0.5); for (const [x, y0, y1] of [[0.5, 0.22, 0.36], [0.42, 0.24, 0.35], [0.58, 0.24, 0.35]]) p.curve([[x, y0], [x, y1]], s, 0.04, 0.015, {decal: true, shadow: 0, soft: 3, mat: "fur"}); for (const q of [-1, 1]) for (const y of [0.56, 0.63]) p.curve([[0.5 + q * 0.355, y], [0.5 + q * 0.25, y + 0.01]], s, 0.035, 0.012, {decal: true, shadow: 0, soft: 3, mat: "fur"});
  p.poly([[0.46, 0.635], [0.54, 0.635], [0.5, 0.685]], [236, 120, 136], true, {mat: "skin", bevel: 0.45}); p.curve([[0.5, 0.68], [0.5, 0.73]], [80, 40, 44], 0.014, 0.014, {shadow: 0}); p.smile(0.44, 0.73, 0.06); p.smile(0.56, 0.73, 0.06); for (const q of [-1, 1]) for (const [y, e] of [[0.7, 0.65], [0.73, 0.73], [0.76, 0.81]]) p.curve([[0.5 + q * 0.13, y], [0.5 + q * 0.3, (y + e) / 2 - 0.01], [0.5 + q * 0.48, e]], [252, 250, 246], 0.011, 0.006, {mat: "plastic", shadow: 0.01});
});

prop("monkey", 0.8, [[128, 78, 46], [88, 58, 46], [170, 104, 54]], (p, c, d) => {
  _body(p, c, [232, 190, 150], "long");
  for (const x of [0.12, 0.88]) { p.ball(x, 0.52, 0.12, c); p.ball(x, 0.525, 0.075, [232, 184, 142], true, {mat: "skin", shadow: 0.02}); } p.ball(0.5, 0.5, 0.39, c); for (const i of range(5)) p.curve([[0.5, 0.18], [0.44 + i * 0.03, 0.1], [0.4 + i * 0.05, 0.05]], shade(c, 0.8 + i * 0.06), 0.06, 0.02); p.mat("skin"); const skin = [236, 190, 146];
  p.oval(0.39, 0.46, 0.15, 0.17, skin, true, {shadow: 0.02}); p.oval(0.61, 0.46, 0.15, 0.17, skin, true, {shadow: 0.02}); p.oval(0.5, 0.7, 0.27, 0.2, skin, true, {shadow: 0.02}); p.oval(0.5, 0.52, 0.12, 0.12, skin, true, {shadow: 0}); p.mat(null); p.eyes(0.39, 0.61, 0.45, 0.068); for (const x of [0.465, 0.535]) p.oval(x, 0.605, 0.018, 0.014, [90, 48, 38], false, {soft: 2}); p.curve([[0.34, 0.71], [0.42, 0.78], [0.5, 0.795], [0.58, 0.78], [0.66, 0.71]], [110, 46, 44], 0.03, 0.03, {shadow: 0.005, mat: "skin"});
});

prop("elephant", 1.2, [[142, 152, 172], [160, 134, 178], [120, 156, 164]], true, (p, c, d) => {
  p.curve([[0.08, 0.46], [0.03, 0.58], [0.05, 0.7]], shade(c, 0.8), 0.035, 0.02); p.ball(0.05, 0.71, 0.03, [70, 60, 64], true, {mat: "fur"}); for (const [x, f] of [[0.3, 0.72], [0.6, 0.72], [0.16, 0.95], [0.48, 0.95]]) { p.curve([[x + 0.02, 0.6], [x, 0.8], [x, 0.9]], shade(c, f), 0.2, 0.17); for (const i of range(3)) p.oval(x - 0.045 + i * 0.045, 0.955, 0.02, 0.02, [236, 226, 210], true, {shadow: 0.01}); }
  p.oval(0.38, 0.5, 0.35, 0.3, c); p.ball(0.7, 0.36, 0.27, c); p.curve([[0.84, 0.4], [0.93, 0.56], [0.91, 0.74], [0.97, 0.8]], c, 0.2, 0.075); for (const i of range(5)) p.curve([[0.875 + i * 0.012, 0.5 + i * 0.055], [0.93, 0.51 + i * 0.055], [0.96 - i * 0.002, 0.5 + i * 0.055]], shade(c, 0.66), 0.01, 0.01, {shadow: 0});
  p.curve([[0.8, 0.52], [0.84, 0.62], [0.89, 0.6]], [250, 244, 226], 0.05, 0.018, {mat: "plastic"}); p.poly([[0.62, 0.16], [0.5, 0.12], [0.4, 0.24], [0.4, 0.46], [0.5, 0.62], [0.6, 0.58], [0.66, 0.4]], shade(c, 1.08), true, {round: true, bevel: 0.3}); p.poly([[0.59, 0.23], [0.5, 0.2], [0.45, 0.3], [0.46, 0.44], [0.52, 0.53], [0.58, 0.48], [0.61, 0.36]], [224, 164, 168], true, {round: true, bevel: 0.35, shadow: 0.01}); p.eyes(0.78, 0.78, 0.31, 0.045);
});

prop("giraffe", 0.65, [[240, 180, 70], [214, 146, 74], [246, 200, 104]], true, (p, c, d) => {
  const spot = [138, 78, 38]; p.curve([[0.08, 0.6], [0.03, 0.72], [0.05, 0.8]], shade(c, 0.8), 0.03, 0.02); for (const [x, f] of [[0.24, 0.72], [0.5, 0.72], [0.15, 0.98], [0.42, 0.98]]) { p.curve([[x + 0.02, 0.66], [x, 0.82], [x, 0.94]], shade(c, f), 0.12, 0.08); p.rect(x - 0.055, 0.945, 0.11, 0.045, [84, 54, 40], 0.02, true, {mat: "rubber"}); }
  p.oval(0.33, 0.64, 0.29, 0.12, c); p.curve([[0.5, 0.64], [0.58, 0.48], [0.64, 0.3], [0.68, 0.16]], c, 0.28, 0.17, {shadow: 0.02}); for (const i of range(9)) p.curve([[0.45 + i * 0.022, 0.56 - i * 0.05], [0.4 + i * 0.024, 0.545 - i * 0.05]], [120, 64, 34], 0.07, 0.03);
  for (const x of [0.67, 0.76]) { p.line(x, 0.1, x - 0.01, 0.03, c, 0.035); p.ball(x - 0.01, 0.025, 0.032, [84, 54, 40]); } p.oval(0.58, 0.115, 0.08, 0.026, c); p.oval(0.76, 0.14, 0.17, 0.07, c); p.oval(0.89, 0.165, 0.1, 0.048, [246, 218, 176], true, {mat: "skin"}); p.oval(0.94, 0.15, 0.015, 0.008, spot, false); p.eyes(0.76, 0.76, 0.115, 0.05);
  for (const [x, y, r] of [[0.16, 0.62, 0.05], [0.27, 0.58, 0.055], [0.38, 0.63, 0.06], [0.25, 0.69, 0.05], [0.47, 0.56, 0.045], [0.5, 0.65, 0.05], [0.56, 0.52, 0.055], [0.63, 0.44, 0.045], [0.6, 0.37, 0.045], [0.67, 0.3, 0.04], [0.65, 0.22, 0.032]]) p.poly(range(6).map(i => [x + r * (0.85 + 0.25 * Math.sin(i * 5 + x * 40)) * Math.cos(i * TAU / 6), y + r * 0.62 * (0.85 + 0.25 * Math.cos(i * 4 + y * 30)) * Math.sin(i * TAU / 6)]), spot, false, {decal: true, shadow: 0, soft: 2, mat: "fur"});
});

prop("penguin", 0.75, [[34, 42, 70], [50, 86, 150], [70, 42, 96]], (p, c, d) => {
  for (const s of [-1, 1]) { p.oval(0.5 + s * 0.16, 0.955, 0.14, 0.036, ORANGE, true, {mat: "skin"}); for (const q of [-0.07, 0, 0.07]) p.oval(0.5 + s * 0.17 + q, 0.97, 0.034, 0.018, shade(ORANGE, 1.1), true, {mat: "skin", shadow: 0.01}); p.curve([[0.5 + s * 0.3, 0.44], [0.5 + s * 0.43, 0.58], [0.5 + s * 0.45, 0.74]], shade(c, 0.9), 0.17, 0.06); }
  p.oval(0.5, 0.58, 0.36, 0.38, c); p.ball(0.5, 0.28, 0.32, c, true, {shadow: 0.02}); p.oval(0.5, 0.66, 0.27, 0.29, [250, 248, 244], true, {shadow: 0.015, dark: 0.3}); p.oval(0.39, 0.3, 0.15, 0.13, [250, 248, 244], true, {shadow: 0}); p.oval(0.61, 0.3, 0.15, 0.13, [250, 248, 244], true, {shadow: 0}); p.oval(0.5, 0.45, 0.17, 0.045, [255, 206, 90], false, {soft: 14, mat: "feather"});
  p.eyes(0.39, 0.61, 0.27, 0.068); p.poly([[0.4, 0.33], [0.6, 0.33], [0.54, 0.395], [0.5, 0.415], [0.46, 0.395]], ORANGE, true, {mat: "plastic", bevel: 0.42});
});


// ============================================================================
// 5. SCENES (deterministic: the same id always yields the same picture)
// ============================================================================
const MATERIAL_OF = Object.fromEntries(("tree leaf|pine leaf|palm leaf|bush leaf|flower petal|mushroom sweet|rock stone|cloud cloud|sun glow|moon stone|star glow|bird feather|butterfly petal|fish skin|jellyfish glass|seaweed leaf|coral wall|starfish skin|crab paint|shell sweet|bubbles glass|boat paint|house wall|castle stone|car paint|bus paint|balloon plastic|kite cloth|rocket paint|planet stone|ufo metal|robot metal|snowman snow|gift paint|ball plastic|umbrella cloth|bucket plastic|apple sweet|mug paint|pot metal|kettle metal|teddy fur|blocks plastic|books cloth|clock paint|fence wood|barn wood|flag cloth|lamp metal|icecream sweet|cupcake sweet|crown metal|duck feather|lion fur|cow fur|pig skin|cat fur|monkey fur|elephant skin|giraffe fur|penguin feather").split("|").map(x => x.split(" ")));
const FLOATERS = new Set("cloud sun moon star bird butterfly fish jellyfish bubbles balloon kite planet ufo".split(" "));
const ROOM = c => CATEGORIES[c][4] === "room", W = IMAGE_W, H = IMAGE_H;

function tinted(cat, variant) { return [1, 2, 3].map(k => CATEGORIES[cat][k].map((v, i) => int(clamp(v * TINTS[variant][i], 0, 255)))); }
function environment(cat, variant) {         // light that falls on every object of a scene
  const style = CATEGORIES[cat][4], [top, bot, gnd] = tinted(cat, variant).map(lin), warm = [[2.6, 2.4, 2.1], [2.8, 2.3, 1.8], [2.2, 2.4, 2.6], [2.6, 2.1, 2.4], [3.0, 2.0, 1.3]][variant];
  const e = {sky: mix3(mix3(top, bot, 0.5), [0.7, 0.75, 0.85], 0.45), ground: gnd.map(v => v * 0.55 + 0.05), light: warm, haze: bot, fog: 0};
  if (style === "water") Object.assign(e, {light: [1.7, 2.3, 2.5], sky: [0.35, 0.75, 0.95], ground: [0.12, 0.25, 0.3], haze: [0.02, 0.22, 0.42], fog: 0.14});
  if (style === "space") Object.assign(e, {light: [2.5, 2.4, 2.7], sky: [0.4, 0.34, 0.75], ground: [0.22, 0.16, 0.34], haze: [0.1, 0.05, 0.25]});
  if (style === "room") Object.assign(e, {light: warm.map((v, i) => v * [1, 0.95, 0.88][i]), sky: mix3(bot, [0.8, 0.76, 0.7], 0.5), ground: gnd.map(v => v * 0.8 + 0.06)});
  return e;
}

const spriteCache = new Map();
function renderObject(o) {
  const key = [o.kind, o.box[2], o.box[3], o.c1, o.c2, o.flip, o.env, o.zone, o.float].join("|");
  let cv = spriteCache.get(key);
  if (cv) return cv;
  const w = o.box[2], h = o.box[3], stands = !o.float, px = Math.max(5, w * 0.05), pt = Math.max(4, h * 0.03), pb = stands ? Math.max(9, h * 0.065) : pt;
  const env = {...environment(int(o.env / 5), o.env % 5)}; if (o.zone === 1) env.fog += 0.05; if (o.float) env.ground = mix3(env.ground, env.sky, 0.6);
  const p = new Pen(w, h, [px, pt, w - 2 * px, h - pt - pb], o.flip, MATERIAL_OF[o.kind]);
  PROPS[o.kind].draw(p, o.c1, o.c2);
  const top = p.finish(env); let g;
  [cv, g] = makeCanvas(w, h, true);
  if (stands) for (const [rx, ry, dx, a] of [[0.49, 0.95, 0.0, 0.42], [0.36, 0.55, -0.02, 0.62]]) {      // contact shadow, fully inside the box
    const cx = w * (0.5 + dx), cy = h - pb, r = w * rx; g.save(); g.translate(cx, cy); g.scale(1, pb * ry / r); const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, `rgba(8,8,22,${a})`); gr.addColorStop(0.55, `rgba(8,8,22,${a * 0.6})`); gr.addColorStop(1, "rgba(8,8,22,0)"); g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore();
  }
  g.drawImage(top, 0, 0);
  if (spriteCache.size > 160) spriteCache.delete(spriteCache.keys().next().value);
  spriteCache.set(key, cv);
  return cv;
}

function* paintPixels(g, fn, y0 = 0, y1 = H) {      // fn(x, y, out) returns linear light; yields so that the loading bar keeps moving
  const out = [0, 0, 0], rows = 60;
  for (let s = y0; s < y1; s += rows) {
    const n = Math.min(rows, y1 - s), img = new ImageData(W, n), d = img.data;
    for (let y = 0, p = 0; y < n; y++) for (let x = 0; x < W; x++, p += 4) { fn(x, y + s, out); d[p] = tone(out[0]); d[p + 1] = tone(out[1]); d[p + 2] = tone(out[2]); d[p + 3] = 255; }
    g.putImageData(img, 0, s); yield (s + n) / H;
  }
}

function* renderBackground(cat, variant, rng) {
  const style = CATEGORIES[cat][4], [top, bot, ground] = tinted(cat, variant), rich = (c, k) => { const l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; return c.map(v => Math.max(0.002, l + (v - l) * k)); }, T = rich(lin(top), 1.6).map(v => v * 0.82), B = rich(lin(bot), 1.35).map(v => v * 0.88), G = rich(lin(ground), 1.12), sun = environment(cat, variant).light, ox = rng.uniform(0, 500), oy = rng.uniform(0, 500);
  const [cv, g] = makeCanvas(W, H, true), snow = cat === 6, SX = 1290, SY = 150;
  const ridge = (y, amp, f, seed) => Float32Array.from({length: W}, (_, x) => y - amp * (tex(SOFT, x * f + ox + seed, seed * 3.1) - 0.35) * 1.6);
  const sky = (x, y, o, cover = 0.57, hz = 700) => {
    const v = Math.min(1, y / hz), t = v ** 0.85; let r = mix(T[0], B[0], t), gg = mix(T[1], B[1], t), b = mix(T[2], B[2], t);
    const dx = (x - SX) / 900, dy = (y - SY) / 700, s = Math.exp(-(dx * dx + dy * dy) * 5) * 0.55; r += sun[0] * s * 0.5; gg += sun[1] * s * 0.46; b += sun[2] * s * 0.36;
    const persp = 1 / (1.25 - v * 0.9), cx = (x - 800) * 0.17 * persp + ox, cy = y * 0.5 * persp + oy, d = tex(SOFT, cx, cy), a = smooth(cover, cover + 0.26, d) * (1 - v * v * 0.55);
    if (a > 0) { const l = clamp(0.72 + (d - tex(SOFT, cx + 7, cy - 10)) * 5.5, 0.35, 1.35), k = a * 0.92; r = mix(r, (0.62 + 0.4 * sun[0] / 2.6) * l + B[0] * 0.18, k); gg = mix(gg, (0.64 + 0.4 * sun[1] / 2.6) * l + B[1] * 0.18, k); b = mix(b, (0.7 + 0.36 * sun[2] / 2.6) * l + B[2] * 0.2, k); }
    o[0] = r; o[1] = gg; o[2] = b;
  };
  const softDot = (x, y, r, c, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, css(c, a)); gr.addColorStop(1, css(c, 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const extra = (kind, x, base, h, fog, c) => {      // small, hazy scenery made from the same models
    const w = h * PROPS[kind].aspect, p = new Pen(Math.ceil(w) + 8, Math.ceil(h) + 8, [4, 4, w, h], false, MATERIAL_OF[kind]); PROPS[kind].draw(p, c, shade(c, 0.9)); g.drawImage(p.finish({...environment(cat, variant), haze: mix3(B, [0.5, 0.55, 0.62], 0.2), fog}), int(x - w / 2), int(base - h));
  };

  if (style === "hills") {
    const r1 = ridge(500, 210, 0.16, 3), r2 = ridge(610, 110, 0.12, 9), r3 = ridge(688, 40, 0.07, 17), rock = snow ? [0.42, 0.5, 0.66] : mix3(G, [0.12, 0.14, 0.18], 0.5);
    yield* paintPixels(g, (x, y, o) => {
      if (y < r1[x]) return sky(x, y, o);
      if (y < r2[x]) {
        const a = tex(SOFT, x * 0.5 + ox, y * 0.62), l = 0.62 + (a - tex(SOFT, x * 0.5 + ox + 5, y * 0.62 + 4)) * 5 + (r1[Math.min(W - 1, x + 14)] - r1[Math.max(0, x - 14)]) * 0.011, cap = smooth(90, 10, y - r1[x] + (a - 0.5) * 120) * (snow ? 1 : 0.55), hz = 0.36 + 0.36 * smooth(r1[x], r2[x], y);
        for (let i = 0; i < 3; i++) o[i] = mix(mix(rock[i], 0.85, cap) * clamp(l, 0.2, 1.5) * sun[i] * 0.42, B[i] * 0.9 + 0.05, hz); return;
      }
      if (y < r3[x]) {
        const n = tex(FINE, x * 0.55, y * 0.9), a = tex(SOFT, x * 0.8 + 40, y * 1.4), hz = 0.3 + 0.25 * smooth(r2[x] + 60, r2[x], y), l = 0.5 + n * 0.75 + (a - 0.5) * 0.7;
        for (let i = 0; i < 3; i++) o[i] = mix((snow ? 0.7 : G[i] * 0.62) * l * sun[i] * 0.4, B[i] * 0.85 + 0.04, hz); return;
      }
      const t = (y - r3[x]) / (H - 690), z = 1 / (t + 0.07), n = tex(FINE, (x - 800) * z * 0.13 + 200, z * 30), m = tex(SOFT, (x - 800) * z * 0.045 + ox, z * 14 + oy), big = tex(SOFT, x * 0.12 + 90, y * 0.3 + 30), cs = 0.62 + 0.62 * smooth(0.3, 0.62, big);
      if (snow) { const l = (0.8 + (m - 0.5) * 0.35 + (n - 0.5) * 0.1) * cs, sp = n > 0.93 ? 0.5 : 0; o[0] = 0.62 * l * sun[0] * 0.44 + sp; o[1] = 0.72 * l * sun[1] * 0.45 + sp; o[2] = 0.9 * l * sun[2] * 0.54 + sp; return; }
      const l = (0.5 + n * 0.55 + (m - 0.5) * 0.9) * cs * 0.52, y2 = smooth(0.45, 0.8, m);
      o[0] = mix(G[0], G[0] * 1.5 + 0.05, y2) * l * sun[0]; o[1] = mix(G[1], G[1] * 1.15, y2) * l * sun[1]; o[2] = G[2] * l * sun[2] * 0.8;
      const hz = 0.32 * smooth(0.16, 0, t); for (let i = 0; i < 3; i++) o[i] = mix(o[i], B[i] * 0.85, hz);
    });
    const kinds = [["palm", "tree", "bush", "tree"], , , ["tree", "bush", "tree", "pine"], , , ["pine", "pine"], , , ["pine", "tree", "pine"]][cat] || ["tree"], cols = snow ? [[120, 160, 160], [150, 180, 184]] : [shade(ground, 0.78), shade(ground, 0.62), [52, 104, 52]];
    for (let i = 0; i < 26; i++) { const x = i * 64 + rng.uniform(-24, 24); extra(rng.choice(kinds), x, r3[clamp(int(x), 0, W - 1)] + rng.uniform(4, 14), rng.uniform(44, 104), rng.uniform(0.3, 0.46), rng.choice(cols)); if (i % 7 === 0) yield 0.9; }
    if (!snow) {
      for (let i = 0; i < 5200; i++) {      // real grass blades, larger towards the viewer
        const t = Math.sqrt(rng.random()), y = 735 + t * 470, x = rng.uniform(0, W), len = 6 + t * 26, f = rng.uniform(0.42, 1.12), c = shade([ground[0] * (0.9 + 0.3 * rng.random()), ground[1], ground[2] * 0.8], f), lean = rng.uniform(-0.5, 0.6) * len;
        g.strokeStyle = css(c, 0.85); g.lineWidth = 0.8 + t * 1.9; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * 0.2, y - len * 0.6, x + lean, y - len); g.stroke();
      }
      for (let i = 0; i < 150; i++) { const t = rng.random() ** 0.7, y = 740 + t * 450, x = rng.uniform(0, W), r = 1.2 + t * 2.6, c = rng.choice([[255, 255, 250], [255, 226, 90], [255, 150, 190], [190, 170, 255]]); for (let k = 0; k < 5; k++) circle(g, x + Math.cos(k * 1.257) * r, y + Math.sin(k * 1.257) * r * 0.7, r * 0.72, css(c)); circle(g, x, y, r * 0.6, "rgb(240,180,40)"); }
    } else for (let i = 0; i < 260; i++) softDot(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(2, 7), WHITE, rng.uniform(0.4, 0.9));
  } else if (style === "water") {
    const r1 = ridge(700, 330, 0.2, 5), r2 = ridge(770, 200, 0.16, 11), hz = ridge(752, 40, 0.08, 21);
    yield* paintPixels(g, (x, y, o) => {
      const v = y / H, sh = tex(SOFT, (x + y * 0.55) * 0.3 + ox, 20) * tex(SOFT, (x + y * 0.55) * 0.13 + 70, 60), ray = smooth(0.24, 0.5, sh) * Math.max(0, 1 - y / 900) * 0.55, n = tex(SOFT, x * 0.2 + 30, y * 0.3 + oy);
      if (y < hz[x]) {
        const k = 0.75 + n * 0.5; o[0] = mix(T[0], B[0], v * 1.25) * k + ray * 0.25; o[1] = mix(T[1] * 1.5, B[1], Math.min(1, v * 1.25)) * k + ray * 0.6; o[2] = mix(T[2] * 1.35, B[2], Math.min(1, v * 1.25)) * k + ray * 0.65;
        const a = y > r2[x] ? 0.62 : y > r1[x] ? 0.34 : 0; if (a) { const l = 0.5 + tex(SOFT, x * 0.9, y * 0.9) * 0.8 + tex(FINE, x * 0.5, y * 0.5) * 0.3; o[0] = mix(o[0], 0.012 * l, a); o[1] = mix(o[1], 0.09 * l, a); o[2] = mix(o[2], 0.17 * l, a); }
        const srf = smooth(46, 0, y - 22 * tex(SOFT, x * 0.8, 9)); o[0] += srf * 0.35; o[1] += srf * 0.7; o[2] += srf * 0.75; return;
      }
      const t = (y - hz[x]) / (H - 752), z = 1 / (t + 0.1), u = (x - 800) * z, rip = Math.sin(z * 34 + tex(SOFT, u * 0.12, z * 12) * 13) * 0.5 + 0.5, c = 1 - Math.abs(2 * tex(SOFT, u * 0.16 + ox, z * 30) - 1), d = 1 - Math.abs(2 * tex(SOFT, u * 0.19 + 100, z * 34 + 50) - 1), ca = (Math.min(c, d) ** 7) * 1.5, l = 0.36 + rip * 0.16 + tex(FINE, u * 0.5, z * 90) * 0.14, f = smooth(0.32, 0, t) * 0.75;
      o[0] = mix(G[0] * l * 0.85 + ca * 0.3, B[0] + 0.01, f); o[1] = mix(G[1] * l * 1.25 + ca * 0.5, mix(T[1], B[1], 0.6), f); o[2] = mix(G[2] * l * 1.75 + ca * 0.5, mix(T[2], B[2], 0.6), f);
    });
    for (let i = 0; i < 16; i++) extra(rng.choice(["coral", "seaweed", "rock", "seaweed"]), i * 104 + rng.uniform(-30, 30), rng.uniform(768, 792), rng.uniform(46, 96), 0.5, rng.choice([[170, 90, 110], [70, 130, 110], [120, 100, 160]]));
    for (let i = 0; i < 120; i++) softDot(rng.uniform(0, W), rng.uniform(0, 1100), rng.uniform(1.5, 6), [190, 240, 255], rng.uniform(0.15, 0.6)); for (let i = 0; i < 240; i++) { const x = rng.uniform(0, W), y = 800 + rng.random() * 400, r = rng.uniform(1.5, 5) * (y / 1000); ellipse(g, x, y, r * 2, r * 1.2, css(shade([190, 176, 150], rng.uniform(0.5, 1.1)), 0.8)); }
  } else if (style === "space") {
    const hz = ridge(742, 60, 0.12, 5), r1 = ridge(700, 190, 0.22, 13), hue = [[0.5, 0.1, 0.55], [0.1, 0.25, 0.7], [0.6, 0.16, 0.2], [0.1, 0.45, 0.5], [0.65, 0.3, 0.1]][variant];
    yield* paintPixels(g, (x, y, o) => {
      if (y < Math.min(r1[x], hz[x])) {
        const w = tex(SOFT, x * 0.12 + ox, y * 0.12) * 60, a = tex(SOFT, x * 0.17 + w + oy, y * 0.2 + w), b = tex(SOFT, x * 0.23 + 200, y * 0.26 + w * 0.7), n = smooth(0.4, 0.95, a) * 0.42, m = smooth(0.42, 0.95, b) * 0.4, dust = 1 - 0.7 * smooth(0.5, 0.75, tex(SOFT, x * 0.35 + w, y * 0.4 + 99));
        for (let i = 0; i < 3; i++) o[i] = T[i] * 0.35 + (hue[i] * n + [0.08, 0.2, 0.6][i] * m) * dust + (n * m) * 0.9; return;
      }
      if (y < hz[x]) { const a = tex(SOFT, x * 0.7, y * 0.8), l = clamp(0.42 + (a - tex(SOFT, x * 0.7 + 5, y * 0.8 + 5)) * 7, 0.08, 1.2); for (let i = 0; i < 3; i++) o[i] = G[i] * l * 0.45 + hue[i] * 0.05; return; }
      const t = (y - hz[x]) / (H - 742), z = 1 / (t + 0.1), u = (x - 800) * z; let l = 0.55 + (tex(SOFT, u * 0.3, z * 45) - tex(SOFT, u * 0.3 + 3, z * 45 + 4)) * 4.5 + (tex(FINE, u * 0.6, z * 110) - 0.5) * 0.35; l *= 0.7 + 0.5 * tex(SOFT, x * 0.2, y * 0.4);
      for (let i = 0; i < 3; i++) o[i] = G[i] * clamp(l, 0.06, 1.6) * sun[i] * 0.42 + hue[i] * 0.05 * (1 - t);
    });
    for (let i = 0; i < 950; i++) { const x = rng.uniform(0, W), y = rng.uniform(0, 700); if (y > hz[int(x)] - 70) continue; const b = rng.random() ** 5, c = rng.choice([[255, 255, 255], [190, 210, 255], [255, 226, 190]]); circle(g, x, y, 0.6 + b * 1.7, css(c, 0.5 + 0.5 * b)); if (b > 0.55) { softDot(x, y, 16 * b, c, 0.55); g.fillStyle = css(c, 0.5); g.fillRect(x - 13 * b, y - 0.5, 26 * b, 1); g.fillRect(x - 0.5, y - 13 * b, 1, 26 * b); } }
    for (let i = 0; i < 34; i++) { const y = 790 + rng.random() ** 1.3 * 390, w = rng.uniform(26, 120) * (y / 1000) ** 2, x = rng.uniform(0, W), h = w * 0.3, gr = g.createLinearGradient(x, y, x + w * 0.6, y + h); gr.addColorStop(0, css(shade(ground, 0.22), 0.9)); gr.addColorStop(1, css(shade(ground, 0.8), 0.75)); ellipse(g, x - 2, y - 2, w + 5, h + 5, css(shade(ground, 1.35), 0.55)); ellipse(g, x, y, w, h, css(shade(ground, 0.55))); g.fillStyle = gr; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2 - 1, h / 2 - 1, 0, 0, TAU); g.fill(); }
  } else if (style === "city") {
    yield* paintPixels(g, (x, y, o) => sky(x, y, o, 0.55, 760), 0, 780);
    for (const [layer, n, base, hmin, hmax, fog] of [[0, 17, 780, 330, 610, 0.72], [1, 13, 780, 240, 470, 0.42], [2, 9, 782, 150, 330, 0.12]]) {
      let x = -40;
      for (let i = 0; i < n; i++) {
        const w = W / n * rng.uniform(0.9, 1.3), h = rng.uniform(hmin, hmax), col = rng.choice([[176, 104, 84], [120, 136, 160], [196, 176, 150], [98, 112, 140], [150, 92, 100], [92, 128, 136]]), hc = mix3(mix3(top, bot, 0.8), WHITE, 0.1), c = mix3(col, hc, fog).map(int), y = base - h, sw = w * 0.2;
        const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, css(shade(c, 1.12))); gr.addColorStop(1, css(shade(c, 0.86))); g.fillStyle = gr; g.fillRect(x, y, w, h); g.fillStyle = css(shade(c, 0.62)); g.fillRect(x + w - sw, y, sw, h); g.fillStyle = css(shade(c, 1.25)); g.fillRect(x - 3, y - 7, w + 6, 10); g.fillStyle = css(shade(c, 0.55)); g.fillRect(x - 3, y + 3, w + 6, 4);
        if (layer && rng.random() < 0.6) { const tw = w * 0.22, tx = x + w * 0.2; g.fillStyle = css(shade(c, 0.75)); g.fillRect(tx, y - 38, tw, 32); g.fillStyle = css(shade(c, 1.05)); g.fillRect(tx - 3, y - 42, tw + 6, 6); }
        const cw = [17, 25, 34][layer], rh = [24, 36, 50][layer];
        for (let wy = y + rh * 0.6; wy < base - rh * 0.8; wy += rh) for (let wx = x + cw * 0.5; wx < x + w - sw - cw * 0.7; wx += cw) { const lit = rng.random() < (variant === 4 ? 0.6 : 0.22), a = mix3(lit ? [255, 214, 130] : [70, 100, 134], hc, fog * 0.9).map(int), g2 = g.createLinearGradient(0, wy, 0, wy + rh * 0.62); g2.addColorStop(0, css(shade(a, lit ? 1.1 : 1.5))); g2.addColorStop(1, css(shade(a, 0.85))); if (layer) { g.fillStyle = css(shade(c, 0.6)); g.fillRect(wx - 2, wy - 2, cw * 0.6 + 4, rh * 0.62 + 4); g.fillStyle = css(shade(c, 1.35)); g.fillRect(wx - 3, wy + rh * 0.62, cw * 0.6 + 6, 3); } g.fillStyle = g2; g.fillRect(wx, wy, cw * 0.6, rh * 0.62); }
        x += w * 0.94; if (x > W + 20) break;
      }
      yield 0.6 + layer * 0.08;
    }
    for (let i = 0; i < 14; i++) extra("tree", 40 + i * 118 + rng.uniform(-14, 14), 786, rng.uniform(84, 122), 0.2, [80, 140, 66]);
    const pave = lin([196, 190, 184].map((v, i) => clamp(v * TINTS[variant][i], 0, 255)));
    yield* paintPixels(g, (x, y, o) => {
      const n = tex(FINE, x * 0.9, y * 1.6), m = tex(SOFT, x * 0.3 + ox, y * 0.8);
      if (y < 930) { const t = (y - 780) / 150, z = 1 / (t + 0.9), u = (x - 800) * z, row = 5.6 * (1 - 0.95 * z) * 6, j = Math.abs((u / 74 + (Math.floor(row) & 1) * 0.5) % 1), jj = row % 1, e = j < 0.025 || jj < 0.07 ? 0.55 : 1, l = (0.36 + n * 0.1 + (m - 0.5) * 0.2) * e * (y < 790 ? 0.6 + (y - 780) * 0.04 : 1); for (let i = 0; i < 3; i++) o[i] = pave[i] * l * sun[i]; return; }
      if (y < 956) { const l = y < 938 ? 0.55 : 0.27; for (let i = 0; i < 3; i++) o[i] = pave[i] * (l + n * 0.06) * sun[i]; return; }
      const sp = tex(FINE, x * 2.7, y * 2.7), sh = smooth(0.52, 0.8, m) * 0.12, l = 0.24 + sp * 0.2 + (m - 0.5) * 0.16; for (let i = 0; i < 3; i++) o[i] = G[i] * l * sun[i] * (y < 975 ? 0.55 : 1) + B[i] * sh; 
    }, 780, H);
    for (let x = -40; x < W; x += 230) { g.fillStyle = "rgba(246,232,180,.82)"; g.beginPath(); g.moveTo(x + 26, 1062); g.lineTo(x + 146, 1062); g.lineTo(x + 138, 1086); g.lineTo(x + 8, 1086); g.fill(); }
  } else if (style === "sea") {
    const S = lin([28, 128, 190].map((v, i) => clamp(v * TINTS[variant][i], 0, 255))), shore = ridge(738, 46, 0.1, 7), HZ = 560;
    yield* paintPixels(g, (x, y, o) => {
      if (y < HZ) return sky(x, y, o, 0.54, 600);
      const wash = shore[x] + 10 * Math.sin(x * 0.011 + ox);
      if (y < wash) {
        const t = (y - HZ) / 190, z = 1 / (t + 0.045), u = (x - 800) * z, a = tex(SOFT, u * 0.05 + ox, z * 11), b = tex(FINE, u * 0.07, z * 26), w = (a - tex(SOFT, u * 0.05 + ox, z * 11 + 2.4)) * 5 + (b - 0.5) * 0.5, fr = 0.65 * (1 - t) ** 3 + 0.12, gl = Math.exp(-(((x - SX) / (90 + t * 260)) ** 2)) * smooth(0.62, 0.86, b + a * 0.3) * 2.2, sha = smooth(0.35, 1, (y - HZ) / (wash - HZ));
        for (let i = 0; i < 3; i++) { const deep = mix(S[i], [0.12, 0.62, 0.62][i], sha * 0.75); o[i] = mix(deep * (0.75 + w), mix(T[i], B[i], 0.7) * 1.05, fr) + gl * sun[i] * 0.35; }
        const br = tex(SOFT, x * 0.5 + 9, y * 1.6), foam = smooth(30, 0, wash - y) * smooth(0.3, 0.6, br + 0.25) + smooth(9, 0, Math.abs(wash - y - 62 - 12 * br)) * 0.75; for (let i = 0; i < 3; i++) o[i] = mix(o[i], 0.95, clamp(foam, 0, 0.95)); return;
      }
      const t = (y - wash) / (H - 738), z = 1 / (t + 0.12), u = (x - 800) * z, rip = Math.sin(z * 40 + tex(SOFT, u * 0.1, z * 9) * 16) * 0.5 + 0.5, n = tex(FINE, x * 1.7, y * 1.9), m = tex(SOFT, x * 0.3, y * 0.5), wet = smooth(70, 0, y - wash) * 0.45, l = (0.3 + rip * 0.07 + n * 0.12 + (m - 0.5) * 0.18) * (1 - wet);
      for (let i = 0; i < 3; i++) o[i] = G[i] * l * sun[i] * 1.02 + wet * B[i] * 0.22;
    });
    for (let i = 0; i < 70; i++) { const y = 830 + rng.random() * 360, x = rng.uniform(0, W), r = rng.uniform(2, 5) * y / 900; ellipse(g, x + 2, y + 2, r * 2, r * 1.3, "rgba(90,60,30,.35)"); ellipse(g, x, y, r * 2, r * 1.3, css(rng.choice([[250, 240, 226], [236, 200, 180], [200, 180, 160], [255, 220, 200]]))); }
    extra("palm", 60, 772, 210, 0.22, [70, 150, 70]); extra("palm", 1545, 776, 230, 0.2, [70, 150, 70]); extra("boat", 520, 598, 54, 0.4, [230, 230, 236]); extra("boat", 980, 588, 38, 0.5, [226, 120, 110]);
  } else {                           // room: textured wall, window light, wooden shelf, plank floor
    const kitchen = cat === 7, wall = mix3(B, T, 0.4), wood = lin(ground), FL = 776;
    yield* paintPixels(g, (x, y, o) => {
      if (y < FL) {
        let l = 0.3 + 0.05 * tex(FINE, x * 0.8, y * 0.8) + 0.08 * tex(SOFT, x * 0.4, y * 0.4); l *= 0.72 + 0.55 * Math.exp(-(((x - 420) / 760) ** 2 + ((y - 260) / 620) ** 2));
        if (kitchen && y > 430) { const tx = (x % 92) / 92, row = Math.floor(y / 58), ty = (y % 58) / 58, sx = ((x + (row & 1) * 46) % 92) / 92, e = Math.min(sx, 1 - sx) * 92, f = Math.min(ty, 1 - ty) * 58, d = Math.min(e, f); l *= d < 2 ? 0.55 : 1.05 + 0.16 * smooth(9, 2, d) * (ty < 0.5 ? 1 : -1.2) + 0.12 * smooth(0.2, 0.05, Math.abs(tx - 0.5 + ty * 0.3)); }
        else { const s = (x % 116) / 116, st = s < 0.36 ? 1.13 : 1; l *= st * (Math.abs(s - 0.36) * 116 < 1.5 || s * 116 < 1.5 ? 0.86 : 1); if (y < 380 || !kitchen) { const mx = ((x + 58) % 116) - 58, my = (y % 96) - 48; if (mx * mx + my * my * 0.7 < 70 && s > 0.3) l *= 1.1; } }
        const wx = x - y * 0.32, pane = smooth(610, 622, wx) * smooth(1010, 998, wx) * smooth(438, 450, y) * smooth(776, 764, y) * (Math.abs(wx - 810) < 9 || Math.abs(y - 610) < 8 ? 0 : 1); l += pane * 0.17;       // sunlight through a window
        if (y > 424) l *= 1 - 0.42 * smooth(54, 0, y - 424); if (y > 726) l *= 1 - 0.3 * smooth(716, 776, y);
        for (let i = 0; i < 3; i++) o[i] = wall[i] * l * sun[i]; if (y > 744) { const k = y < 750 ? 1.2 : 0.9; for (let i = 0; i < 3; i++) o[i] = 0.72 * k * l * sun[i] * 0.9; } return;
      }
      const t = (y - FL) / (H - FL), z = 1 / (t + 0.55), u = (x - 800) * z, pw = 120, pl = Math.floor(u / pw), f = (u / pw - pl), se = (pl * 137) & 255, len = z * 9 + (se % 7) * 0.37, jt = (len * 1.6) % 1, wv = tex(SOFT, u * 0.3 + se * 9, z * 60) * 15, gr = tex(FINE, u * 0.85 + wv + se * 3, z * 16 + se), kn = tex(SOFT, u * 0.5 + se * 5, z * 90 + se);
      let l = (0.23 + gr * 0.2 + (kn - 0.5) * 0.14) * (0.84 + 0.32 * ((se * 31 % 100) / 100)); if (f < 0.018 || f > 0.988) l *= 0.36; else if (f < 0.04) l *= 1.16; if (jt < 0.012) l *= 0.4; l *= y < FL + 26 ? 0.5 + 0.5 * (y - FL) / 26 : 1;
      const rf = 0.12 * smooth(0.55, 0, t) + 0.10 * smooth(230, 0, Math.abs(x - 700 - t * 150)) * smooth(0, 0.2, t); for (let i = 0; i < 3; i++) o[i] = wood[i] * l * sun[i] * 1.12 + wall[i] * rf;
    });
    const sh = [150, 98, 58].map((v, i) => v * TINTS[variant][i]);
    for (const x of [130, 560, 1020, 1450]) { const p = new Pen(70, 90, [6, 4, 58, 80], false, "wood"); p.poly([[0.1, 0], [0.9, 0], [0.9, 0.2], [0.55, 0.45], [0.42, 0.95], [0.1, 0.95]], sh, true, {bevel: 0.2}); g.drawImage(p.finish(environment(cat, variant)), x, 412); }
    const p = new Pen(W, 44, [-20, 4, W + 40, 30], false, "wood"); p.rect(0, 0, 1, 1, sh, 0.15); g.drawImage(p.finish(environment(cat, variant)), 0, 388);
  }
  // shared finish: warm light from the upper right, gentle vignette
  g.globalCompositeOperation = "soft-light"; let gr = g.createRadialGradient(SX, SY, 0, SX, SY, 1250); gr.addColorStop(0, "rgba(255,236,196,.6)"); gr.addColorStop(1, "rgba(30,20,60,.05)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "source-over"; gr = g.createRadialGradient(W / 2, H / 2, 560, W / 2, H / 2, 1080); gr.addColorStop(0, "rgba(6,6,24,0)"); gr.addColorStop(1, "rgba(6,6,24,.42)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  return cv;
}

function* makeSceneSteps(sceneId) {
  const catI = int(sceneId / 5), variant = sceneId % 5, cat = CATEGORIES[catI], room = ROOM(catI);
  const rng = new PyRandom(9173 + sceneId * 7919);
  const background = yield* renderBackground(catI, variant, new PyRandom(411 + sceneId * 131));
  const objects = [];
  for (const [zone, [top, bottom, n]] of ZONES.entries()) {
    let pool = cat[5 + zone].split(" ");
    rng.shuffle(pool);
    const offset = variant % pool.length;
    pool = pool.slice(offset).concat(pool.slice(0, offset));
    const slotW = IMAGE_W / n, zh = bottom - top;
    for (let i = 0; i < n; i++) {
      const kind = pool[i % pool.length], {aspect, palette, flip} = PROPS[kind];
      const float = FLOATERS.has(kind) || (zone === 0 && !room);
      let h = zh * rng.uniform(0.66, 0.84), w = h * aspect;
      const maxW = slotW * 0.88;
      if (w > maxW) { w = maxW; h = maxW / aspect; }
      const x = i * slotW + rng.uniform(6, Math.max(7, slotW - w - 6));
      let base = zone === 0 ? 400 : zone === 1 ? rng.uniform(772, 806) : rng.uniform(1146, 1186);
      if (kind === "boat" && cat[4] === "sea") base = rng.uniform(706, 722);
      const y = float ? top + rng.uniform(0, Math.max(1, zh - h)) : base - h;
      const c1 = rng.choice(palette);
      const c2 = rng.choice(P_ANY.filter(c => !sameColor(c, c1)));
      objects.push({kind, box: [int(x), int(y), int(w), int(h)], c1, c2, flip: flip && rng.random() < 0.5, zone, float, env: sceneId});
    }
  }
  objects.sort((a, b) => a.zone - b.zone || a.box[1] + a.box[3] - b.box[1] - b.box[3]);
  return {sceneId, name: SCENE_NAMES[catI][variant], category: cat[0], objects, background};
}
function runSteps(gen) { for (;;) { const r = gen.next(); if (r.done) return r.value; } }
const makeScene = id => runSteps(makeSceneSteps(id));

function compose(scene, objects) {
  const [cv, g] = makeCanvas(IMAGE_W, IMAGE_H, true);
  g.drawImage(scene.background, 0, 0);
  for (const o of objects) g.drawImage(renderObject(o), o.box[0], o.box[1]);
  return cv;
}

// ============================================================================
// 6. MASKED-EDIT PAIR GENERATOR + PIXEL-EXACT VERIFIER
// ============================================================================
const MIN_CHANGED = 700;             // strongly changed source pixels required per difference
const PIX_THRESH = 30;               // channel delta that counts as "strongly changed"

const pixels = cv => cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;

// Some privacy modes add noise to canvas read-back; then exact comparison is meaningless.
const PIXELS_OK = (() => {
  const [cv, g] = makeCanvas(32, 32, true);
  g.fillStyle = "rgb(90,120,200)"; g.fillRect(0, 0, 32, 32);
  const d = pixels(cv);
  for (let i = 0; i < d.length; i += 4) if (d[i] !== 90 || d[i + 1] !== 120 || d[i + 2] !== 200) return false;
  return true;
})();

function strongPixels(a, b, stride, box) {
  const [x0, y0, w, h] = box;
  let n = 0;
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0, i = (y * stride + x0) * 4; x < x0 + w; x++, i += 4) {
      if (Math.abs(a[i] - b[i]) > PIX_THRESH || Math.abs(a[i + 1] - b[i + 1]) > PIX_THRESH
          || Math.abs(a[i + 2] - b[i + 2]) > PIX_THRESH) n++;
    }
  }
  return n;
}

// Pass only if every changed pixel is inside a mask and every mask is visible.
function verifyPair(left, right, masks) {
  const rep = {outside: 0, per_mask: [], overlap: false};
  if (!masks.length) return [false, rep];
  const a = pixels(left), b = pixels(right), inside = new Uint8Array(IMAGE_W * IMAGE_H);
  for (const m of masks) {
    const [x, y, w, h] = m;
    if (x < 0 || y < 0 || x + w > IMAGE_W || y + h > IMAGE_H) return [false, rep];
    for (let yy = y; yy < y + h; yy++) {
      const s = yy * IMAGE_W + x;
      if (!rep.overlap) for (let i = s; i < s + w; i++) if (inside[i]) { rep.overlap = true; break; }
      inside.fill(1, s, s + w);
    }
    rep.per_mask.push(strongPixels(a, b, IMAGE_W, m));
  }
  if (!PIXELS_OK) return [!rep.overlap, rep];
  for (let i = 0, k = 0; i < inside.length; i++, k += 4)
    if (!inside[i] && (a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2])) rep.outside++;
  return [rep.outside === 0 && !rep.overlap && Math.min(...rep.per_mask) >= MIN_CHANGED, rep];
}

function grown([x, y, w, h], factor) {       // anchored at bottom-centre
  const nw = int(w * factor), nh = int(h * factor);
  return [x + Math.floor((w - nw) / 2), y + h - nh, nw, nh];
}
const insideImage = b => b[0] >= 4 && b[1] >= 4 && b[0] + b[2] <= IMAGE_W - 4 && b[1] + b[3] <= IMAGE_H - 4;

function mutate(kind, o, level, rng) {
  if (kind === "color") {
    const turn = level < 4 ? rng.uniform(0.28, 0.5) : rng.uniform(0.2, 0.3);
    return {...o, c1: hueShift(o.c1, turn)};
  }
  if (kind === "size") {
    const big = {2: 1.4, 3: 1.34, 4: 1.28, 5: 1.24}[level] || 1.4;
    return {...o, box: grown(o.box, rng.random() < 0.5 ? big : 1 / big)};
  }
  if (kind === "flip") return PROPS[o.kind].flip ? {...o, flip: !o.flip} : null;
  if (kind === "swap") {
    const options = Object.keys(PROPS).filter(k => {
      const r = PROPS[k].aspect / PROPS[o.kind].aspect;
      return k !== o.kind && FLOATERS.has(k) === !!o.float && 0.8 < r && r < 1.25;
    }).sort();
    if (!options.length) return null;
    const k = rng.choice(options);
    return {...o, kind: k, c1: rng.choice(PROPS[k].palette)};
  }
  return null;
}

function freeSpot(objs, masks, rng, level) { // an extra copy of something that belongs in the scene
  const size = [0, 150, 135, 120, 105, 95][level];
  const taken = objs.map(o => o.box).concat(masks);
  for (let i = 0; i < 300; i++) {
    const src = rng.choice(objs), {aspect, palette} = PROPS[src.kind];
    const w = int(Math.min(size * 1.5, size * aspect)), h = int(w / aspect);
    const [top, bottom] = ZONES[src.zone];
    const x = rng.randrange(8, IMAGE_W - w - 8), room = ROOM(int(src.env / 5));
    const y = src.float ? rng.randrange(top, Math.max(top + 1, bottom - h)) : src.zone === 0 && room ? 400 - h : rng.randrange(800, 1190) - h;   // things that stand, stand on the ground
    const box = [x, y, w, h];
    if (insideImage(box) && !taken.some(t => boxesOverlap(box, t, 10))) return {...src, box, c1: rng.choice(palette)};
  }
  return null;
}

// Generator so the loading screen can animate: yields progress numbers, then the pair.
function* generatePairSteps(sceneId, level, seed, ready) {
  const [nDiffs, , kinds] = LEVELS[level];
  yield 0.05;
  let scene = ready;
  if (!scene) { const steps = makeSceneSteps(sceneId); for (;;) { const r = steps.next(); if (r.done) { scene = r.value; break; } yield 0.05 + 0.4 * r.value; } }
  for (const [i, o] of scene.objects.entries()) { renderObject(o); if (i % 3 === 2) yield 0.45 + 0.012 * i; }
  let left = compose(scene, scene.objects);
  yield 0.66;
  const rng = new PyRandom(seed);
  for (let attempt = 0; attempt < 12; attempt++) {
    const modified = scene.objects.slice(), diffs = [], added = [];
    const order = range(scene.objects.length);
    rng.shuffle(order);
    const kindCycle = kinds.slice();
    rng.shuffle(kindCycle);
    let tries = 0;
    while (diffs.length < nDiffs && tries < 150) {
      tries++;
      const kind = kindCycle[(diffs.length + int(tries / 8)) % kindCycle.length];
      const masks = diffs.map(d => d.box);
      let next, mask, before = null, idx = null;
      if (kind === "added") {
        next = freeSpot(scene.objects.concat(added), masks, rng, level);
        if (!next) continue;
        mask = next.box;
      } else {
        if (!order.length) break;
        idx = order[tries % order.length];
        before = scene.objects[idx];
        if (kind === "missing") {
          next = null; mask = before.box;
        } else {
          next = mutate(kind, before, level, rng);
          if (!next) continue;
          mask = unionBox(before.box, next.box);
        }
        const others = scene.objects.filter((_, j) => j !== idx).concat(added).map(o => o.box);
        if (!insideImage(mask) || others.some(b => boxesOverlap(mask, b))) continue;
      }
      if (masks.some(m => boxesOverlap(mask, m, 30))) continue;
      // local pixel test: the edit must be clearly visible
      const [x, y, w, h] = mask;
      const patch = o => {
        const [cv, g] = makeCanvas(w, h, true);
        g.drawImage(scene.background, x, y, w, h, 0, 0, w, h);
        if (o) g.drawImage(renderObject(o), o.box[0] - x, o.box[1] - y);
        return pixels(cv);
      };
      if (strongPixels(patch(before), patch(next), w, [0, 0, w, h]) < MIN_CHANGED * (level < 3 ? 1.5 : 1)) continue;
      if (idx === null) added.push(next);
      else { modified[idx] = next; order.splice(order.indexOf(idx), 1); }
      diffs.push({kind, box: mask, found: false});
    }
    yield 0.7;
    if (diffs.length !== nDiffs) continue;
    const edited = compose(scene, modified.filter(o => o).concat(added));
    let [right, g] = makeCanvas(IMAGE_W, IMAGE_H, true);
    g.drawImage(left, 0, 0);
    for (const {box: [x, y, w, h]} of diffs) g.drawImage(edited, x, y, w, h, x, y, w, h);  // only masked regions
    const [ok, report] = verifyPair(left, right, diffs.map(d => d.box));
    yield 0.9;
    if (ok) {
      if (rng.random() < 0.5) [left, right] = [right, left];   // so "missing" can be on either side
      yield {scene, left, right, diffs, report};
      return;
    }
  }
  throw new Error(`could not build a verified pair for scene ${sceneId}, level ${level}`);
}

function generatePair(sceneId, level, seed, scene) {
  for (const item of generatePairSteps(sceneId, level, seed, scene)) if (typeof item !== "number") return item;
}

// ============================================================================
// 7. INPUT: ONE-EURO FILTER, HOMOGRAPHY, SIMULATOR AND LIDAR ADAPTERS
// ============================================================================
class OneEuro {
  constructor() { this.minCutoff = 1.4; this.beta = 0.008; this.dCutoff = 1.0; this.reset(); }
  reset() { this.x = null; this.dx = [0, 0]; }
  static alpha(cutoff, dt) { return 1 / (1 + 1 / (TAU * cutoff) / dt); }
  apply(v, dt) {
    dt = Math.max(1e-3, dt);
    if (!this.x) {
      this.x = [v[0], v[1]];
    } else {
      let a = OneEuro.alpha(this.dCutoff, dt);
      this.dx = this.dx.map((d, i) => a * (v[i] - this.x[i]) / dt + (1 - a) * d);
      a = OneEuro.alpha(this.minCutoff + this.beta * Math.hypot(...this.dx), dt);
      this.x = this.x.map((x, i) => a * v[i] + (1 - a) * x);
    }
    return [this.x[0], this.x[1]];
  }
}

const CAL_TARGETS = [[120, 120], [LOGICAL_W - 120, 120], [LOGICAL_W - 120, LOGICAL_H - 120], [120, LOGICAL_H - 120]];

// Homography (9 numbers, row by row) from 4 point pairs: src sensor point -> dst screen point.
function solveHomography(src, dst) {
  const m = [];
  src.forEach(([x, y], i) => {
    const [u, v] = dst[i];
    m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let c = 0; c < 8; c++) {      // Gauss-Jordan with partial pivoting
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    if (Math.abs(m[p][c]) < 1e-12) return null;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = m[r][c] / m[c][c];
      if (f) for (let k = c; k < 9; k++) m[r][k] -= f * m[c][k];
    }
  }
  const h = m.map((row, i) => row[8] / row[i]);
  return h.every(Number.isFinite) ? [...h, 1] : null;
}
function applyHomography(h, [x, y]) {
  const w = h[6] * x + h[7] * y + h[8];
  if (Math.abs(w) < 1e-9) return null;
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
}

class SimulatorAdapter {
  constructor() { this.name = "simulator"; this.needsCalibration = false; this.pos = null; }
  read() { return this.pos; }
  relearn() {}
  status() { return "simulator (mouse = foot)"; }
}

function pyFloat(v) {
  const n = typeof v === "string" && v.trim() ? Number(v) : typeof v === "number" ? v : NaN;
  if (Number.isNaN(n)) throw new Error("not a number");
  return n;
}

// Browsers cannot open UDP ports. lidar_bridge.py forwards every UDP datagram, unchanged, over a WebSocket.
class BridgeLink {
  constructor(port, onText) {
    this.url = `${(params.get("ws") || "ws://127.0.0.1:8765").replace(/\/+$/, "")}/${port}`;
    this.onText = onText; this.open = false; this.stopped = false;
    this.connect();
  }
  connect() {
    if (this.stopped) return;
    const retry = () => { this.open = false; setTimeout(() => this.connect(), 1000); };
    try { this.ws = new WebSocket(this.url); } catch (e) { retry(); return; }
    this.ws.onopen = () => { this.open = true; };
    this.ws.onmessage = e => { if (!this.stopped && typeof e.data === "string") this.onText(e.data); };
    this.ws.onclose = retry;
  }
  stop() { this.stopped = true; this.open = false; if (this.ws) this.ws.close(); }
}

class UdpAdapter {
  constructor(port, connect = true) {
    this.name = "udp"; this.needsCalibration = true; this.port = port;
    this.point = null; this.stamp = -1e9; this.packets = this.bad = 0;
    this.relearn();
    this.link = connect ? new BridgeLink(port, text => this.feed(text)) : null;
  }
  relearn() { this.background = new Float64Array(360).fill(Infinity); this.learned = 0; this.point = null; }
  live() { return now() - this.stamp < 0.4; }
  read() { return this.live() ? this.point : null; }
  feed(text) {
    try {
      const msg = JSON.parse(text);
      if (msg.scan !== undefined) {
        const flat = msg.scan.flat(Infinity).map(pyFloat);
        if (flat.length % 2) throw new Error("bad scan");
        this.scan(range(flat.length / 2).map(i => [flat[2 * i], flat[2 * i + 1]]));
      } else {
        const p = [pyFloat(msg.x), pyFloat(msg.y)];
        if (!p.every(Number.isFinite)) throw new Error("non-finite");
        this.point = p; this.stamp = now();
      }
      this.packets++;
    } catch (e) { this.bad++; }
  }
  scan(scan) {
    scan = scan.filter(([a, r]) => Number.isFinite(a) && Number.isFinite(r) && r > 50 && r < 12000)
      .map(([a, r]) => [((a % 360) + 360) % 360, r]);
    if (!scan.length) return;
    const bin = a => Math.floor(a) % 360;
    if (this.learned < 30) {
      for (const [a, r] of scan) this.background[bin(a)] = Math.min(this.background[bin(a)], r);
      this.learned++;
      return;
    }
    const pts = scan.filter(([a, r]) => r < this.background[bin(a)] - 80).sort((p, q) => p[0] - q[0])
      .map(([a, r]) => [r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)]);
    if (pts.length < 3) return;
    let clusters = [[pts[0]]];
    for (let i = 1; i < pts.length; i++) {
      if (dist(pts[i], pts[i - 1]) > 120) clusters.push([]);
      clusters[clusters.length - 1].push(pts[i]);
    }
    clusters = clusters.filter(c => {
      if (c.length < 3) return false;
      const xs = c.map(p => p[0]), ys = c.map(p => p[1]);
      const size = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      return size >= 25 && size <= 380;
    });
    if (!clusters.length) return;
    const centers = clusters.map(c => [0, 1].map(k => c.reduce((s, p) => s + p[k], 0) / c.length));
    let best = 0;
    const sticky = this.point && now() - this.stamp < 1;       // stay on one foot
    for (let i = 1; i < centers.length; i++) {
      if (sticky ? dist(centers[i], this.point) < dist(centers[best], this.point)
                 : clusters[i].length > clusters[best].length) best = i;
    }
    this.point = centers[best]; this.stamp = now();
  }
  status() {
    const link = !this.link || this.link.open ? (this.live() ? "live" : "no foot") : "NO BRIDGE (run lidar_bridge.py)";
    return `udp :${this.port} ${link} pkts=${this.packets} bad=${this.bad} bg=${this.learned}/30`;
  }
}

// ============================================================================
// 8. PROCEDURAL AUDIO: 19 SFX + 2 MUSIC LOOPS, DUCKING AND COOLDOWNS
// ============================================================================
class Audio {
  constructor(settings, mute) {
    this.settings = settings; this.ok = false; this.sounds = {}; this.music = {}; this.last = {};
    this.duckUntil = 0; this.current = ""; this.source = null;
    if (mute) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.RATE = 22050;
      this.channel = this.ctx.createGain(); this.channel.gain.value = 0;
      this.channel.connect(this.ctx.destination);
      for (const [name, s] of Object.entries(SFX)) this.sounds[name] = this.buffer(this.sequence(s[0], s[1], s[2]));
      this.music.menu = this.buffer(this.loop(100, [262, 330, 392, 440, 524], 11));
      this.music.game = this.buffer(this.loop(84, [220, 262, 294, 330, 392], 23));
      this.ok = true;
    } catch (e) { console.warn("[audio] disabled:", e); }
  }
  unlock() { if (this.ok && this.ctx.state !== "running") this.ctx.resume().catch(() => {}); }  // needs a click or key
  tone(freq, dur, wave) {
    const n = int(this.RATE * dur), y = new Float32Array(n), fade = Math.max(1, int(this.RATE * 0.008));
    for (let i = 0; i < n; i++) {
      const t = i / this.RATE, ph = TAU * freq * t, s = Math.sin(ph);
      let v = s;
      if (wave === "bell") v = (s + 0.35 * Math.sin(2 * ph) + 0.15 * Math.sin(3.01 * ph)) * Math.exp(-t * 5 / dur * 0.5);
      else if (wave === "tri") v = 2 / Math.PI * Math.asin(s);
      else if (wave === "soft") v = s + 0.3 * Math.sign(s);
      if (i < fade) v *= i / (fade - 1);
      if (i >= n - fade) v *= (n - 1 - i) / (fade - 1);
      y[i] = v;
    }
    return y;
  }
  sequence(notes, dur, wave) {
    const parts = notes.map((f, i) => this.tone(f, dur * (i === notes.length - 1 ? 1.8 : 1), wave));
    const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
    let at = 0;
    for (const p of parts) { for (let i = 0; i < p.length; i++) out[at + i] = p[i] * 0.32; at += p.length; }
    return out;
  }
  loop(bpm, scale, seed) {
    const rng = new PyRandom(seed), beat = 60 / bpm, out = new Float32Array(int(this.RATE * beat * 32));
    const add = (at, sig, gain) => {
      const i0 = int(at * beat * this.RATE), n = Math.min(sig.length, out.length - i0);
      for (let i = 0; i < n; i++) out[i0 + i] += sig[i] * gain;
    };
    const roots = [scale[0], scale[3] / 2, scale[1] / 2, scale[2] / 2];
    let step = 2;
    for (let bar = 0; bar < 8; bar++) {
      for (const b of [0, 2]) add(bar * 4 + b, this.tone(roots[bar % 4] / 2, beat * 1.8, "sine"), 0.22);
      for (let eighth = 0; eighth < 8; eighth++) {
        if (rng.random() < 0.62) {
          step = clamp(step + rng.choice([-2, -1, 1, 2]), 0, scale.length - 1);
          add(bar * 4 + eighth / 2, this.tone(scale[step] * 2, beat * 0.7, "bell"), 0.09);
        }
      }
    }
    return out;
  }
  buffer(mono) {
    const b = this.ctx.createBuffer(1, mono.length, this.RATE);
    b.copyToChannel(mono.map(v => clamp(v, -1, 1)), 0);
    return b;
  }
  start(buf, out, gain, loop = false) {
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = buf; src.loop = loop; g.gain.value = gain;
    src.connect(g).connect(out); src.start();
    return [src, g];
  }
  play(name) {
    const t = now();
    if (!this.ok || this.ctx.state !== "running" || t - (this.last[name] ?? -99) < SFX[name][3]) return;
    this.last[name] = t;
    this.start(this.sounds[name], this.ctx.destination, this.settings.sfx);
    if (SFX[name][4]) this.duckUntil = t + SFX[name][0].length * SFX[name][1] + 0.35;
  }
  setMusic(name) {
    if (!this.ok || name === this.current) return;
    this.current = name;
    if (this.source) this.source.stop();
    const [src, g] = this.start(this.music[name], this.channel, 0, true);
    g.gain.setValueAtTime(0, this.ctx.currentTime);
    g.gain.linearRampToValueAtTime(1, this.ctx.currentTime + 0.6);
    this.source = src;
  }
  update() {
    if (this.ok) this.channel.gain.value = this.settings.music * 0.6 * (now() < this.duckUntil ? 0.3 : 1);
  }
}

// ============================================================================
// 9. DISPLAY (whole screen, sharp at any resolution), TEXT, PARTICLES, DWELL
// ============================================================================
const VIEW = {w: 1600, h: 1000, k: 1, x: 0, y: 0, q: 1, epoch: 0};      // k = real pixels per game unit; x, y = where the 1600x1000 area starts
const S = v => Math.max(1, Math.round(v * VIEW.k));
let UI = new Map();
function sprite(key, w, h, paint) {          // picture painted once at screen resolution, then reused every frame
  let s = UI.get(key);
  if (s) return s;
  if (UI.size > 500) UI.clear();
  const [cv, g] = makeCanvas(w * VIEW.k, h * VIEW.k); g.scale(cv.width / w, cv.height / h); paint(g); s = {cv, w, h}; UI.set(key, s); return s;
}
const put = (g, s, x, y, k = 1) => g.drawImage(s.cv, x - s.w * (k - 1) / 2, y - s.h * (k - 1) / 2, s.w * k, s.h * k);
const FAMILY = {title: "SD title", btn: "SD btn", info: "SD info", timer: "SD timer"};
const fontOf = (role, px) => `${px}px "${FAMILY[role]}", "Trebuchet MS", Arial, sans-serif`;
const [, probe] = makeCanvas(1, 1);
function vgradient(g, y0, y1, ...cols) { const gr = g.createLinearGradient(0, y0, 0, y1); cols.forEach((c, i) => gr.addColorStop(i / (cols.length - 1), c)); return gr; }
function textSprite(text, size, style = WHITE, role) {
  role = role || (size >= 90 ? "title" : size >= 56 ? "btn" : "info");
  const px = Math.floor(size * (role === "info" ? 0.62 : role === "timer" ? 0.6 : 0.7)), big = size >= 90;
  return (UI.get(`t${text}|${size}|${style}|${role}`)) || (() => {
    probe.font = fontOf(role, px); const w = probe.measureText(text).width, o = big ? Math.max(4, px / 16) : 0, m = big ? o + 14 : 6, h = px * 1.3 + 2 * m;
    return sprite(`t${text}|${size}|${style}|${role}`, w + 2 * m, h, g => {
      g.font = fontOf(role, px); g.lineJoin = "round"; const b = h / 2 + px * 0.35, c = style === "rainbow" ? null : style;
      if (big) { g.shadowColor = "rgba(0,0,12,.75)"; g.shadowBlur = 16 * VIEW.k; g.shadowOffsetY = 7 * VIEW.k; g.lineWidth = o * 2; g.strokeStyle = c ? css(shade(c, 0.28)) : "#5a1d0c"; g.strokeText(text, m, b + o); g.shadowColor = "transparent"; for (let d = o; d >= 0; d -= 1) g.strokeText(text, m, b + d); g.lineWidth = o * 0.8; g.strokeStyle = c ? css(shade(c, 0.6)) : "#c4571a"; g.strokeText(text, m, b); }
      else { g.shadowColor = "rgba(0,0,14,.85)"; g.shadowBlur = 5 * VIEW.k; g.shadowOffsetY = 2 * VIEW.k; }
      g.fillStyle = c ? (big || size >= 56 ? vgradient(g, b - px * 0.74, b, css(shade(c, 1.55)), css(c)) : css(c)) : vgradient(g, b - px * 0.74, b + px * 0.04, "#fffbe0", "#ffe27a", "#ffb52e", "#ff7a1a", "#ffcf66"); g.fillText(text, m, b);
      if (big) { g.shadowColor = "transparent"; g.save(); g.beginPath(); g.rect(0, 0, w + 2 * m, b - px * 0.4); g.clip(); g.fillStyle = "rgba(255,255,255,.28)"; g.fillText(text, m, b); g.restore(); }
    });
  })();
}
const glowSprite = c => sprite(`g${c}`, 64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, css(c, 0.999 * (1 - i / 6) ** 2)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
function glow(g, x, y, r, c, a = 1) { g.globalAlpha = clamp(a, 0, 1); g.drawImage(glowSprite(c).cv, x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; }

class Particles {
  constructor(n = MAX_PARTICLES) {
    this.p = range(n).map(() => ({x: 0, y: 0, vx: 0, vy: 0, life: 0, size: 0, color: "", rot: 0, spin: 0, kind: 0}));
    this.cursor = 0;
    this.palette = [GOLD, GREEN, BLUE, PURPLE, ORANGE, RED, TEAL, WHITE];
  }
  burst(x, y, count = 40, speed = 420) {
    const u = (a, b) => a + (b - a) * Math.random();
    for (let i = Math.min(count, this.p.length); i > 0; i--) {
      const a = u(0, TAU), s = u(0.2, 1) * speed;
      Object.assign(this.p[this.cursor], {x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 160, life: u(0.7, 1.7), size: u(5, 12), color: this.palette[int(Math.random() * this.palette.length)], rot: u(0, 6), spin: u(-9, 9), kind: Math.random() < 0.4 ? 1 : 0});
      this.cursor = (this.cursor + 1) % this.p.length;
    }
  }
  clear() { for (const p of this.p) p.life = 0; }
  alive() { return this.p.filter(p => p.life > 0).length; }
  update(dt) { for (const p of this.p) if (p.life > 0) { p.vy += (p.kind ? 300 : 560) * dt; p.vx *= 1 - 0.9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt; p.life -= dt; } }
  draw(g) {
    for (const p of this.p) if (p.life > 0) {
      const s = p.size * Math.min(1, p.life * 1.8);
      if (p.kind) { glow(g, p.x, p.y, s * 2.2, p.color, 0.9); circle(g, p.x, p.y, s * 0.28, "#fff"); }
      else { const c = Math.cos(p.rot), n = Math.sin(p.rot), w = s, h = s * 0.65 * Math.cos(p.rot * 1.7); polygon(g, [[w * c - h * n, w * n + h * c], [-w * c - h * n, -w * n + h * c], [-w * c + h * n, -w * n - h * c], [w * c + h * n, w * n - h * c]].map(([a, b]) => [p.x + a, p.y + b]), css(h > 0 ? p.color : shade(p.color, 0.65))); }
    }
  }
}

class Dwell {                        // a hovering foot becomes a press; afterwards the foot must move away
  constructor() { this.anchor = [0, 0]; this.reset(null); }
  clearHold() { this.key = null; this.t = 0; this.progress = 0; }
  // Call on every screen change: a foot already standing there must not fire.
  reset(pointer) { this.clearHold(); this.block = pointer || null; this.blockKey = null; }
  update(pointer, key, need, dt) {
    if (this.block) {
      if (pointer && dist(pointer, this.block) < 70) { this.clearHold(); return false; }
      this.block = null;
    }
    if (!pointer || key === null) { this.clearHold(); this.blockKey = null; return false; }
    if (key !== this.blockKey) this.blockKey = null;
    if (key === this.blockKey) return false;
    const moved = key === "board" && dist(pointer, this.anchor) > 34;
    if (key !== this.key || moved) { this.key = key; this.t = 0; this.anchor = pointer; }
    this.t += dt;
    this.progress = clamp(this.t / need, 0, 1);
    if (this.t < need) return false;
    this.clearHold();
    if (key === "board") this.block = pointer; else this.blockKey = key;
    return true;
  }
}

// ============================================================================
// 10. APPLICATION: UI FLOW AND GAMEPLAY
// ============================================================================
const HERO_SCENES = [0, 1, 15, 25, 45];
class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d", {alpha: false});
    this.g.imageSmoothingQuality = "high";
    this.hero = null; this.heroSteps = null; this.calT = 0;
    this.store = new SaveStore();
    this.rng = new PyRandom(params.has("seed") ? int(Number(params.get("seed"))) || 0 : undefined);
    this.adapter = new SimulatorAdapter();
    this.filter = new OneEuro();
    this.homography = null;
    const m = this.store.calibration[this.adapter.name];
    if (this.adapter.needsCalibration && Array.isArray(m) && m.flat().length === 9 && m.flat().every(Number.isFinite))
      this.homography = m.flat();
    this.audio = new Audio(this.store.settings, params.has("mute"));
    this.particles = new Particles();
    this.dwell = new Dwell();
    this.frameTimes = [];
    this.pointer = null; this.raw = null; this.buttons = [];
    this.debug = false; this.running = true;
    this.state = "splash"; this.stateT = 0;
    this.session = this.store.newSession(this.rng);
    this.level = 1; this.pair = null; this.loader = null; this.loadProgress = 0;
    this.calPoints = []; this.calSamples = []; this.calWaitMove = null; this.calMessage = "";
    this.resetRound();
    this.buttons = this.layout();
    this.heroSteps = (function* () { const s = yield* makeSceneSteps(HERO_SCENES[int(Math.random() * HERO_SCENES.length)]); yield 0.9; return compose(s, s.objects); })();
  }
  begin() { if (this.adapter.needsCalibration && !this.homography) this.startCalibration(); else this.go("menu"); }

  // -- state changes ---------------------------------------------------------
  go(state) {
    this.state = state; this.stateT = 0;
    this.dwell.reset(this.pointer);
    this.buttons = this.layout();
  }
  resetRound() {
    this.timeLeft = 0; this.score = 0; this.wrong = 0;
    this.hints = HINTS_PER_LEVEL; this.hintTarget = null; this.hintT = 0;
    this.zoomI = 0; this.center = [IMAGE_W / 2, IMAGE_H / 2]; this.views = null;
    this.marks = [];                 // wrong guesses: [image x, image y, age]
    this.result = {};
  }
  startLevel(level) {
    this.level = level;
    this.resetRound();
    this.particles.clear();
    this.loader = generatePairSteps(this.session[level - 1], level, this.rng.randrange(2 ** 30));
    this.loadProgress = 0; this.shown = 0; this.pair = null;
    this.go("loading");
  }
  newSession() { this.session = this.store.newSession(this.rng); this.go("level_select"); }
  quit() { this.running = false; }

  // -- calibration -----------------------------------------------------------
  startCalibration() {
    this.calPoints = []; this.calSamples = []; this.calWaitMove = null;
    this.calMessage = "Stand on the glowing target and hold still";
    this.go("calibration");
  }
  updateCalibration(dt) {
    if (this.calPoints.length >= 4) return;
    const raw = this.raw, needs = this.adapter.needsCalibration;
    if (!raw) { this.calSamples = []; return; }
    if (!this.calSamples.length) this.calT = 0;
    const jitter = needs ? 70 : 30;  // sensor units are mm for LiDAR, logical pixels for the simulator
    if (this.calWaitMove) {
      if (dist(raw, this.calWaitMove) < jitter * 4) return;
      this.calWaitMove = null;
    }
    if (!needs && dist(raw, CAL_TARGETS[this.calPoints.length]) > 90) { this.calSamples = []; return; }
    if (this.calSamples.length && dist(raw, this.calSamples[0]) > jitter) this.calSamples = [];
    this.calSamples.push(raw); this.calT += dt;      // real time, so any refresh rate works
    if (this.calT < 1.3) return;
    const median = k => {
      const v = this.calSamples.map(p => p[k]).sort((a, b) => a - b), m = v.length >> 1;
      return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
    };
    const point = [median(0), median(1)];
    this.calPoints.push(point);
    this.calSamples = []; this.calWaitMove = point;
    this.audio.play("calibrate");
    this.particles.burst(...CAL_TARGETS[this.calPoints.length - 1], 30);
    if (this.calPoints.length === 4) {
      const h = solveHomography(this.calPoints, CAL_TARGETS);
      const farApart = this.calPoints.every((a, i) => this.calPoints.slice(i + 1).every(b => dist(a, b) > jitter * 4));
      if (!h || !farApart) {
        this.calPoints = [];
        this.calMessage = "Those points were too close together. Try again.";
        return;
      }
      if (needs) {
        this.homography = h;
        this.store.calibration[this.adapter.name] = h;
        this.store.save();
        this.filter.reset();
        this.calMessage = "Calibration saved!";
      } else this.calMessage = "Practice complete. The simulator needs no calibration.";
      this.go("calibration");
    }
  }

  // -- gameplay --------------------------------------------------------------
  viewRect() {
    const z = ZOOMS[this.zoomI], w = IMAGE_W / z, h = IMAGE_H / z;
    this.center[0] = clamp(this.center[0], w / 2, IMAGE_W - w / 2);
    this.center[1] = clamp(this.center[1], h / 2, IMAGE_H - h / 2);
    return {x: int(this.center[0] - w / 2), y: int(this.center[1] - h / 2), w: int(w), h: int(h)};
  }
  cardToImage(p) {
    for (const cx of CARD_X) {
      if (cx <= p[0] && p[0] < cx + CARD_IMG_W && CARD_Y <= p[1] && p[1] < CARD_Y + CARD_IMG_H) {
        const v = this.viewRect();
        return [v.x + (p[0] - cx) / CARD_IMG_W * v.w, v.y + (p[1] - CARD_Y) / CARD_IMG_H * v.h];
      }
    }
    return null;
  }
  imageToCard(x, y, card) {
    const v = this.viewRect(), k = CARD_IMG_W / v.w;
    return [CARD_X[card] + (x - v.x) * k, CARD_Y + (y - v.y) * k, k];
  }
  guess(p) {
    const img = this.cardToImage(p);
    if (!img || !this.pair) return;
    const tol = 26 / ZOOMS[this.zoomI];
    for (const d of this.pair.diffs) {
      const [x, y, w, h] = d.box;
      if (x - tol <= img[0] && img[0] <= x + w + tol && y - tol <= img[1] && img[1] <= y + h + tol) {
        if (d.found) return;         // no penalty for standing on a solved spot
        d.found = true; d.at = now();
        this.score += 100;
        this.audio.play("correct");
        for (const card of [0, 1]) {
          const [sx, sy] = this.imageToCard(x + w / 2, y + h / 2, card);
          this.particles.burst(sx, sy, 36);
        }
        if (d === this.hintTarget) this.hintTarget = null;
        if (this.pair.diffs.every(q => q.found)) this.finish(true);
        return;
      }
    }
    this.wrong++;
    this.score = Math.max(0, this.score - 25);
    this.marks.push([img[0], img[1], 0]);
    this.audio.play("wrong");
  }
  foundCount() { return this.pair.diffs.filter(d => d.found).length; }
  finish(won) {
    const total = LEVELS[this.level][1], bonus = won ? int(this.timeLeft) * 5 : 0;
    this.score += bonus;
    let stars = 0;
    if (won) {
      stars = 1 + (this.timeLeft > total * 0.35 ? 1 : 0) + (this.wrong <= 2 && this.hints === HINTS_PER_LEVEL ? 1 : 0);
      const st = this.store, key = String(this.level);
      st.best[key] = Math.max(st.best[key] || 0, this.score);
      st.stars[key] = Math.max(st.stars[key] || 0, stars);
      st.unlocked = Math.max(st.unlocked, Math.min(5, this.level + 1));
    }
    this.store.save();
    this.result = {won, stars, bonus, found: this.foundCount(), total: this.pair.diffs.length, starsPlayed: 0};
    this.audio.play(won ? "level_win" : "level_fail");
    if (won) this.particles.burst(LOGICAL_W / 2, 330, 220, 700);
    this.go("result");
  }
  useHint() {
    if (!this.pair || this.hints <= 0 || this.hintTarget) return;
    const left = this.pair.diffs.filter(d => !d.found);
    if (!left.length) return;
    this.hints--;
    this.score = Math.max(0, this.score - 50);
    this.hintTarget = this.rng.choice(left);
    this.hintT = 4;
    const [x, y, w, h] = this.hintTarget.box;
    this.center = [x + w / 2, y + h / 2];   // keeps the hinted spot inside the zoomed view
    this.views = null;
    this.audio.play("hint");
  }
  zoom(step) {
    const z = clamp(this.zoomI + step, 0, ZOOMS.length - 1);
    if (z !== this.zoomI) { this.zoomI = z; this.views = null; this.audio.play(step > 0 ? "zoom_in" : "zoom_out"); }
  }
  pan(dx, dy) {
    if (!this.zoomI) return;
    const v = this.viewRect();
    this.center[0] += dx * v.w * 0.3; this.center[1] += dy * v.h * 0.3;
    this.views = null;
    this.audio.play("pan");
  }
  pause() { this.audio.play("pause"); this.go("pause"); }
  resume() { this.audio.play("resume"); this.go("play"); }

  toggleFullscreen() {
    const s = this.store.settings; s.fullscreen = !document.fullscreenElement;
    if (s.fullscreen) enterFullscreen(); else document.exitFullscreen();
  }
  // -- layout (buttons per screen) -------------------------------------------
  layout() {
    const B = (key, x, y, w, h, label, action, color = BLUE, o = {}) =>
      ({key, x, y, w, h, label, action, color, enabled: true, size: 56, sub: "", sound: "select", ...o});
    const menu = () => this.go("menu"), s = this.state, back = {sound: "back"};
    if (s === "menu") return [
      B("play", 500, 440, 600, 180, "PLAY", () => this.go("level_select"), GREEN, {size: 116}),
      B("quit", 1340, 870, 220, 90, "QUIT", () => this.quit(), RED, {size: 44})];
    if (s === "level_select") {
      const out = [1, 2, 3, 4, 5].map(i => {
        const locked = i > this.store.unlocked;
        return B(`lv${i}`, 70 + (i - 1) * 298, 360, 268, 300, `LEVEL ${i}`, () => this.startLevel(i),
          [GREEN, TEAL, BLUE, PURPLE, ORANGE][i - 1], {enabled: !locked,
            sub: locked ? "LOCKED" : `${LEVELS[i][0]} differences  |  ${this.store.stars[i] || 0}/3 stars`});
      });
      return out.concat([B("back", 60, 860, 260, 100, "BACK", menu, RED, back),
        B("new", 1180, 860, 360, 100, "NEW PICTURES", () => this.newSession(), ORANGE, {size: 48})]);
    }
    if (s === "calibration")
      return [B("back", 660, 800, 280, 100, this.calPoints.length === 4 ? "DONE" : "CANCEL", menu, RED, back)];
    if (s === "play") return [B("hint", 610, 836, 380, 124, `HINT ${this.hints}`, () => this.useHint(), GREEN,
      {enabled: this.hints > 0, size: 64, sound: null})];
    if (s === "pause") return [
      B("resume", 560, 340, 480, 130, "RESUME", () => this.resume(), GREEN, {size: 76, sound: null}),
      B("restart", 560, 510, 480, 110, "RESTART", () => this.startLevel(this.level)),
      B("menu", 560, 660, 480, 110, "MAIN MENU", menu, RED, back)];
    if (s === "result") {
      const won = this.result.won;
      const out = [B("menu", 260, 800, 300, 110, "MENU", menu, RED, back),
        B("again", 650, 800, 300, 110, won ? "REPLAY" : "TRY AGAIN", () => this.startLevel(this.level), ORANGE)];
      if (won && this.level < 5) out.push(B("next", 1040, 800, 300, 110, "NEXT", () => this.startLevel(this.level + 1), GREEN));
      else if (won) out.push(B("final", 1040, 800, 300, 110, "TROPHY", () => this.showFinal(), GREEN));
      return out;
    }
    if (s === "final") return [B("menu", 420, 820, 300, 110, "MENU", menu, RED, back),
      B("again", 860, 820, 360, 110, "NEW SESSION", () => this.newSession(), GREEN)];
    return [];
  }
  showFinal() { this.audio.play("achievement"); this.go("final"); }

  // -- input -----------------------------------------------------------------
  press(b) {
    if (!b.enabled) return;
    if (b.sound) this.audio.play(b.sound);
    const state = this.state;
    b.action();
    if (this.state === state && this.running) this.buttons = this.layout();
  }
  buttonAt(p) {
    if (!p) return null;
    const x = int(p[0]), y = int(p[1]);
    return this.buttons.find(b => b.enabled && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) || null;
  }
  click(p) {                         // also works for an operator in LiDAR mode
    if (this.adapter instanceof SimulatorAdapter) this.adapter.pos = p;
    const b = this.buttonAt(p);
    if (this.state === "calibration" && this.calPoints.length < 4) { if (b) this.press(b); return; }
    if (b) this.press(b);
    else if (this.state === "play") this.guess(p);
    else return;
    this.dwell.reset(p);
  }
  key(k) {                           // returns true when the key was used
    k = k.length === 1 ? k.toLowerCase() : k;
    if (k === "F3") this.debug = !this.debug;
    else if (k === "F11") this.toggleFullscreen();
    else if (k === "b") this.adapter.relearn();
    else if (k === "c" && this.state === "menu") this.startCalibration();
    else if (k === "Escape") {
      const back = {play: () => this.pause(), pause: () => this.resume(), menu: () => this.quit()};
      (back[this.state] || (() => this.go("menu")))();
    } else if ((this.state === "play" || this.state === "pause") && k === "p") {
      if (this.state === "play") this.pause(); else this.resume();
    } else if (this.state === "play") {
      const actions = {h: () => this.useHint(), "=": () => this.zoom(1), "+": () => this.zoom(1), "-": () => this.zoom(-1),
        ArrowLeft: () => this.pan(-1, 0), ArrowRight: () => this.pan(1, 0),
        ArrowUp: () => this.pan(0, -1), ArrowDown: () => this.pan(0, 1)};
      if (!Object.hasOwn(actions, k)) return false;
      actions[k]();
      this.buttons = this.layout();
    } else return false;
    return true;
  }
  updatePointer(dt) {
    let p = this.raw = this.adapter.read();
    if (p && this.adapter.needsCalibration) p = this.homography ? applyHomography(this.homography, p) : null;
    if (p && !(p[0] >= -60 && p[0] <= LOGICAL_W + 60 && p[1] >= -60 && p[1] <= LOGICAL_H + 60)) p = null;
    if (!p) { this.filter.reset(); this.pointer = null; } else this.pointer = this.filter.apply(p, dt);
  }

  // -- update ----------------------------------------------------------------
  update(dt) {
    this.stateT += dt;
    this.updatePointer(dt);
    this.particles.update(dt);
    this.audio.setMusic(["play", "countdown", "pause", "loading"].includes(this.state) ? "game" : "menu");
    this.audio.update();
    const s = this.state;
    if (this.heroSteps) { const r = this.heroSteps.next(); if (r.done) { this.hero = r.value; this.heroSteps = null; if (params.has("host") && s === "splash") this.begin(); } }
    if (s === "calibration") this.updateCalibration(dt);
    else if (s === "loading") this.updateLoading();
    else if (s === "countdown") {
      if (this.stateT >= COUNTDOWN_S) { this.audio.play("go"); this.go("play"); }
      else if (Math.ceil(COUNTDOWN_S - this.stateT) !== Math.ceil(COUNTDOWN_S - this.stateT + dt)) this.audio.play("countdown");
    } else if (s === "play") {
      this.timeLeft -= dt;
      this.marks = this.marks.map(([x, y, a]) => [x, y, a + dt]).filter(m => m[2] < 1);
      if (this.hintTarget) { this.hintT -= dt; if (this.hintT <= 0) this.hintTarget = null; }
      if (this.timeLeft <= 0) { this.timeLeft = 0; this.finish(false); }
    } else if (s === "result") {
      const shown = this.stateT > 0.4 ? Math.min(this.result.stars, int((this.stateT - 0.4) / 0.45) + 1) : 0;
      if (shown > this.result.starsPlayed) { this.result.starsPlayed = shown; this.audio.play("star"); }
    } else if (s === "final" && int(this.stateT * 2) !== int((this.stateT - dt) * 2)) {
      this.particles.burst(this.rng.randrange(200, 1400), this.rng.randrange(150, 500), 60);
    }
    this.updateDwell(dt);
  }
  updateDwell(dt) {
    if (this.state === "calibration" && this.calPoints.length < 4 && this.adapter.needsCalibration)
      return;                        // the foot position is not mapped yet
    const b = this.buttonAt(this.pointer);
    let key = b ? b.key : null;
    if (key === null && this.state === "play" && this.pointer && this.cardToImage(this.pointer)) key = "board";
    const previous = this.dwell.key;
    const need = this.store.settings.dwell * (key === "board" ? 1.2 : 1);
    const fired = this.dwell.update(this.pointer, key, need, dt);
    if (this.dwell.key && this.dwell.key !== previous && this.dwell.key !== "board") this.audio.play("hover");
    else if (this.dwell.key && this.dwell.progress > 0.5) this.audio.play("dwell_tick");
    if (fired) { if (b) this.press(b); else if (this.pointer) this.guess(this.pointer); }
  }
  updateLoading() {
    if (!this.loader) {
      if (this.pair && this.stateT > 0.5) { this.go("countdown"); this.audio.play("countdown"); }
      return;
    }
    if (this.stateT < 0.05) return;  // show the loading screen before the first heavy step
    let item;
    try {
      item = this.loader.next().value;
      if (item === undefined) throw new Error("pair generator ended without a result");
    } catch (e) {
      console.error("[loading]", e);
      this.loader = null;
      this.go("level_select");
      return;
    }
    if (typeof item === "number") { this.loadProgress = item; return; }
    this.pair = item; this.loader = null; this.loadProgress = 1;
    this.timeLeft = LEVELS[this.level][1];
    this.store.markSeen(item.scene.sceneId);
    this.store.save();
  }

  // -- drawing ---------------------------------------------------------------
  label(text, size, [x, y], style = WHITE, anchor = "center", role) {
    const s = textSprite(String(text), size, style, role), ox = anchor === "midleft" ? 6 : anchor === "midright" ? s.w - 6 : s.w / 2;
    put(this.g, s, x - ox, y - s.h / 2);
  }
  panel(x, y, w, h, rim = [120, 150, 230], alpha = 0.72, radius = 26) {
    put(this.g, sprite(`p${w}|${h}|${rim}|${alpha}|${radius}`, w + 60, h + 60, g => {
      g.save(); g.shadowColor = "rgba(0,0,12,.6)"; g.shadowBlur = 24 * VIEW.k; g.shadowOffsetY = 8 * VIEW.k; fillRound(g, 30, 30, w, h, radius, "#000"); g.restore();
      g.globalCompositeOperation = "destination-out"; fillRound(g, 30, 30, w, h, radius, "#000"); g.globalCompositeOperation = "source-over";
      fillRound(g, 30, 30, w, h, radius, vgradient(g, 30, 30 + h, `rgba(34,42,84,${alpha})`, `rgba(10,13,36,${alpha + 0.12})`));
      fillRound(g, 32, 32, w - 4, Math.min(h * 0.45, 60), radius - 2, vgradient(g, 30, 30 + Math.min(h * 0.45, 60), "rgba(255,255,255,.16)", "rgba(255,255,255,.01)"));
      strokeRound(g, 30, 30, w, h, radius, 2.5, vgradient(g, 30, 30 + h, css(shade(rim, 1.6), 0.95), css(rim, 0.35)));
    }), x - 30, y - 30);
  }
  drawButton(b) {
    const g = this.g, hot = this.dwell.key === b.key, c = b.enabled ? b.color : [92, 98, 122], k = hot ? 1.03 + 0.008 * Math.sin(this.stateT * 7) : 1, icon = b.key.startsWith("lv") && b.key.slice(2);
    if (hot) glow(g, b.x + b.w / 2, b.y + b.h / 2, b.w * 0.72, c, 0.55);
    put(g, sprite(`b${b.w}|${b.h}|${c}|${hot}|${b.label}|${b.sub}|${b.size}|${b.enabled}`, b.w + 60, b.h + 70, s => {
      const x = 30, y = 28, w = b.w, h = b.h, r = Math.min(30, h * 0.32);
      s.save(); s.shadowColor = "rgba(0,0,12,.65)"; s.shadowBlur = 20 * VIEW.k; s.shadowOffsetY = 8 * VIEW.k; fillRound(s, x, y + 9, w, h, r, css(shade(c, 0.34))); s.restore();
      fillRound(s, x, y, w, h, r, vgradient(s, y, y + h, css(shade(c, 1.28)), css(c), css(shade(c, 0.72)))); fillRound(s, x + 7, y + 5, w - 14, h * 0.42, r * 0.8, vgradient(s, y, y + h * 0.45, "rgba(255,255,255,.55)", "rgba(255,255,255,.06)"));
      const gr = s.createRadialGradient(x + w / 2, y + h, 0, x + w / 2, y + h, w * 0.55); gr.addColorStop(0, css(shade(c, 1.6), 0.5)); gr.addColorStop(1, css(c, 0)); s.save(); s.beginPath(); s.roundRect(x, y, w, h, r); s.clip(); s.fillStyle = gr; s.fillRect(x, y, w, h); s.restore();
      strokeRound(s, x, y, w, h, r, hot ? 5 : 3, hot ? "#fff" : vgradient(s, y, y + h, css(shade(c, 1.8)), css(shade(c, 0.6)))); strokeRound(s, x + 4, y + 4, w - 8, h - 8, r - 4, 1, "rgba(255,255,255,.25)");
      const t = (label, size, cy, col, role) => { let px = size * 0.72; s.font = fontOf(role, px); const tw = s.measureText(label).width; if (tw > w - 36) { px *= (w - 36) / tw; s.font = fontOf(role, px); } s.textAlign = "center"; s.shadowColor = "rgba(0,0,20,.55)"; s.shadowBlur = 4 * VIEW.k; s.shadowOffsetY = 3 * VIEW.k; s.fillStyle = col; s.fillText(label, x + w / 2, cy + px * 0.35); s.shadowColor = "transparent"; };
      if (b.sub) { t(b.label, b.size, y + h - 82, "#fff", "btn"); t(b.sub, 30, y + h - 34, b.enabled ? "#ffe9a8" : "#c4cadc", "info"); } else t(b.label, b.size, y + h / 2, "#fff", "btn");
    }), b.x - 30, b.y - 28, k);
    if (icon) { const im = levelIcon(+icon), bob = b.enabled ? 5 * Math.sin(this.stateT * 2 + icon * 1.1) : 0; g.globalAlpha = b.enabled ? 1 : 0.35; g.drawImage(im, b.x + b.w / 2 - 88, b.y + 6 + bob, 176, 176); g.globalAlpha = 1; if (!b.enabled) { const x = b.x + b.w / 2, y = b.y + 96; circle(g, x, y - 18, 20, "#e8ecfa", 8); fillRound(g, x - 30, y - 12, 60, 46, 9, "#e8ecfa"); circle(g, x, y + 8, 6, "#3a4264"); } }
    if (hot && this.dwell.progress > 0) { const w = b.w - 44; fillRound(g, b.x + 22, b.y + b.h - 17, w, 9, 5, "rgba(0,0,20,.45)"); fillRound(g, b.x + 22, b.y + b.h - 17, Math.max(9, w * this.dwell.progress), 9, 5, "#ffe27a"); }
  }
  drawStar(x, y, r, filled, pop = 1) {
    if (filled) glow(this.g, x, y, r * 1.9, GOLD, 0.5);
    put(this.g, sprite(`s${r}|${filled}`, 2 * r + 24, 2 * r + 24, g => {
      const m = r + 12, pts = (R, q) => range(10).map(i => { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * q : R; return [m + Math.cos(a) * rr, m + r * 0.05 + Math.sin(a) * rr]; }), c = filled ? [255, 184, 28] : [74, 82, 122];
      g.lineJoin = "round"; g.save(); g.shadowColor = "rgba(0,0,12,.7)"; g.shadowBlur = 10 * VIEW.k; g.shadowOffsetY = 4 * VIEW.k; polygon(g, pts(r, 0.5), css(shade(c, 0.45))); polygon(g, pts(r, 0.5), css(shade(c, 0.45)), r * 0.2); g.restore();
      const p = pts(r * 0.94, 0.5); for (let i = 0; i < 10; i++) { const a = p[i], b = p[(i + 1) % 10], l = -((a[0] + b[0]) / 2 - m) * 0.6 - ((a[1] + b[1]) / 2 - m) * 0.8; polygon(g, [[m, m + r * 0.05], a, b], css(shade(c, clamp(1 + l / r * 0.75, 0.62, 1.75)))); polygon(g, [[m, m + r * 0.05], a, b], css(shade(c, clamp(1 + l / r * 0.75, 0.62, 1.75))), 0.7); }
    }), x - r - 12, y - r - 12, pop);
  }
  // Frames and pictures: painted into the still layer, not every frame.
  drawPictures(g) {
    const v = this.viewRect();
    if (!this.views) this.views = [this.pair.left, this.pair.right].map(img => { const [cv, c] = makeCanvas(S(CARD_IMG_W), S(CARD_IMG_H)); c.drawImage(img, v.x, v.y, v.w, v.h, 0, 0, cv.width, cv.height); return cv; });
    const F = 14, frame = sprite("frame", CARD_IMG_W + 2 * F + 60, CARD_IMG_H + 2 * F + 60, s => {
      const w = CARD_IMG_W + 2 * F, h = CARD_IMG_H + 2 * F; s.save(); s.shadowColor = "rgba(0,0,10,.8)"; s.shadowBlur = 26 * VIEW.k; s.shadowOffsetY = 10 * VIEW.k; fillRound(s, 30, 30, w, h, 20, "#000"); s.restore();
      const gr = s.createLinearGradient(30, 30, 30 + w, 30 + h); ["#fff3c4", "#e2a63c", "#8a5312", "#f7d272", "#a8691c", "#ffe9a6"].forEach((c, i) => gr.addColorStop(i / 5, c)); fillRound(s, 30, 30, w, h, 20, gr);
      strokeRound(s, 31, 31, w - 2, h - 2, 19, 2, "rgba(255,255,255,.55)"); strokeRound(s, 30 + F - 4, 30 + F - 4, w - 2 * F + 8, h - 2 * F + 8, 9, 4, "rgba(60,30,4,.75)");
    });
    CARD_X.forEach((cx, card) => {
      put(g, frame, cx - F - 30, CARD_Y - F - 30);
      g.save(); g.beginPath(); g.roundRect(cx, CARD_Y, CARD_IMG_W, CARD_IMG_H, 7); g.clip(); g.drawImage(this.views[card], cx, CARD_Y, CARD_IMG_W, CARD_IMG_H); g.restore();
    });
  }
  drawCards() {
    const g = this.g;
    CARD_X.forEach((cx, card) => {
      g.save(); g.beginPath(); g.roundRect(cx, CARD_Y, CARD_IMG_W, CARD_IMG_H, 7); g.clip();
      for (const d of this.pair.diffs) {
        const [x, y, w, h] = d.box, [sx, sy, k] = this.imageToCard(x + w / 2, y + h / 2, card), rad = int(Math.max(w, h) * k * 0.5) + 6;
        if (d.found) {
          const t = clamp((now() - (d.at || 0)) / 0.45, 0, 1), e = 1 - (1 - t) ** 3; g.lineCap = "round";
          for (const [lw, col] of [[15, "rgba(40,255,140,.25)"], [10, "rgba(6,40,24,.85)"], [6, "#4dff9d"], [2, "#e6fff0"]]) { g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); g.arc(sx, sy, rad * (1.35 - 0.35 * e), -Math.PI / 2, -Math.PI / 2 + TAU * e); g.stroke(); }
          const q = clamp((now() - (d.at || 0) - 0.25) / 0.25, 0, 1), bx = sx + rad * 0.72, by = sy - rad * 0.72, r = 17 * q; if (r > 1) { circle(g, bx, by, r + 2, "#063c22"); circle(g, bx, by, r, "#2fd67c"); g.strokeStyle = "#fff"; g.lineWidth = 4.5 * q; g.beginPath(); g.moveTo(bx - r * 0.45, by); g.lineTo(bx - r * 0.1, by + r * 0.4); g.lineTo(bx + r * 0.5, by - r * 0.38); g.stroke(); }
        } else if (d === this.hintTarget) {    // approximate, pulsing
          const r = int(rad * (1.5 + 0.2 * Math.sin(this.stateT * 8))); glow(g, sx + 18, sy - 14, r * 1.4, GOLD, 0.35); circle(g, sx + 18, sy - 14, r + 3, "rgba(60,30,0,.6)", 14); circle(g, sx + 18, sy - 14, r, "#ffd75a", 8);
        }
      }
      for (const [x, y, age] of this.marks) {
        const [sx, sy] = this.imageToCard(x, y, card), n = 24 + age * 12; g.globalAlpha = clamp(2.2 - age * 2.2, 0, 1); g.lineCap = "round";
        for (const [lw, col] of [[17, "rgba(60,0,8,.8)"], [10, "#ff4a58"], [3, "#ffd2d6"]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(sx - n, sy - n); g.lineTo(sx + n, sy + n); g.moveTo(sx + n, sy - n); g.lineTo(sx - n, sy + n); g.stroke(); } g.globalAlpha = 1;
      }
      g.restore(); g.lineCap = "butt";
    });
  }
  drawHud() {
    const g = this.g, total = LEVELS[this.level][1], secs = Math.ceil(this.timeLeft), n = this.pair.diffs.length, found = this.foundCount(), low = secs <= 20, t = clamp(this.timeLeft / total, 0, 1);
    const x = 868, w = 330; fillRound(g, x, 45, w, 24, 12, "rgba(0,0,20,.6)"); if (t > 0.01) { g.save(); g.beginPath(); g.rect(x, 45, w * t, 24); g.clip(); const c = low ? RED : t < 0.5 ? ORANGE : GREEN; put(g, sprite(`bar${c}`, w, 24, s => { fillRound(s, 0, 0, w, 24, 12, vgradient(s, 0, 24, css(shade(c, 1.6)), css(c), css(shade(c, 0.7)))); }), x, 45); g.restore(); }
    this.label(`${int(secs / 60)}:${String(secs % 60).padStart(2, "0")}`, low ? 62 + 4 * int(1 + Math.sin(this.stateT * 8)) : 62, [1272, 57], low ? [255, 100, 104] : WHITE, "center", "timer"); this.label(`${this.score}`, 60, [1552, 57], [120, 240, 170], "midright", "timer");
    for (let i = 0; i < n; i++) this.drawStar(800 + (i - (n - 1) / 2) * 68, 773, 26, i < found);
    if (this.zoomI) this.label(`ZOOM ${ZOOMS[this.zoomI]}x`, 40, [46, 773], WHITE, "midleft");
  }
  drawCursor() {
    if (!this.pointer) return;
    const g = this.g, [x, y] = this.pointer, p = this.dwell.progress; glow(g, x, y, 62, [90, 200, 255], 0.5);
    circle(g, x, y, 28, "rgba(4,10,34,.7)", 9); circle(g, x, y, 27, "#fff", 4); circle(g, x, y, 7, "#ffd75a");
    if (p > 0) { g.lineCap = "round"; for (const [lw, col] of [[15, "rgba(40,20,0,.6)"], [10, "#ffc83c"], [3, "#fff6d0"]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(x, y, 42, -Math.PI / 2, -Math.PI / 2 + TAU * p); g.stroke(); } g.lineCap = "butt"; }
  }
  rays(x, y, a = 0.3) {
    const s = sprite("rays", 800, 800, g => { const gr = g.createRadialGradient(400, 400, 0, 400, 400, 400); gr.addColorStop(0, "rgba(255,220,120,.9)"); gr.addColorStop(1, "rgba(255,190,70,0)"); g.fillStyle = gr; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(400, 400); g.arc(400, 400, 400, i * TAU / 16, i * TAU / 16 + 0.2); g.fill(); } }), g = this.g;
    g.save(); g.translate(x, y); g.rotate(this.stateT * 0.12); g.globalAlpha = a; g.drawImage(s.cv, -1000, -1000, 2000, 2000); g.restore();
  }
  drawBackdrop() {                   // always fills the complete screen, also outside the 16:10 game area
    const g = this.g, s = this.state, soft = !["menu", "splash"].includes(s), art = this.pair && !["menu", "level_select", "splash"].includes(s) ? this.pair.right : this.hero, id = `${soft}|${VIEW.epoch}`;
    const vw = VIEW.w / VIEW.k, vh = VIEW.h / VIEW.k, vx = -VIEW.x / VIEW.k, vy = -VIEW.y / VIEW.k;
    if (!art) { put(g, sprite("night", 160, 100, c => { c.fillStyle = vgradient(c, 0, 100, "#1c1650", "#0c4a70"); c.fillRect(0, 0, 160, 100); }), 0, 0); g.drawImage(UI.get("night").cv, vx, vy, vw, vh); return; }
    if (this.backArt !== art || this.backId !== id) {
      this.backArt = art; this.backId = id; const W2 = Math.round(VIEW.w * 1.06), H2 = Math.round(VIEW.h * 1.06), [cv, c] = makeCanvas(W2, H2), k = Math.max(W2 / IMAGE_W, H2 / IMAGE_H), w = IMAGE_W * k, h = IMAGE_H * k; let src = art;
      if (soft) for (const q of [200, 50, 130]) { const [a, b] = makeCanvas(q, q * 0.75); b.drawImage(src, 0, 0, a.width, a.height); src = a; }
      c.drawImage(src, (W2 - w) / 2, (H2 - h) * (soft ? 0.5 : 0.35), w, h); c.fillStyle = soft ? "rgba(8,10,40,.52)" : "rgba(8,10,40,.16)"; c.fillRect(0, 0, W2, H2);
      const gr = c.createRadialGradient(W2 / 2, H2 / 2, H2 * 0.3, W2 / 2, H2 / 2, W2 * 0.62); gr.addColorStop(0, "rgba(4,5,26,0)"); gr.addColorStop(1, "rgba(4,5,26,.72)"); c.fillStyle = gr; c.fillRect(0, 0, W2, H2); this.back = cv;
    }
    if (soft) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.back, Math.round((VIEW.w - this.back.width) / 2), Math.round((VIEW.h - this.back.height) / 2)); g.restore(); }
    else { const t = now() * 0.12; g.drawImage(this.back, vx - vw * 0.03 * (1 + Math.sin(t)), vy - vh * 0.03 * (1 + Math.cos(t * 0.8)), vw * 1.06, vh * 1.06); }
    if (s !== "play") for (let i = 0; i < 26; i++) { const q = i * 1.618, x = vx + ((q * 0.37 + now() * 0.006 * (1 + i % 3)) % 1) * vw, y = vy + (1 - (q * 0.71 + now() * 0.012 * (1 + i % 4)) % 1) * vh; glow(g, x, y, 5 + (i % 5) * 5, i % 3 ? [255, 240, 190] : [170, 220, 255], 0.22 + 0.2 * Math.sin(now() * 1.3 + i)); }
  }
  draw() {
    const g = this.g, s = this.state, L = (...a) => this.label(...a), BLUISH = [200, 225, 255];
    g.globalAlpha = 1;
    if (s === "play") {                // everything that does not move is one ready-made picture
      if (!this.views || this.stillId !== VIEW.epoch) {
        this.stillId = VIEW.epoch; if (!this.still || this.still.canvas.width !== VIEW.w || this.still.canvas.height !== VIEW.h) this.still = makeCanvas(VIEW.w, VIEW.h)[1];
        const c = this.g = this.still, n = this.pair.diffs.length; c.setTransform(VIEW.k, 0, 0, VIEW.k, VIEW.x, VIEW.y); this.drawBackdrop();
        this.panel(16, 14, 1568, 88); L(`LEVEL ${this.level}`, 58, [46, 57], GOLD, "midleft"); L(`${this.pair.scene.category}: ${this.pair.scene.name}`, 40, [262, 57], WHITE, "midleft"); L("SCORE", 32, [1372, 57], [180, 200, 240], "midleft"); this.panel(800 - n * 34 - 26, 738, n * 68 + 52, 74, [255, 204, 90]);
        this.drawPictures(c); this.g = g;
      }
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.still.canvas, 0, 0); g.setTransform(VIEW.k, 0, 0, VIEW.k, VIEW.x, VIEW.y);
    } else { g.setTransform(VIEW.k, 0, 0, VIEW.k, VIEW.x, VIEW.y); this.drawBackdrop(); }
    if (s === "splash") {
      this.panel(150, 250, 1300, 420, [255, 204, 90], 0.6); L("SPOT THE DIFFERENCE", 176, [800, 370], "rainbow"); L("LOOK.  FIND.  WIN!", 80, [800, 490], GOLD);
      g.globalAlpha = 0.65 + 0.35 * Math.sin(this.stateT * 4); L(this.hero ? "TAP ANYWHERE TO START" : "LOADING...", 64, [800, 594]); g.globalAlpha = 1;
    } else if (s === "menu") {
      const y = 150 + 6 * Math.sin(this.stateT * 1.6); glow(g, 800, 170, 640, [10, 10, 44], 0.75); L("SPOT THE DIFFERENCE", 190, [800, y], "rainbow");
      L("LOOK.  FIND.  WIN!", 80, [800, 262], GOLD); L("Myra Academy LiDAR Interactive Floor", 38, [800, 326]);
      L("Stand on PLAY to start", 44, [800, 690]);
    } else if (s === "level_select") {
      L("CHOOSE A LEVEL", 140, [800, 160], "rainbow"); L(`Picture set ${this.store.cycles + 1}: ${this.store.seen.length}/50 seen`, 40, [800, 264]);
      for (let i = 1; i < 6; i++) { this.panel(104 + (i - 1) * 298, 682, 200, 56, GOLD); L(`Best ${this.store.best[i] || 0}`, 38, [204 + (i - 1) * 298, 710], GOLD); }
    } else if (s === "calibration") {
      this.panel(300, 180, 1000, 580); L("CALIBRATION", 130, [800, 270], "rainbow"); L(this.calMessage, 46, [800, 390]); L(this.adapter.status(), 34, [800, 446], BLUISH); L(`${this.calPoints.length}/4 points`, 64, [800, 540], GOLD);
      if (this.calPoints.length < 4) {
        const [tx, ty] = CAL_TARGETS[this.calPoints.length], q = 5 * Math.sin(this.stateT * 6); glow(g, tx, ty, 150, [255, 120, 90], 0.8); for (const [r, col] of [[74, "#fff"], [54, "#f0404e"], [34, "#fff"], [14, "#f0404e"]]) circle(g, tx, ty, r + q, col);
        if (this.calSamples.length) { fillRound(g, 600, 620, 400, 24, 12, "rgba(0,0,20,.6)"); fillRound(g, 600, 620, Math.max(24, 400 * clamp(this.calT / 1.3, 0, 1)), 24, 12, css(GREEN)); }
      }
    } else if (s === "loading") {
      this.panel(320, 300, 960, 330); L("GETTING YOUR PICTURES", 96, [800, 400], "rainbow"); const p = this.shown = (this.shown || 0) + (this.loadProgress - (this.shown || 0)) * 0.2;
      fillRound(g, 400, 510, 800, 46, 23, "rgba(0,0,20,.65)"); fillRound(g, 406, 516, Math.max(34, 788 * p), 34, 17, vgradient(g, 516, 550, "#b8ffd4", "#46d678", "#1e8f50")); L(`${Math.round(p * 100)}%`, 38, [800, 533]);
    } else if (s === "countdown") {
      const left = COUNTDOWN_S - this.stateT, n = Math.max(1, Math.ceil(left)), f = clamp(n - left, 0, 1); this.rays(800, 610, 0.35); L(`LEVEL ${this.level}`, 130, [800, 200], GOLD); L(`Find ${LEVELS[this.level][0]} differences`, 74, [800, 312]);
      const im = textSprite(String(n), 440, "rainbow"), k = 0.75 + 0.35 * (1 - (1 - clamp(f * 3, 0, 1)) ** 3) - 0.1 * f; g.lineCap = "round"; g.lineWidth = 14; g.strokeStyle = "rgba(0,0,20,.5)"; g.beginPath(); g.arc(800, 610, 220, 0, TAU); g.stroke(); g.strokeStyle = "#ffd75a"; g.beginPath(); g.arc(800, 610, 220, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - f)); g.stroke(); g.lineCap = "butt"; put(g, im, 800 - im.w / 2, 610 - im.h / 2, k);
    } else if (s === "play") { this.drawHud(); this.drawCards(); }
    else if (s === "pause") { L("PAUSED", 170, [800, 190], "rainbow"); this.panel(510, 300, 580, 510); }   // pictures stay hidden
    else if (s === "result") {
      const r = this.result; if (r.won) this.rays(800, 350); L(r.won ? "GREAT JOB!" : "TIME'S UP!", 180, [800, 140], "rainbow"); this.panel(450, 455, 700, 300);
      for (let i = 0; i < 3; i++) { const on = i < r.starsPlayed, t = clamp((this.stateT - 0.4 - i * 0.45) * 4, 0, 1); this.drawStar(800 + (i - 1) * 200, 335 - (i === 1 ? 24 : 0), 92, on, on ? 1.5 - 0.5 * t : 1); }
      L(`Found ${r.found} of ${r.total}`, 60, [800, 510]); L(`Time bonus ${r.bonus}`, 50, [800, 580], GOLD); L(`SCORE ${this.score}`, 100, [800, 684], [120, 240, 160]);
    } else if (s === "final") {
      const sum = o => Object.values(o).reduce((a, b) => a + b, 0); this.rays(800, 420, 0.45); L("CHAMPION SPOTTER!", 170, [800, 130], "rainbow"); g.drawImage(trophy(), 590, 212 + 6 * Math.sin(this.stateT * 2), 420, 420);
      L("All five levels complete", 62, [800, 690]); L(`Total best score ${sum(this.store.best)}   |   ${sum(this.store.stars)}/15 stars`, 50, [800, 760], GOLD);
    }
    for (const b of this.buttons) this.drawButton(b);
    this.particles.draw(g); if (s !== "splash") this.drawCursor();
    const fade = 1 - this.stateT / 0.22; if (fade > 0) { g.fillStyle = `rgba(4,5,26,${fade * 0.7})`; g.fillRect(-VIEW.x / VIEW.k, -VIEW.y / VIEW.k, VIEW.w / VIEW.k, VIEW.h / VIEW.k); }
    if (this.debug) this.drawDebug();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  drawDebug() {
    const ft = this.frameTimes.length ? this.frameTimes : [1 / 60], rep = this.pair ? this.pair.report : {};
    const fmt = p => p ? `(${p[0].toFixed(0)}, ${p[1].toFixed(0)})` : "none";
    const lines = [
      `FPS ${(ft.length / Math.max(1e-6, ft.reduce((a, b) => a + b, 0))).toFixed(1)}  worst frame ${(Math.max(...ft) * 1000).toFixed(1)} ms`,
      `state ${this.state}  t=${this.stateT.toFixed(1)}`,
      `input ${this.adapter.status()}`,
      `raw ${fmt(this.raw)}  filtered ${fmt(this.pointer)}`,
      `dwell ${this.dwell.key} ${Math.round(this.dwell.progress * 100)}%`,
      `calibrated ${!!this.homography || !this.adapter.needsCalibration}`,
      `particles ${this.particles.alive()}/${MAX_PARTICLES}  sprites ${UI.size}  ${VIEW.w}x${VIEW.h}`,
      `audio ${this.audio.ok ? this.audio.ctx.state : "off"}  session ${this.session}`,
      `verify outside=${rep.outside} masks=${rep.per_mask}`];
    this.panel(12, 130, 900, 30 + 32 * lines.length, [90, 200, 140], 0.85, 12);
    lines.forEach((t, i) => this.label(t, 30, [30, 160 + i * 32], GREEN, "midleft"));
    if (this.pair && this.state === "play") {
      this.g.strokeStyle = css(RED); this.g.lineWidth = 3;
      for (const {box: [x, y, w, h]} of this.pair.diffs) for (const card of [0, 1]) {
        const [sx, sy, k] = this.imageToCard(x, y, card);
        this.g.strokeRect(sx, sy, w * k, h * k);
      }
    }
  }
}

// ============================================================================
let game;
let canvas;
const normalizedToLogical = (x, y) => [
  (x * VIEW.w - VIEW.x) / VIEW.k,
  (y * VIEW.h - VIEW.y) / VIEW.k
];
const eventToLogical = event => {
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return [0, 0];
  return normalizedToLogical(
    (event.clientX - bounds.left) / bounds.width,
    (event.clientY - bounds.top) / bounds.height
  );
};
function fit() {
  if (!canvas || !canvas.width || !canvas.height) return;
  VIEW.w = canvas.width;
  VIEW.h = canvas.height;
  VIEW.k = Math.min(VIEW.w / LOGICAL_W, VIEW.h / LOGICAL_H);
  VIEW.x = (VIEW.w - LOGICAL_W * VIEW.k) / 2;
  VIEW.y = (VIEW.h - LOGICAL_H * VIEW.k) / 2;
  VIEW.epoch++;
  UI = new Map();
  if (game) {
    game.views = null;
    game.backArt = null;
    game.g.imageSmoothingQuality = "high";
  }
}

const icons = {};
function modelImage(size, material, draw) { const p = new Pen(size, size, [size * 0.08, size * 0.06, size * 0.84, size * 0.86], false, material); draw(p); const [cv, g] = makeCanvas(size, size); g.drawImage(p.finish({sky: [0.6, 0.72, 1], ground: [0.3, 0.28, 0.34], light: [2.6, 2.4, 2.1], fog: 0}), 0, 0); return cv; }
const levelIcon = i => icons[i] || (icons[i] = modelImage(300, MATERIAL_OF[["", "lion", "fish", "robot", "castle", "crown"][i]], p => { const k = ["", "lion", "fish", "robot", "castle", "crown"][i], a = PROPS[k].aspect; if (a < 1) p.sub((1 - a) / 2, 0, a, 1); else p.sub(0, (1 - 1 / a) / 2, 1, 1 / a); PROPS[k].draw(p, [[], [214, 100, 24], [255, 150, 40], [60, 130, 230], [140, 90, 220], [255, 190, 40]][i], [[], RED, [60, 130, 230], GOLD, [230, 90, 160], [230, 90, 160]][i]); }));
const trophy = () => icons.t || (icons.t = modelImage(620, "metal", p => {
  const c = [255, 186, 40]; for (const s of [-1, 1]) p.curve([[0.5 + s * 0.2, 0.18], [0.5 + s * 0.42, 0.14], [0.5 + s * 0.43, 0.36], [0.5 + s * 0.16, 0.48]], c, 0.055, 0.04);
  p.rect(0.27, 0.84, 0.46, 0.14, [84, 44, 26], 0.02, true, {mat: "wood"}); p.rect(0.38, 0.88, 0.24, 0.06, c, 0.01); p.oval(0.5, 0.83, 0.19, 0.035, c); p.curve([[0.5, 0.5], [0.5, 0.66], [0.5, 0.8]], c, 0.1, 0.16); p.ball(0.5, 0.63, 0.07, c);
  const side = [[0.5, 0.08], [0.66, 0.075], [0.78, 0.09], [0.77, 0.26], [0.71, 0.42], [0.61, 0.53], [0.5, 0.56]]; p.poly(side.concat(side.slice(1, -1).reverse().map(([x, y]) => [1 - x, y])), c, true, {bevel: 0.5}); p.oval(0.5, 0.085, 0.29, 0.035, shade(c, 1.2)); p.oval(0.5, 0.09, 0.25, 0.022, shade(c, 0.4), true, {shadow: 0}); p.star(0.5, 0.3, 0.12, [255, 236, 150], 5, {glow: 0.2});
}));


function enterFullscreen() {         // browsers only allow this right after a real click, touch or key press
  const el = document.documentElement, p = !document.fullscreenElement && el.requestFullscreen && el.requestFullscreen({navigationUI: "hide"});
  if (p) p.then(() => navigator.keyboard && navigator.keyboard.lock && navigator.keyboard.lock()).catch(() => {});
}

let fontLoadPromise;
function loadFonts() {
  if (!fontLoadPromise) {
    const fonts = Promise.all(Object.entries(FONT_DATA).map(async ([name, data]) => {
      try {
        const face = await new FontFace(`SD ${name}`, `url(data:font/woff2;base64,${data})`).load();
        document.fonts.add(face);
      } catch (error) {
        console.warn("[Spot the Difference font]", name, error);
      }
    }));
    fontLoadPromise = Promise.race([
      new Promise(resolve => setTimeout(resolve, 2500)),
      fonts
    ]);
  }
  return fontLoadPromise;
}
// Builds and checks every scene at every level (open with ?verify-all, read the console).
async function verifyAll(ids = range(50)) {
  let failures = 0;
  for (const id of ids) {
    const scene = makeScene(id);
    for (const level of [1, 2, 3, 4, 5]) { try { generatePair(id, level, id * 10 + level, scene); } catch (e) { failures++; console.error(e.message); } }
    console.log(`scene ${id + 1}/50 checked`); await new Promise(r => setTimeout(r));
  }
  console.log(`pair failures: ${failures}`); return failures;
}

// Fonts: Lilita One, Nunito, Poppins, Bungee (SIL Open Font License 1.1), reduced to the characters used.
const FONT_DATA = {
  "title": "d09GMgABAAAAABbUAA4AAAAAKNQAABZ+AAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGhYbhFIcGgZgADQRCArAAK9nATYCJAODAAuBQgAEIAWDZAcgGwIfo6KWs1rcKP6ZkMnVsTtgJCLKJLK1q5Qy8Ev57+/xd2tj4sIISWZ/oG3+O5CK4zhMosRMLCxUDDAwMGtixiLDRTv3daWrir8M/295ejnYu/utJZZyGEQFHkFEbQmmkST/p2+63qToTHsaqYOHnonu7rRZIIjnXObB33t3HsEspWopIrZyol8ONTxwTzmeJMnDkpPkYTz//+dKO7/EowoK2G2FAzS+rkIlL5M5ufnJAv9ZomRKyQKQXKUqKwGzW1gAlCXXGlFbW1dXYURZtzbMliQ18bgpTmFA3cdrlzF3n1aLYI6lvNcpDggApkkQIHuevz88ADoRF8jj2mQGKgsAMC5C91uDxACRTHACAFVxe/zrxaZVYIm1dtrjNXxE3JDMmDOcz+UDgk1GxYUrN568+PIXQC1GAhMy34X/toAVtbEz1kzKzSLbEuFBK4eSdulhAHbKjtQq0hRLR5YDkyDbjSKwCCJfgX+RqQVCbSsyyTY5b7X1QhBvRyyiBrQKsQAGMVNWIbJ/cBmmCIph9NiYcUwbLAsy6shUMFFuOtk2Z0tusaioaK4occDUQOLXi3tQyDjJYzx2/M2NeSFCEAURrZiWxSKpzvWsUmcpSCVZGrKMEiYKrkpnMDPokYGt+JeRHpEBkKmQRYNWZVZoKmUDKp5W4QguUFZ7BayCk5uQLZmHtC7+6QwAs4AL+fHyt9fe85WIYRkuKamgIdEzK1YJiC+PkPuRf49xiRZGYETwNUeA34KEWTAk1LOfoO2DXyExAXE4R8ALfojzEZMB/QjAfJh2MXHC67UTkRAgUQQQ2DOJJFWsMpwfCaIaIppGdoYwq48t4ih/onK5sRauZNJanmOQs7l8zEHB4lJ5VCpH7GhFlFkyeFwaDWeSWVSs4MYkVA86z+LsIWLRbQUyK4WtGJXwqTknRhVQnQU457CzFFnxrTIae5FJzfYTFk0koNucNHSMla4SUy2s6Sy6UGElZFvbcS1VXJVYdmhDIoUMsxUAdJ8GMz1L8Wbh4O07eMbgj4INYoRgmelvc1XORFdLy8pKmjlao+XhXSmex3XtMQWdBcUzSpWWnLTu1sGqXFTlkPZwth6UAd8H40WDxwBYFpjtsv41EiIIBD5cSPi2CASGWuAOFcvNwbbbIEyZR8Wh333jUYChjQSmldv/FC7I3ILia3Mmuiwr6bo8JpYmcJRawChOhorBXGP1Ag36GMu+oDtrtanaoLhf4FoxQD/bfobT2/Q6xaVizPPAt7PHtkuqDlal/ZWN3LfjocYgs6I7ORNyJ5jplr3hiaykuGNlqbkNEzqY2SywW9nO2mSBY8XKDASDQg4ZsoSk6nwieZ1Sy0nJgppR1C6wrNV0lZemF5ZjjAryg21DQiDDxwWOlcThD7IUH1X09oNVIfsrvd8843OIwULeVWaRwG1fGGARKsrJ2YiJUGAbHZu+Z+paTKzzTO89S28xPRrDbnVa8UkcekxSn8BkEtwUKOkJf+mWzypJCt5mI60jjtuOCCHbmOSEWzgWhiZLWBl+l1qs4tRM5qk8hopjPp8VKK1smyhDtXRUknVU+T8lEPgzsBtWN+Iemp41G3YrXpileF640vg7LuRr11S9nrRpei+U/HlmN+8V6BzT2CZpsrH3ap/PTjskKbKkQ4Q/76LTk9jnN1OAhiE23VNe/3Gp00QtO2c6RijuBDp1/d+ZI8TSbllZGu1aoHPh7p0c0zor6/ZQID2zp36JEVqcdW7WOVgFN5T6qpE+oKjdlHQivuvoPDXkjHUrtye6BQaSPDAV/HQutiZF3mSjOKELr1K1IwuwH0MijV/CHOMtUY5831jH/fA7qU2MxYJKnDwPFAsclQ3bqf+nFIHyQ5I84988mijw7qRmrgrV81nW7u3DynJJbsTkFId4QS49+Tb7IKZuTSK5nARdRVWwkRIy++uUmhG0+tMWajyqbh2Exu2enVUacsbbRc0nfmP59TDISdLYXwZQAh/foR49DLpMUv1arNmkKs5ZonK9lBEFzXL5EzSGyZJKHtWCEFbcCpESua6NfOyIZj0yfLyrTLSxyUzf9cR2ObP5Okc+7LcH1opdr5JINWYp/urh0cyhmjQq9mNN7rpJvo153RA8YqpyOrsMGarszC+5jeGqQkSHJ+d90qB4L+6RLsZlSFm1dd+x1CD4ayltN/CLL6n73GGvvuMUXeXIsisTQhd9U6TtRNuZ6gM+jK0yg/JBZwjMnbliqdRwnlsjkSJU400ELpRB9kvOF4Eog4VmFHmnSGs0q2ysMjv7iBfE03mxKHDsVWa06GYPnqTqVONqa0A+FlRnCKKxKefF1jtFZwcJN5Xns+rszCbicdFGMI9sp5lHhDgZlTaomL0GGhWHnG2mMRH18eiLGgPDJMbjq6/6HWNT/6hq7LsLnIsVCmCckaPRHAvNt2s0WHtSoavYq415r9+dvMCDiu0cyIOl24fJk+wDKO7M+Jy78tX7ipPGbc/NkmzTygkhKY0MMNwRB0iOS1HIcaJdoDaKr2bfRE/1l/CDOVPZc5XM3kO7MtlhwxjFdVt6RxsfiJ+jwDHDIjCd5VTRvPBlAj4YKU1J8dOFWKdJoaQWAMWupM1IsUpP5owXHZUkIwJlH1caYu3Itga2VuDVvmIhBlwC01DkhMjrDMXRXCycNCcUMTLyIUmz5O3LRp5+/zFjTGcsXpNTfHasuOZnp1H5LZPCM6xoi7gDSV3r08cqYKEovOsiipYnbmK/6iLfe1YxRDC0TMlH5GP+bj4d5T9fH4mGGF4Rwj8bxvlbJ7y8SC3leCsohCTN9Py+Iqthw3YeY/jCYiDVYhpyLifQwnNV7RKo+Dx0h4VUyeugIUmgfRTCp4KA7vTBZVqPlxp2IyXpZr8e5crClR941QCD+0aPRFupGkpC4doOSTdFzy12unmGJrfg6dGOkfA2HlIRFqtO5ZUPdaQvxQnLF38YUHEGCR0IPNqtmO0iv+pajc+WCpfE/ygVVqylsy7QIge1jphnPU9Jire19QmBB2bmMXFybep7GrqG5L1w/uMJ9w3GxLuFiHYZvnxBCHxprbqHOeYDmCdzYKLb9wGYnpZZWTojMHFWNx/AxEXFvhq+vqB4P5h7WiRJCij76MX28+fHfT32yv8nDI8fmTW+NO4bqfoHZ/MXrxi+WHvxqFHEE97gqTAF5t9MEBk3X0g2tiE46szr0gtdxmCLIWBrnhVedXuz09imgC2JlpaXFzh2xzOqZ9uHkNeaZeUND0Nd5Lkg34ZfebJJWdvkMb952tIfM+5UjIlm02rj1s1ah/ZpL70Ht/8D4wjVMrnYobQhVUasv045kV0+vpJ+nVg85eZdXkQqMs7fOcBKqTV4ZJHMt5iXTfWNRYwgzJdS62T5rH6MlnHQzelMzXn474xdeDitcIox73hqQePR8Lxwca9T729m2RseLZ9KV946gvk86JxKV9y+wvOBnLc0a5bHqF1CtdXNU1YEu0A3l1LGGm99W/mbyXWDaaGh0cNj6y61FBtRjdjUcWSHa8GIh+yZEuUS8Ajo3WR3c4iH3eBlyO3l5YezcBYOb9hgKb9ecda90m25CXYUbFo+/S1d8cg0VAV/bpjbX7VzfJTjn24tvyfDDlNQCr9nBNbLAIhWtAlwb6Z9YQMrrv568QIyP05d51uXgZ1+jPpEm1Po3wskPB9Ol4DYAi27rXaXARSEbN3G6wq1C+3ibevjnb3JOXmW17ddvGP71iFC68L8NTiSFjj10lTch0YM7oSLh2f+qOB/E1wjUA6T99AOk0BYTNEJRzSb/ZiY0Ns5S/Q6eZOSoYDjtDVDRb17/lvZX7VmYAPbJ32tV1qyl3GtjxGKuehF9FM1iAqkl7k8NIkBgwlyVmSJvfHp61S7i2FvhOaXGmFC+yRX3bOzma179OHnKVFJvwALt7PVriAs0DhwAq8SFEydnfvAMdudVk7xAb4uhuwe12PV+uj2ck23V0f+5KZu/XgXkDnRl9LDoYeRTBONl7O7zi53TFGaHkz0b6D0kGDeTrjedA22H8RSbaha5kmIlVZXdF6aO+5FWJc/p4SNRGrt4qkSQ7oR5vuggY4i2P5Ps28uszU0qDSvIts8ddzbiVtX7dt4a9KSEJfBxcke4vTEEKbEzLSNhgCm/sKwl8XmdxdFhdLL3FxwmLk3GqxvFM3q/DCl5XiBLlK9eXz1hbYSWPbf7FvyAtyFMh+C0C9K5lb9TPAJ8+a6RqlwaO/XsROuRghFlfVNdydMfjWhd9XJGdembw8UWRbMKXbQTNGERK+CkZiYM0CXoI9k4nYLhc/JuVuwYQNqPP/00g0jumcBXvZ69LFg+Rs+fOiNdZfo09Rb4wqXCx6X5qcMX78RNV66cf6pEd2wHi+FF6f1mL2rLnq/W7itV+Ni45d8a10Ue1lXm59qr4jVLv0gFjHj6JHnyZtIq6nqFxvy7ILO9J0Z2HD47esjCwf7qR3js8Tbnr4dHxUZXbN8cZ5eNFdue2E+d6gnMq6gsS5/9sb+WZ+FmclRq9/1TRG4JGJKKdaGzREBBcmolozrtevMM3k8IA5spPKoOzZRsili20qXK2SwI1dk+SLhGetacms/ounYOEYZ49V78bqJpAKNXO/M/3PCFc5jtfHOsOyU2UHrU8YjXfiIqrXJ22KTAyxnHUSZTNtYvqrVNWXStv2pO49PBGGm9Sz+lt6NvTvq1H3eR/9zxk0c/4Dko9s00LIJ0+LTmGNLhtFsmTMjkp1uL55oY1mGD+L7S2HLQXQQHWroQFdyO7+xdVTr5yT2Eu55Fmy4hkxlL8OKjBxiQEibTdL8wYP7VvYfX6Gts9FSXISGDNTNeoYm6LcmpZdDMhe9gL6e9fo6O0vxC/iHWe/Y+HxrKc6Gxr6SGLRK4aKoQg2oycfFx4RGlmix3CTZmPwioGYJpQkh2apX+Uj0qIH09/CZ78e9VzShdKjUF/5icfIaMHoveg6F9tGauMllBKQ/8LyA4Hb3jj1W/we3/j4XOsz4Rfz9Cp7Z3sNhLM9HsBA+QRafP699cdA4m+4VrDnsOLpn0QgimG7VoSin59eqC4Omj1eW0dl2cxmJNDDi+KGezf7+vP281Ry9OIU+p9dbjR3A4AptYKhw117b/l3VgwMH2ZqM3pC00lDjWo0RpiHZ/Gky8cCiCe1NBSH6N63uht1MHVXHWcOS/2NAnECYs4v+ifbOrN6WK66MTcXPf5asmL+ulj99HytU40fzlcXNL+DMkiuPUi6Hupcc7r7eeuRAknPuA7HNElK+XhHhBPE/3HK8jVJOy39ftbfaBia0VcW2i6yIRLlz1eSvpQqBpvFx0aWl4SnVzVM7kOACLCYwRWiAPA7/DH+kDa1Ruilr0N3AsxnatvDv8y+WzR+HrJ1UfxB890/y47M9SgVA30lKp9rVJhiHDEM5LcIMCmlgcVhJGnUGPQT4g04VjTKPjZXbkhYklu8I3GqTQbGtdG1bElrJknZlR/LiUM9wCk/2PZzsCRvXHq4XplEttmX9plNkUyVjB3VHIk+tbBEaKX4rs9bFKTKp4p7dUVtg9ooTjcIkivLqup9o2W6/9WW8z3c2+WbRxZ27Yy9CPAmtkbnFzsYbQlCzP+Nd0RCCCOb6eWWvs5xMc2sTyd9VAfmm6N5oSBu/fTyc+D2hMFMIOjnGjFtoeE0R6ITezgpG3PjCO5xnmUA8KVLrXLh8StB8JB13UqPGp+dvXDKiOie8bPT1Y8FyUC1+SFDB7z38we2Lj6JJTXTi+iwjVTRKU101GEaddjY5J3uNDFVpZZEiP+aHuvuFccXlMRtO+tNt2GJ72llBi/Jzop0HeA4z+1kntvBufJti5n1K9Lnsh/591Bf/s/vJcrj2R5HO4zuHV6aM1gyPm/apZ/7NCTOce8TnPTh9Ze5icNzL0dtqyWSO3LrLzvVpkIvUcfasks3N0//onJJru1eyPKDU+18VdzsNNtu8OjN1ypcJ88+NKY1bfyBaRJZov0BPR9BcSydHbLNA7CeFVLMnZzLHU1CVaVh7qUEpTd7LV6h88FSeRmupKWIOMuH3wsquXzPojc7ru6416VCc5VJMkxhhl+CvEm3BsiJLwxYwZSeO7IKbZNoWdj/lNp7GO1cnTMgwmP1oSRkEir2nRHAKXpKoQ5QPlCFykNoyj/7hwInL5L0kXNeRnjPeJFo4jhtX4z+Pvpe8kLIXXHZzs9MI9HFF+8yrssbfXGyFJVnYFFQUPX7M+o0JLyi0Mj1QtnEK0wgU+GZB6aPJvaToXg29jxFjLY0WH/0nNkJZcGfpk7yETec9lP4h8vbCfyRKbDGBGmVj02nHEh+xTdg9//edibnVLsw+ptRLTveIBOuxP7um3+qc/rNz+i3PguH6YSDupfRRiDKrma4uj4NchHR7QoT3qtq2/2pnpKt+OCSifw8KnDyx1AjPiTnVsz9PnPw60aebtYM13GqdXDx53TvJqwMvFUABSrYJISfYcu2FYzSu++SxWg+l+rBKzNN7W7BZ9sEQvtvg4S7COf5dXk266sSlFWIbgVNMwxYvW4ypaYss/BViqCyqjml0d7LrBx6JmVZMpBV586N5xQzfTP42roZhRGehMaD6xNjBUHhJrG6F07fTY21k4dLrQbLIETitLcwuqAPSV9VxUkyqb5JDQaFq1tvKZz3g/Znm32VZ+Lv7PXeHp15P3Z5KM18rszKA6JqckoiPw5PjIPOrv9sSdfu/Hb8DuZViHRbsuzmkX2A2Unzrfm8eQcjnE6PJvj7rgPaZMeQY8yHqk796cs77VaTqbDI//To4pVKcm7EwinsGA47/6FfcGFtaNFPDcSzG0SNP4Nl5mqNDGjbGjlUaOatT8dXKs+/PvJE394xGxYVMYiiv7eBGySR/65YvBUusO+h+UQXfWJgeSlNPWa77WyKLQgeyBYsSwiJGQ/aN2Af82QfWXxWrOkpaRCN8SmQgxD1XUDHZ50hxogLX/OISmUvpwmc/hRZE+2wVfnP9uz40hZk4sucx8et3YEKaE/yLSiO+JYcuutIuGMab5Lnlo7GK2TIrAVARqBKUPFnjzYjfZztuZBIFzorv0GuBnME1l4RPOFMxkI0I5F3JJa6gzU752Sy/rpBcE2U8wbcskPsd+A0BIDzJswRn+p3LtdPRygQIc71+sqoabOsLDsFBreaalVd8GiUyJ3g3VsQUU3UuTlOE1BNEreCVT7xyj2trIJtUsR+aK2gdA6zdHGamiem0jmHKVoNbTxgkwdMxEGYEqU1jWYwx++Htw2v5vnqDMuMZGg81Uu/9b1zaxT15YkoCdqngla1s6qu25rXdil8LY//iGlRszmgUMxpXXMMHrCoKSOmQM2AZ9c1y5QTr1BF9k4BDaUDuV4y6AqfWQM+ZnbuKqE3+M9cNuQhPy80CCUhpa2KqTlWGCDnQ0qUKjiH4Dh0jYLt2jEjjSXsL5DESm4iOkfESMFY2n+hEqlWnXYNK5So0kXBQzNG4vXjw5DlP1WlWyIzEEswsaq+8VMJrH80qHNdIUTMwpotiFXI/N0UqdXDkUkArQJMrJFJ4NCrRoGWiBJvaNYRE0uA1KFtCJqHIx5BZodAzj6ZlCnNKuWYTohqMb/INammSp73afZ5uIho5YoEEw82HB9WArrxRAOXprqPmzr3IiwOLuiEBuCkicTczUE5V0dNKQDRdbXQvLwAA",
  "btn": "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",
  "info": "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",
  "timer": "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"
};
window.FLOOR_GAMES = window.FLOOR_GAMES || {};

const spotTheDifferenceGame = {
  id: "spot_the_difference",
  title: "Spot the Difference",
  icon: "🔍",
  desc: "Compare two pictures and find all the hidden differences",
  duration: 120,
  selfManaged: true,
  singlePlayerOnly: true,
  usesSharedDuration: true,
  usesCustomLevel: true,

  init() {
    canvas = document.getElementById("gameCanvas");
    if (!canvas) throw new Error("Spot the Difference requires the game-library canvas.");
    this.stopped = false;
    this.initialized = false;
    this.resultSubmitted = false;
    this.startRequested = false;
    this.mouseArmed = false;
    this.pointerPosition = null;
    this.lastTimestamp = performance.now();
    this.reportedScore = 0;
    this.wheel = 0;
    this.initializationError = null;
    this.level = 1;
    this.eventController = new AbortController();
    canvas.style.cursor = "none";
    fit();

    const signal = this.eventController.signal;
    canvas.addEventListener("pointermove", event => {
      if (!this.mouseArmed) return;
      this.pointerPosition = eventToLogical(event);
    }, { signal });
    canvas.addEventListener("pointerleave", () => {
      this.pointerPosition = null;
    }, { signal });
    canvas.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      this.mouseArmed = true;
      this.pointerPosition = eventToLogical(event);
      this.startRequested = true;
      if (!game) return;
      game.audio.unlock();
      if (game.state === "splash") {
        if (game.hero) {
          game.begin();
          this.startRequested = false;
        }
      } else {
        game.click(this.pointerPosition);
      }
    }, { signal });
    canvas.addEventListener("pointerup", event => {
      if (event.pointerType !== "mouse") this.pointerPosition = null;
    }, { signal });
    canvas.addEventListener("wheel", event => {
      event.preventDefault();
      if (!game || game.state !== "play") return;
      this.wheel += event.deltaY * (event.deltaMode === 1 ? 33 : 1);
      if (Math.abs(this.wheel) >= 50) {
        game.zoom(this.wheel < 0 ? 1 : -1);
        this.wheel = 0;
      }
    }, { passive: false, signal });
    document.addEventListener("keydown", event => {
      if (!game || !game.running || event.ctrlKey || event.altKey || event.metaKey) return;
      if (game.state === "splash" && !/^F\d/.test(event.key)) {
        this.startRequested = true;
        if (game.hero && !event.repeat) {
          game.begin();
          this.startRequested = false;
        }
        event.preventDefault();
      } else if (game.key(event.key)) {
        event.preventDefault();
      }
    }, { signal });
    canvas.addEventListener("contextmenu", event => event.preventDefault(), { signal });

    this.readyPromise = loadFonts().then(() => {
      if (this.stopped) return;
      fit();
      game = new Game(canvas);
      this.level = game.level;
      this.lastTimestamp = performance.now();
      this.initialized = true;
    }).catch(error => {
      this.initializationError = error;
      console.error("Could not initialize Spot the Difference:", error);
    });
  },

  update(context, _width, _height, inputs, addScore, _hostLevel, endGame, metadata) {
    if (this.stopped) return;
    if (canvas.width !== VIEW.w || canvas.height !== VIEW.h) fit();
    if (!this.initialized) {
      context.save();
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = "#0c1030";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = this.initializationError ? "#ff9b9b" : "#ffffff";
      context.font = "bold 28px Arial, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(
        this.initializationError ? "Spot the Difference could not start." : "Loading Spot the Difference...",
        canvas.width / 2,
        canvas.height / 2
      );
      context.restore();
      return;
    }

    const timestamp = performance.now();
    const dt = clamp((timestamp - this.lastTimestamp) / 1000, 0, 0.1);
    this.lastTimestamp = timestamp;
    const isValidPoint = point => Number.isFinite(point.x) && Number.isFinite(point.y);
    const lidarPoints = Array.isArray(metadata?.lidarBlobs) ? metadata.lidarBlobs : [];
    const pointerPoints = Array.isArray(metadata?.pointerPoints) ? metadata.pointerPoints : [];
    const floorPoint =
      lidarPoints.find(isValidPoint) ||
      pointerPoints.find(isValidPoint) ||
      (inputs || []).find(isValidPoint);
    if (floorPoint) {
      game.adapter.pos = normalizedToLogical(floorPoint.x, floorPoint.y);
      if (game.state === "splash") this.startRequested = true;
    } else {
      game.adapter.pos = this.mouseArmed ? this.pointerPosition : null;
    }

    game.frameTimes.push(dt);
    if (game.frameTimes.length > 90) game.frameTimes.shift();
    game.update(dt);
    if (game.state === "splash" && this.startRequested && game.hero) {
      game.begin();
      this.startRequested = false;
    }

    if (game.state === "loading" && game.score === 0) {
      this.reportedScore = 0;
    } else if (game.state === "play" || game.state === "result") {
      const scoreDelta = game.score - this.reportedScore;
      if (scoreDelta !== 0 && typeof addScore === "function") addScore(scoreDelta, 0.25);
      this.reportedScore = game.score;
    } else if (game.score === 0) {
      this.reportedScore = 0;
    }

    this.level = game.level;
    if (!game.running) {
      if (!this.resultSubmitted && typeof endGame === "function") {
        this.resultSubmitted = true;
        endGame();
      }
      return;
    }
    game.draw();
  },

  stop() {
    if (this.stopped && !this.initialized) return;
    this.stopped = true;
    this.initialized = false;
    this.eventController?.abort();
    this.eventController = null;
    if (game) {
      game.running = false;
      game.store.save();
      if (game.audio.ok) {
        game.audio.ctx.close().catch(error => console.warn("Could not close Spot the Difference audio:", error));
      }
    }
    if (canvas) canvas.style.cursor = "default";
  }
};

window.FLOOR_GAMES.spot_the_difference = spotTheDifferenceGame;
})();
