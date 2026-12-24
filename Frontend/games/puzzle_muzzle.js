window.FLOOR_GAMES = window.FLOOR_GAMES || {};
window.FLOOR_GAMES.puzzle_muzzle = (() => {
"use strict";
// ============================================================ CONFIGURATION (edit here)
const CFG = {
  single_levels: [
    { level: 1, pieces: 5, difficulty: "Very Easy" },
    { level: 2, pieces: 10, difficulty: "Easy" },
    { level: 3, pieces: 15, difficulty: "Medium" }],
  duo_levels: [
    { level: 1, pieces: 4, difficulty: "Very Easy" },
    { level: 2, pieces: 6, difficulty: "Very Easy" },
    { level: 3, pieces: 8, difficulty: "Easy" }],
  pick_hold: 1.5, place_hold: 1.5,        // seconds of hovering to pick up / place / deselect
  drop_hold: 2.0, calibration_hold: 2.0, menu_dwell: 2.0, tie_threshold: 0.25,
  duo_unlock_on_any_finish: true,
  side_by_side: true,                     // single player: reference next to the board (false = above it, smaller)
  max_pixel_scale: 1.6,                   // sharpness limit on 4K screens (1 = 1600x1000)
  auto_quality: true,                     // lower the sharpness by itself if the computer cannot keep up
  // your own pictures:  { name: "School", file: "assets/puzzle_images/school.png" }
  custom_images: [],
  use_builtin_images: true,
  // your own sounds:    { menu: "assets/sounds/menu.wav", music_play: "assets/sounds/song.mp3" }   (needs a web server, not file://)
  sound_files: {},
};
const DEFAULT_SETTINGS = { sensitivity: 65, stability: 60, sound_volume: 80, music_volume: 35, sound_on: true, fullscreen: true, debug: false };

// ============================================================ CONSTANTS / UTILS
const LW = 1600, LH = 1000, IMG_W = 1000, IMG_H = 500, IMG_ASPECT = 2, TAU = Math.PI * 2, PI = Math.PI;
const SAFE = { x: 24, y: 6, w: LW - 48, h: LH - 12 };
const NAVY = [14, 16, 48], CYAN = [40, 220, 255], ORANGE = [255, 150, 40], YELLOW = [255, 214, 60], VIOLET = [150, 90, 255],
  GREEN = [60, 220, 120], RED = [255, 80, 90], PINK = [255, 110, 170], WHITE = [255, 255, 255], GREY = [120, 125, 160], INK = [20, 14, 60];
const RAINBOW = [CYAN, ORANGE, YELLOW, VIOLET, GREEN, PINK], PCOL = [CYAN, ORANGE];
const PICK_HOLD = CFG.pick_hold, PLACE_HOLD = CFG.place_hold;
const Q = new URLSearchParams(location.search);

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - (1 - clamp(t, 0, 1)) ** 3;
const easeBack = t => { t = clamp(t, 0, 1); const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
const C = (c, a = 1) => a >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const lite = (c, k = 62) => c.map(v => Math.min(255, v + k));
const dark = (c, k = .52) => c.map(v => v * k | 0);
const hypot = Math.hypot, sin = Math.sin, cos = Math.cos;
const dist = (a, b) => hypot(a.x - b.x, a.y - b.y);
const V = (x = 0, y = 0) => ({ x, y });
const R = (x, y, w, h) => ({ x, y, w, h });
const mid = r => V(r.x + r.w / 2, r.y + r.h / 2);
const inflate = (r, k, m = k) => R(r.x - k / 2, r.y - m / 2, r.w + k, r.h + m);
const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const contains = (a, b) => b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;
const fmtTime = s => { s = Math.max(0, s) | 0; return String(s / 60 | 0).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
const rnd = (a, b) => a + Math.random() * (b - a);
const choice = a => a[Math.random() * a.length | 0];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
function seeded(s) { const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return { f, u: (a, b) => a + f() * (b - a), i: (a, b) => a + (f() * (b - a + 1) | 0), c: a => a[f() * a.length | 0] }; }

const store = {
  get(k, d) { try { return { ...d, ...JSON.parse(localStorage.getItem("puzzle_muzzle_" + k) || "{}") }; } catch { return { ...d }; } },
  set(k, v) { if (!TESTING) try { localStorage.setItem("puzzle_muzzle_" + k, JSON.stringify(v)); } catch { } },
};
let TESTING = false;
const LEVELS = { single: CFG.single_levels.slice(0, 3), duo: CFG.duo_levels.slice(0, 3) };
const SET = store.get("settings", DEFAULT_SETTINGS), PROG = store.get("progress", { single: 1, duo: 1 });
for (const m of ["single", "duo"]) PROG[m] = clamp(PROG[m] | 0, 1, LEVELS[m].length);
if (Q.has("debug")) SET.debug = true;
const saveSettings = () => store.set("settings", SET), saveProgress = () => store.set("progress", PROG);
const sens = () => clamp(SET.sensitivity / 100, 0, 1), stab = () => clamp(SET.stability / 100, 0, 1);

// ============================================================ RENDERER: one canvas, everything reusable is painted once into sprites
let cv, ctx, RS = 1, quality = 1;                  // RS = real pixels per game unit
const VIEW = { x: 0, y: 0, k: 1 };
let CACHE = new Map(), EPOCH = 0;                  // EPOCH changes when the resolution changes -> sprites are repainted sharply

function newCanvas(w, h, s = RS) {
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w * s)); c.height = Math.max(1, Math.ceil(h * s));
  const g = c.getContext("2d"); g.scale(s, s); g.lineJoin = g.lineCap = "round"; c.lw = c.width / s; c.lh = c.height / s; c.g = g; return c;
}
function sprite(key, w, h, paint) {
  let s = CACHE.get(key);
  if (!s) { if (CACHE.size > 900) CACHE.clear(); s = newCanvas(w, h); paint(s.g); CACHE.set(key, s); }
  return s;
}
const put = (g, s, x, y) => g.drawImage(s, x, y, s.lw, s.lh);
const putC = (g, s, x, y, k = 1) => g.drawImage(s, x - s.lw * k / 2, y - s.lh * k / 2, s.lw * k, s.lh * k);
function shadow(g, col, blur, dx = 0, dy = 0) { const k = g.getTransform().a; g.shadowColor = col; g.shadowBlur = blur * k; g.shadowOffsetX = dx * k; g.shadowOffsetY = dy * k; }
function noShadow(g) { g.shadowColor = "transparent"; g.shadowBlur = g.shadowOffsetX = g.shadowOffsetY = 0; }
function rr(g, r, rad) { rad = Math.min(rad, r.w / 2, r.h / 2); g.beginPath(); g.moveTo(r.x + rad, r.y); g.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, rad); g.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, rad); g.arcTo(r.x, r.y + r.h, r.x, r.y, rad); g.arcTo(r.x, r.y, r.x + r.w, r.y, rad); g.closePath(); }
function fillRR(g, r, col, rad = 20) { rr(g, r, rad); g.fillStyle = col; g.fill(); }
function strokeRR(g, r, col, rad = 20, w = 4) { rr(g, inflate(r, -w), Math.max(0, rad - w / 2)); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
function vgrad(g, y0, y1, ...cols) { const l = g.createLinearGradient(0, y0, 0, y1); cols.forEach((c, i) => l.addColorStop(i / (cols.length - 1), c)); return l; }
function disc(g, x, y, r, col, w = 0) { g.beginPath(); g.arc(x, y, Math.max(.5, w ? r - w / 2 : r), 0, TAU); if (w) { g.strokeStyle = col; g.lineWidth = w; g.stroke(); } else { g.fillStyle = col; g.fill(); } }
function glow(g, x, y, r, col, a = 1) {
  const s = sprite("glow" + col, 128, 128, c => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) q.addColorStop(i / 8, C(col, Math.min(.999, (1 - i / 8) ** 2))); c.fillStyle = q; c.fillRect(0, 0, 128, 128); });
  g.globalAlpha = clamp(a, 0, 1); g.drawImage(s, x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1;
}
function ring(g, x, y, r, w, frac, col) { frac = clamp(frac, 0, 1); if (frac <= 0) return; g.beginPath(); g.arc(x, y, r - w / 2, -PI / 2, -PI / 2 + TAU * frac); g.strokeStyle = C(col); g.lineWidth = w; g.lineCap = "round"; g.stroke(); }
function starPath(g, x, y, r, inner = .45, rot = 0) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + rot + i * PI / 5, q = i % 2 ? r * inner : r; g.lineTo(x + cos(a) * q, y + sin(a) * q); } g.closePath(); }
function drawStar(g, x, y, r, col) {
  const n = 2 * r + 16; putC(g, sprite("star" + r + col, n, n, c => { starPath(c, n / 2, n / 2, r, .5); c.lineWidth = 9; c.strokeStyle = C(INK); c.stroke(); c.fillStyle = vgrad(c, 0, n, C(lite(col, 60)), C(col)); c.fill(); starPath(c, n / 2, n / 2 - 2, r * .6, .5); c.fillStyle = C(lite(col, 90), .8); c.fill(); }), x, y);
}
function drawFoot(g, x, y, s, col, left = true, ol = null) {
  const d = left ? 1 : -1, w = 84, h = 136, toes = [[15, -38, 10.5], [3, -46, 8], [-7, -45, 7], [-16, -39, 6], [-23, -30, 5]];
  const im = sprite("foot" + col + left + ol, w * 2, h * 2, c => {
    c.scale(2, 2); c.translate(w / 2, h / 2 + 2);
    const body = k => { c.beginPath(); for (const [a, b, p, q] of [[2, -8, 23, 22], [-2, 10, 17, 26], [0, 36, 17, 18]]) { c.moveTo(d * a + p + k, b); c.ellipse(d * a, b, p + k, q + k, 0, 0, TAU); } for (const [a, b, q] of toes) { c.moveTo(d * a + q + k, b); c.arc(d * a, b, q + k, 0, TAU); } c.fill(); };
    if (ol) { c.fillStyle = C(ol); body(4); } c.fillStyle = C(col); body(0);
  }); putC(g, im, x, y, s / 2);
}
function glass(g, r, border, rad = 28, fill = "rgba(10,12,44,.75)") {
  const p = 30; put(g, sprite(`glass${r.w}|${r.h}|${border}|${rad}|${fill}`, r.w + 2 * p, r.h + 2 * p, c => {
    const q = R(p, p, r.w, r.h); c.save(); shadow(c, "rgba(0,0,10,.65)", 22, 0, 7); fillRR(c, q, "#000", rad); c.restore();
    c.globalCompositeOperation = "destination-out"; fillRR(c, q, "#000", rad); c.globalCompositeOperation = "source-over";
    fillRR(c, q, fill, rad); fillRR(c, q, vgrad(c, p, p + r.h / 2, "rgba(255,255,255,.11)", "rgba(255,255,255,0)"), rad); strokeRR(c, q, C(border), rad, 4);
  }), r.x - p, r.y - p);
}

// ------------------------------------------------------------ text
const FAM = { title: "PM title", btn: "PM btn", timer: "PM timer", info: "PM info", name: "PM btn", reward: "PM reward" };
const font = (role, size) => `${size}px "${FAM[role]}", "Trebuchet MS", Verdana, sans-serif`;
const WID = new Map(); let mctx;
function width(s, role, size) { const k = role + size + s; let w = WID.get(k); if (w === undefined) { mctx = mctx || document.createElement("canvas").getContext("2d"); mctx.font = font(role, size); w = mctx.measureText(s).width; if (WID.size > 3000) WID.clear(); WID.set(k, w); } return w; }
function fit(s, role, size, maxw) { const w = width(s, role, size); return w > maxw ? Math.max(12, Math.floor(size * maxw / w)) : size; }
function outlined(s, role, size, col, ol, ow) {
  const w = width(s, role, size), m = ow + 6, h = size * 1.15 + 2 * m + ow;
  return sprite(`ol${s}|${role}|${size}|${col}|${ol}|${ow}`, w + 2 * m, h, c => {
    c.font = font(role, size); c.textBaseline = "alphabetic"; const y = h / 2 + size * .35; c.lineWidth = ow * 2; c.strokeStyle = C(ol);
    for (let d = ow + 3; d >= 0; d -= 2) c.strokeText(s, m, y + d);
    c.fillStyle = vgrad(c, y - size * .75, y + size * .1, C(lite(col, 60)), C(col), C(dark(col, .88))); c.fillText(s, m, y);
  });
}
function text(g, s, role, size, col, x, y, o = {}) {
  size = fit(s, role, size, Math.min(o.maxw || SAFE.w, SAFE.w)); const w = width(s, role, size), an = o.anchor || "center";
  if (o.outline) { putC(g, outlined(s, role, size, col, o.outline, o.ow || 4), x, y, o.pop || 1); return; }
  let l = an === "left" ? x : an === "right" ? x - w : x - w / 2; l = clamp(l, SAFE.x, SAFE.x + SAFE.w - w);
  g.font = font(role, size); g.textBaseline = "alphabetic"; g.textAlign = "left"; const b = y + size * .35;
  if (o.shadow) { g.fillStyle = "rgba(0,0,0,.7)"; g.fillText(s, l + 2, b + 2); }
  g.fillStyle = typeof col === "string" ? col : C(col); g.fillText(s, l, b);
}

// ============================================================ AUDIO (all sounds and music are synthesised)
const AUDIO = {
  DEFS: { menu: [[523, .08], [659, .08], [784, .14]], select: [[880, .07], [1175, .09]], calib: [[523, .1], [659, .1], [784, .1], [1047, .3]], count: [[660, .15]], go: [[990, .4]],
    pickup: [[600, .05], [900, .1]], move: [[500, .04]], correct: [[784, .08], [1047, .08], [1319, .22]], wrong: [[330, .12], [262, .18]], warn: [[880, .05]],
    complete: [[523, .1], [659, .1], [784, .1], [1047, .1], [1319, .35]], victory: [[523, .12], [659, .12], [784, .12], [1047, .2], [784, .1], [1047, .1], [1319, .5]],
    defeat: [[392, .22], [349, .22], [330, .4]], draw: [[440, .22], [440, .22], [392, .3]] },
  SR: 22050, ac: null, buf: {}, want: "menu", cur: null, node: null,
  /** Browsers allow sound only after the first click / key (or with the --autoplay-policy flag). */
  start() {
    if (this.ac) { if (this.ac.state === "suspended") this.ac.resume().catch(() => { }); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC || TESTING) return;
    try {
      this.ac = new AC(); this.sfx = this.ac.createGain(); this.mus = this.ac.createGain(); this.sfx.connect(this.ac.destination); this.mus.connect(this.ac.destination);
      for (const [n, d] of Object.entries(this.DEFS)) this.buf[n] = this.synth(d, n === "wrong" ? .2 : .3);
      this.volume(); this.load();
    } catch (e) { console.warn("[audio] disabled:", e); this.ac = null; }
  },
  async load() {
    for (const [n, url] of Object.entries(CFG.sound_files)) try { this.buf[n] = await this.ac.decodeAudioData(await (await fetch(url)).arrayBuffer()); } catch (e) { console.warn("[audio] bad file", url, e); }
    for (const k of ["menu", "play"]) { if (!this.buf["music_" + k]) this.buf["music_" + k] = await this.music(k === "play"); this.track(this.want); }
  },
  buffer(...ch) { const b = this.ac.createBuffer(ch.length, ch[0].length, this.SR); ch.forEach((d, i) => b.copyToChannel(d, i)); return b; },
  synth(notes, vol) {
    const SR = this.SR, w = new Float32Array(notes.reduce((n, q) => n + (SR * q[1] | 0), 0)); let o = 0;
    for (const [f, d] of notes) { const n = SR * d | 0; for (let i = 0; i < n; i++) { const t = i / SR; w[o + i] = (sin(TAU * f * t) + .3 * sin(2 * TAU * f * t)) * Math.min(1, t / .005) * Math.exp(-3 * t / d) * vol / 1.3; } o += n; }
    return this.buffer(w);
  },
  MELODY: ["2355 32.3 21.0 0122 234. 31.2 0.00 1200 002. 021. 0020 132. 0010 0000 110.", "210.01.. 10.21231 00001312 0..1..11 00010100 10.223.5 5434212. 1010112. 2.113232 023221.. 001.0001 123.5555 5.3.3.1. 01.0..10 11.10..0"],
  /** Same composition as puzzle_muzzle.py: calm bells + pad for the menus, upbeat bass + light drums for play. Computed bar by bar so no frame is dropped. */
  async music(play) {
    const SR = this.SR, beat = 60 / (play ? 124 : 92), bars = 16, total = SR * beat * 4 * bars | 0, Lc = new Float32Array(total), Rc = new Float32Array(total), rng = seeded(3), hz = m => 440 * 2 ** ((m - 69) / 12);
    const add = (start, dur, f, pan, g) => { const n = SR * dur | 0; let i = (start * SR | 0) % total; const l = g * 2 * (1 - pan), r = g * 2 * pan; for (let k = 0; k < n; k++) { const v = f(k / SR); Lc[i] += v * l; Rc[i] += v * r; if (++i === total) i = 0; } };
    const tone = (start, m, dur, kind, pan, g) => { const w = TAU * hz(m), fade = t => Math.min(1, Math.max(0, (dur - t) / .02)); add(start, dur, {
      lead: t => (sin(w * t) + .3 * sin(2 * w * t) + .12 * sin(3 * w * t)) * Math.min(1, t / .012) * Math.exp(-3 * t) * fade(t),
      bell: t => (sin(w * t) + .35 * sin(2.76 * w * t) * Math.exp(-9 * t)) * Math.min(1, t / .005) * Math.exp(-3.6 * t) * fade(t),
      bass: t => (sin(w * t) + .35 * sin(2 * w * t)) * Math.min(1, t / .01) * Math.exp(-2.2 * t) * fade(t),
      pad: t => (sin(w * t) + sin(w * 1.004 * t) + .2 * sin(2 * w * t)) * Math.min(1, t / .2) * Math.min(1, (dur - t) / .3) * fade(t) }[kind], pan, g); };
    const noise = () => (rng.f() + rng.f() + rng.f() - 1.5) * 2; let ph = 0, pn = 0;
    const kick = s => { ph = 0; add(s, .18, t => { ph += TAU * (45 + 95 * Math.exp(-t * 28)) / SR; return sin(ph) * Math.exp(-t * 16); }, .5, .55); };
    const snare = s => add(s, .12, t => (noise() * .6 + sin(TAU * 190 * t) * .4) * Math.exp(-t * 24), .5, .16);
    const hat = (s, g) => add(s, .035, t => { const n = noise(), v = n - pn; pn = n; return v * Math.exp(-t * 110); }, .58, g);
    const CH = { C: [60, 64, 67], G: [59, 62, 67], A: [57, 60, 64], F: [57, 60, 65] }, ROOT = { C: 36, G: 31, A: 33, F: 29 }, scale = [72, 74, 76, 79, 81, 84], mel = this.MELODY[+play].split(" ");
    for (let b = 0; b < bars; b++) {
      const ch = "CGAFCGFGAFCGFCGC"[b], t0 = b * 4 * beat, notes = CH[ch];
      notes.forEach((m, j) => tone(t0, m, 4 * beat * .98, "pad", .3 + .2 * j, play ? .09 : .13));
      if (play) { [0, 0, 7, 0].forEach((o, q) => tone(t0 + q * beat, ROOT[ch] + 12 + o, beat * .85, "bass", .5, .3)); for (let q = 0; q < 4; q++) (q % 2 ? snare : kick)(t0 + q * beat); for (let e = 0; e < 8; e++) hat(t0 + e * beat / 2, e % 2 ? .1 : .06); }
      else { for (const q of [0, 2]) tone(t0 + q * beat, ROOT[ch] + 12, beat * 1.9, "bass", .5, .26);[0, 1, 2, 1, 0, 1, 2, 1].forEach((k, e) => tone(t0 + e * beat / 2, notes[k] + 12, beat * 1.2, "bell", .62, .1)); }
      if (b === bars - 1) tone(t0, 72, 3.6 * beat, "lead", .45, .22);
      else { const sd = 4 * beat / mel[b].length;[...mel[b]].forEach((c, s) => { if (c !== ".") tone(t0 + s * sd, scale[+c], play ? sd * .95 : sd * 1.3, "lead", .45, .2); }); }
      await new Promise(r => setTimeout(r, 12));
    }
    let pk = 1e-6; for (let i = 0; i < total; i++) pk = Math.max(pk, Math.abs(Lc[i]), Math.abs(Rc[i])); for (let i = 0; i < total; i++) { Lc[i] *= .72 / pk; Rc[i] *= .72 / pk; }
    return this.buffer(Lc, Rc);
  },
  track(k) {
    this.want = k; const b = this.buf["music_" + k]; if (!this.ac || !b || this.cur === k) return; this.cur = k; const now = this.ac.currentTime;
    if (this.node) { this.node.g.gain.linearRampToValueAtTime(0, now + .5); this.node.s.stop(now + .6); }
    const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = b; s.loop = true; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(1, now + .6); s.connect(g); g.connect(this.mus); s.start(); this.node = { s, g };
  },
  volume() { if (this.ac) { this.sfx.gain.value = SET.sound_on ? SET.sound_volume / 100 : 0; this.mus.gain.value = SET.sound_on ? SET.music_volume / 200 : 0; } },
  play(n) { if (this.ac && this.ac.state === "running" && SET.sound_on && this.buf[n]) { const s = this.ac.createBufferSource(); s.buffer = this.buf[n]; s.connect(this.sfx); s.start(); } },
};

// ============================================================ PICTURES (drawn by code)
class Pen {
  constructor(c1, c2) {
    this.c = newCanvas(IMG_W, IMG_H, 1.6); const g = this.g = this.c.g; g.fillStyle = vgrad(g, 0, IMG_H, C(c1), C(c2)); g.fillRect(0, 0, IMG_W, IMG_H);
    const q = g.createRadialGradient(500, 0, 0, 500, 0, 620); q.addColorStop(0, "rgba(255,255,255,.32)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, IMG_W, IMG_H);
  }
  /** fill + volume shading + outline of the current path */
  fin(col, x, y, w, h, ol, wd, ball, shade = ol) {
    const g = this.g; g.fillStyle = C(col); g.fill();
    if (shade && Math.min(w, h) >= 14) {
      g.save(); g.clip(); g.translate(x, y); g.scale(w, h); const q = ball ? g.createRadialGradient(.34, .28, 0, .34, .28, .85) : g.createLinearGradient(0, 0, 0, 1);
      q.addColorStop(0, "rgba(255,255,255,.41)"); q.addColorStop(.5, "rgba(255,255,255,0)"); q.addColorStop(.501, "rgba(0,0,50,0)"); q.addColorStop(1, "rgba(0,0,50,.345)"); g.fillStyle = q; g.fillRect(0, 0, 1, 1); g.restore();
    }
    if (ol) { g.strokeStyle = "rgb(40,30,80)"; g.lineWidth = wd; g.stroke(); }
  }
  circ(col, x, y, r, ol = true, wd = 4) { this.g.beginPath(); this.g.arc(x, y, ol ? r - wd / 2 : r, 0, TAU); this.fin(col, x - r, y - r, 2 * r, 2 * r, ol, wd, true); }
  ell(col, x, y, w, h, ol = true, wd = 4) { this.g.beginPath(); this.g.ellipse(x, y, w / 2 - (ol ? wd / 2 : 0), h / 2 - (ol ? wd / 2 : 0), 0, 0, TAU); this.fin(col, x - w / 2, y - h / 2, w, h, ol, wd, h < 420 && w < 520); }
  poly(col, pts, ol = true, wd = 4) { const g = this.g; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys); this.fin(col, x, y, Math.max(...xs) - x, Math.max(...ys) - y, ol, wd, false); }
  rect(col, x, y, w, h, rad = 0, ol = true, wd = 4) { rr(this.g, R(x, y, w, h), rad); this.fin(col, x, y, w, h, ol, wd, false, ol || h > 90); }
  line(col, a, b, wd = 6) { const g = this.g; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.strokeStyle = C(col); g.lineWidth = wd; g.stroke(); }
  arc(col, x, y, rx, ry, a0, a1, wd = 6) { const g = this.g; g.beginPath(); g.ellipse(x, y, rx, ry, 0, a0, a1); g.strokeStyle = C(col); g.lineWidth = wd; g.stroke(); }
  eye(x, y, r = 26) { this.circ(WHITE, x, y, r); this.circ([30, 30, 60], x + 3, y + 3, r * .56, false); this.circ(WHITE, x + 3 + r * .2, y - r * .14, r * .2, false); this.circ([150, 160, 230], x - r * .08, y + r * .32, r * .1, false); }
  smile(x, y, w, h = 40) { this.arc([40, 30, 80], x, y, w, h, .15 * PI, .85 * PI, 7); }
}
const OL = [40, 30, 80];
const ART = {
  "Happy Lion"() {
    const p = new Pen([255, 226, 140], [255, 190, 110]);
    for (let i = 0; i < 14; i++) { const a = i * TAU / 14; p.circ([205, 95, 28], 500 + cos(a) * 200, 258 + sin(a) * 200, 62); }
    p.circ([235, 130, 40], 500, 258, 195);
    for (const x of [385, 615]) { p.circ([255, 205, 90], x, 130, 46); p.circ([255, 150, 130], x, 135, 22, false); }
    p.circ([255, 205, 90], 500, 268, 142); p.ell([255, 238, 190], 500, 320, 120, 80); p.eye(440, 235); p.eye(560, 235);
    p.poly([120, 60, 50], [[470, 285], [530, 285], [500, 320]]); p.line(OL, [500, 320], [500, 345]); p.smile(500, 330, 36, 26);
    p.circ([255, 140, 140], 395, 300, 22, false); p.circ([255, 140, 140], 605, 300, 22, false); return p.c;
  },
  "Smiling Sun"() {
    const p = new Pen([100, 195, 255], [205, 240, 255]);
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16; p.poly([255, 185, 40], [[-.12, 150], [0, 235], [.12, 150]].map(([d, r]) => [500 + cos(a + d) * r, 190 + sin(a + d) * r])); }
    p.circ([255, 220, 50], 500, 190, 140); p.eye(450, 165, 22); p.eye(550, 165, 22); p.smile(500, 205, 52, 42); p.circ([255, 150, 120], 425, 215, 18, false); p.circ([255, 150, 120], 575, 215, 18, false);
    p.ell(WHITE, 130, 90, 200, 70); p.ell(WHITE, 860, 120, 220, 70); p.ell([90, 200, 90], 250, 540, 800, 330); p.ell([60, 170, 85], 800, 560, 900, 340);
    for (const [x, y, c] of [[120, 400, RED], [230, 440, YELLOW], [340, 410, PINK], [700, 420, WHITE], [840, 400, RED], [920, 450, YELLOW]]) { p.circ(c, x, y, 20); p.circ([255, 200, 40], x, y, 7, false); } return p.c;
  },
  "Rainbow Landscape"() {
    const p = new Pen([120, 205, 255], [215, 245, 255]);
    [[255, 70, 70], [255, 150, 50], [255, 225, 60], [90, 210, 100], [60, 170, 255], [130, 90, 230], [215, 245, 255]].forEach((c, i) => p.circ(c, 500, 430, 340 - i * 34, false));
    for (const [x, y] of [[130, 330], [870, 330]]) for (const [dx, dy, r] of [[-50, 10, 50], [0, -15, 65], [55, 10, 50]]) p.circ(WHITE, x + dx, y + dy, r);
    p.ell([90, 200, 90], 200, 560, 900, 320); p.ell([60, 170, 85], 800, 570, 1000, 330); p.circ(YELLOW, 880, 70, 50); return p.c;
  },
  "Happy Fish"() {
    const p = new Pen([60, 175, 240], [20, 80, 170]); p.ell([240, 210, 140], 500, 520, 1200, 200);
    for (const x of [110, 880]) for (let i = 0; i < 3; i++) p.arc([40, 170, 90], x + i * 26, 430, 30, 70, PI, TAU, 12);
    p.poly([255, 100, 40], [[690, 250], [850, 120], [850, 380]]); p.poly([255, 100, 40], [[420, 130], [520, 55], [590, 145]]);
    p.ell([255, 150, 40], 480, 250, 450, 270); p.ell([255, 205, 120], 470, 305, 330, 120, false); for (const x of [520, 590]) p.arc([255, 245, 200], x, 250, 20, 90, -1.2, 1.2, 14);
    p.eye(360, 215, 40); p.smile(380, 290, 50, 36); for (const [x, y, r] of [[200, 120, 22], [160, 190, 14], [250, 70, 12], [790, 70, 18]]) p.circ([190, 235, 255], x, y, r, true, 3); return p.c;
  },
  "Space Rocket"() {
    const p = new Pen([18, 14, 58], [70, 34, 120]), q = seeded(7); for (let i = 0; i < 70; i++) p.circ(WHITE, q.i(10, 990), q.i(10, 470), q.u(1.5, 4), false);
    p.circ([255, 130, 60], 150, 380, 120); p.ell([255, 215, 120], 150, 390, 340, 60); p.circ([120, 200, 255], 860, 110, 55);
    p.poly([255, 90, 60], [[465, 380], [500, 495], [535, 380]]); p.poly(YELLOW, [[485, 385], [500, 450], [515, 385]], false); p.poly([235, 60, 70], [[425, 290], [330, 420], [430, 380]]); p.poly([235, 60, 70], [[575, 290], [670, 420], [570, 380]]);
    p.ell([240, 245, 255], 500, 235, 170, 330); p.poly([235, 60, 70], [[428, 150], [500, 25], [572, 150]]); p.circ(CYAN, 500, 215, 48); p.circ([190, 240, 255], 485, 200, 14, false); p.rect([235, 60, 70], 440, 330, 120, 22, 8); return p.c;
  },
  "My Little House"() {
    const p = new Pen([120, 200, 255], [215, 242, 255]); p.circ(YELLOW, 880, 90, 60); p.ell(WHITE, 190, 90, 200, 64); p.rect([100, 200, 90], -10, 360, 1020, 160, 0, false);
    p.rect([200, 70, 60], 590, 80, 50, 90); p.rect([255, 215, 120], 320, 200, 360, 200); p.poly([210, 60, 60], [[285, 210], [500, 65], [715, 210]]); p.rect([140, 80, 40], 465, 290, 72, 110, 8);
    for (const x of [355, 575]) { p.rect([190, 235, 255], x, 245, 72, 72, 6); p.line(OL, [x + 36, 245], [x + 36, 317], 4); p.line(OL, [x, 281], [x + 72, 281], 4); }
    p.poly([235, 210, 150], [[465, 400], [537, 400], [600, 500], [400, 500]], false); p.rect([130, 80, 40], 805, 270, 34, 130); p.circ([60, 170, 70], 822, 225, 85);
    for (const x of [150, 230, 880, 940]) p.circ(x % 20 ? RED : PINK, x, 430, 16); return p.c;
  },
  "Colourful Balloons"() {
    const p = new Pen([255, 238, 205], [255, 205, 225]), xs = [[180, 200, RED], [340, 150, YELLOW], [500, 190, CYAN], [660, 150, VIOLET], [820, 200, GREEN]];
    for (const [x, y] of xs) p.line([90, 90, 110], [x, y + 80], [500, 495], 3);
    for (const [x, y, c] of xs) { p.poly(c, [[x - 14, y + 90], [x + 14, y + 90], [x, y + 108]], true, 3); p.ell(c, x, y, 150, 185); p.ell(WHITE, x - 32, y - 40, 28, 44, false); } return p.c;
  },
  "Toy Train"() {
    const p = new Pen([120, 200, 255], [215, 242, 255]); p.rect([100, 200, 90], -10, 340, 1020, 170, 0, false); p.rect([120, 85, 50], -10, 420, 1020, 24, 0, false);
    for (const x of [150, 280]) p.circ(WHITE, x, 80 + (x / 8 | 0), 40, true, 3);
    p.rect([255, 150, 40], 640, 215, 200, 140, 14); p.rect([190, 235, 255], 680, 245, 60, 50, 6); p.rect([190, 235, 255], 760, 245, 60, 50, 6);
    p.rect([40, 120, 230], 250, 215, 270, 150, 18); p.rect([235, 60, 70], 470, 140, 150, 225, 16); p.rect([190, 235, 255], 500, 175, 80, 70, 8); p.rect([50, 50, 70], 290, 120, 60, 100, 6); p.rect([50, 50, 70], 275, 100, 90, 28, 8);
    p.circ(WHITE, 330, 70, 36, true, 3); p.circ(WHITE, 380, 35, 28, true, 3); p.poly([255, 205, 60], [[230, 330], [250, 330], [190, 395], [170, 395]], true, 3); p.line(OL, [520, 340], [640, 340], 8);
    for (const [x, r] of [[300, 46], [410, 46], [540, 54], [700, 40], [790, 40]]) { p.circ([50, 50, 70], x, 395, r); p.circ(YELLOW, x, 395, r * .4, false); } return p.c;
  },
  "Colourful Ice Cream"() {
    const p = new Pen([255, 205, 232], [205, 230, 255]), q = seeded(2); p.poly([240, 180, 100], [[380, 260], [620, 260], [500, 495]]);
    for (let i = 1; i < 4; i++) { p.line([190, 130, 60], [380 + i * 30, 270 + i * 20], [620 - i * 30, 270 + i * 20], 5); p.line([190, 130, 60], [380 + i * 60, 260], [500, 485], 4); }
    p.ell([150, 230, 200], 500, 255, 300, 130); for (const x of [390, 450, 520, 590]) p.circ([150, 230, 200], x, 310, 24); p.circ([255, 130, 170], 500, 170, 118);
    for (let i = 0; i < 16; i++) p.rect(q.c(RAINBOW), q.i(425, 555), q.i(100, 235), 22, 9, 4, false); p.line([60, 120, 40], [500, 20], [535, -10], 6); p.circ(RED, 500, 45, 30); return p.c;
  },
  "Birthday Cake"() {
    const p = new Pen([255, 232, 170], [255, 200, 205]); p.ell([200, 200, 220], 500, 440, 700, 90); p.rect([255, 165, 200], 270, 290, 460, 140, 28); p.rect([255, 230, 120], 340, 190, 320, 110, 24);
    for (let i = 0; i < 7; i++) p.circ(WHITE, 292 + i * 69, 292, 36); for (let i = 0; i < 5; i++) p.circ(WHITE, 360 + i * 70, 194, 32);
    for (const [x, c] of [[420, RED], [500, CYAN], [580, VIOLET]]) { p.rect(c, x - 12, 100, 24, 80, 4); p.ell(YELLOW, x, 80, 28, 44); } for (const x of [320, 410, 500, 590, 680]) p.circ(RED, x, 360, 16, true, 3); return p.c;
  },
  "Friendly Panda"() {
    const p = new Pen([175, 232, 175], [100, 190, 120]); for (const x of [90, 880]) { p.rect([90, 190, 90], x, -10, 36, 520); for (const y of [80, 220, 360]) p.rect([60, 150, 70], x - 6, y, 48, 14, 6, true, 3); }
    for (const x of [340, 660]) p.circ([30, 30, 40], x, 105, 70); p.ell(WHITE, 500, 270, 420, 360); for (const x of [405, 595]) p.ell([30, 30, 40], x, 255, 110, 140, true, 3);
    for (const x of [410, 590]) { p.circ(WHITE, x, 245, 24, false); p.circ([30, 30, 60], x + 2, 247, 12, false); } p.ell([30, 30, 40], 500, 330, 80, 52, true, 3); p.line(OL, [500, 355], [500, 385]); p.smile(500, 385, 36, 24);
    p.circ([255, 170, 180], 340, 345, 24, false); p.circ([255, 170, 180], 660, 345, 24, false); return p.c;
  },
  "Sea Turtle"() {
    const p = new Pen([70, 205, 235], [20, 120, 190]); p.ell([240, 210, 140], 500, 530, 1200, 200); p.ell([130, 210, 80], 690, 345, 170, 70); p.ell([130, 210, 80], 310, 345, 170, 70); p.ell([130, 210, 80], 230, 255, 120, 60);
    p.circ([150, 215, 90], 770, 235, 78); p.eye(795, 215, 18); p.smile(785, 250, 34, 22); p.ell([80, 170, 70], 500, 250, 420, 300); p.circ([50, 130, 60], 500, 250, 70);
    for (const [x, y] of [[420, 195], [580, 195], [420, 305], [580, 305]]) p.circ([50, 130, 60], x, y, 44); for (const [x, y, r] of [[130, 100, 20], [170, 160, 12], [860, 90, 16], [900, 150, 10]]) p.circ([200, 240, 255], x, y, r, true, 3); return p.c;
  },
};
const LIB = {
  entries: [], last: null, img: {},
  init() {
    if (CFG.use_builtin_images || !CFG.custom_images.length) for (const n in ART) this.entries.push(n);
    for (const e of CFG.custom_images) { const im = new Image(); im.onload = () => { const c = newCanvas(IMG_W, IMG_H, 1.6), s = Math.max(IMG_W / im.width, IMG_H / im.height); c.g.imageSmoothingQuality = "high"; c.g.drawImage(im, (IMG_W - im.width * s) / 2, (IMG_H - im.height * s) / 2, im.width * s, im.height * s); this.img[e.name] = c; this.entries.push(e.name); }; im.onerror = () => console.warn("[library] could not load", e.file); im.src = e.file; }
  },
  image(n) { return this.img[n] || (this.img[n] = ART[n]()); },
  /** k different pictures, not repeating the last one */
  choose(k) { const a = shuffle((this.entries.length ? this.entries : ["Happy Lion"]).slice()).sort((x, y) => (x === this.last) - (y === this.last)), p = a.slice(0, k); while (p.length < k) p.push(p[0]); this.last = p[0]; return p.map(n => ({ name: n, img: this.image(n) })); },
};

// ============================================================ JIGSAW GENERATION
function chaikin(p, it) { while (it--) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(p[p.length - 1]); p = o; } return p; }
const TAB = chaikin([[0, 0], [.34, 0], [.37, .02], [.41, .06], [.405, .11], [.37, .16], [.385, .21], [.44, .245], [.5, .255], [.56, .245], [.615, .21], [.63, .16], [.595, .11], [.59, .06], [.63, .02], [.66, 0], [1, 0]], 2);
/** one side: s = 0 flat, +1/-1 tab direction (shared by both neighbours) */
const edgePts = (x0, y0, x1, y1, s, vert) => { if (!s) return [[x0, y0], [x1, y1]]; const L = vert ? Math.abs(y1 - y0) : Math.abs(x1 - x0); return TAB.map(([t, h]) => vert ? [x0 + h * L * s, y0 + t * (y1 - y0)] : [x0 + t * (x1 - x0), y0 + h * L * s]); };
function pieceOutline(x, y, w, h, t, r, b, l) { const X = x + w, Y = y + h; return [...edgePts(x, y, X, y, t, false), ...edgePts(X, y, X, Y, r, true).slice(1), ...edgePts(x, Y, X, Y, b, false).reverse().slice(1), ...edgePts(x, y, x, Y, l, true).reverse().slice(1, -1)]; }
const trace = (g, pts, dx = 0, dy = 0) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(x + dx, y + dy); g.closePath(); };
/** light from the top-left on the current clip */
function bevel(g, pts, dx, dy, d = 1.8, k = 1) { g.save(); trace(g, pts, dx, dy); g.clip(); g.lineWidth = d * 1.9; g.strokeStyle = `rgba(255,255,255,${.55 * k})`; trace(g, pts, dx + d, dy + d); g.stroke(); g.strokeStyle = `rgba(0,0,30,${.42 * k})`; trace(g, pts, dx - d, dy - d); g.stroke(); g.restore(); }
function gridFor(n) { let best = null; for (let rows = 1; rows <= n; rows++) { if (n % rows) continue; const cols = n / rows, sc = Math.abs(Math.log(IMG_ASPECT * rows / cols)); if (!best || sc <= best[0] + 1e-9) best = [sc, cols, rows]; } return [best[1], best[2]]; }

const PAD = 38;                                    // room around piece sprites for shadow and glow
class Piece {
  constructor(id, r, c, pts, L, img) {
    Object.assign(this, { id, r, c, pts, img, cw: L.cw, ch: L.ch, padx: L.padx, pady: L.pady, W: L.cw + 2 * L.padx, H: L.ch + 2 * L.pady, BW: L.BW, BH: L.BH, placed: false, carried: false, pos: V(), dest: V(), home: V(), target: V(), green: 0, red: 0, spr: {}, ep: EPOCH });
  }
  tl(p = this.pos) { return V(p.x - this.cw / 2 - this.padx, p.y - this.ch / 2 - this.pady); }
  get(k, paint) { if (this.ep !== EPOCH) { this.spr = {}; this.ep = EPOCH; } let s = this.spr[k]; if (!s) { s = this.spr[k] = newCanvas(this.W + 2 * PAD, this.H + 2 * PAD); paint(s.g); } return s; }
  /** plain piece: picture, bevel, thin seam */
  face() { return this.get("face", g => { const o = PAD; g.save(); trace(g, this.pts, o, o); g.clip(); g.imageSmoothingQuality = "high"; g.drawImage(this.img, o + this.padx - this.c * this.cw, o + this.pady - this.r * this.ch, this.BW, this.BH); g.restore(); bevel(g, this.pts, o, o); trace(g, this.pts, o, o); g.lineWidth = 1.4; g.strokeStyle = "rgba(24,20,60,.85)"; g.stroke(); }); }
  lift() { return this.get("lift", g => { shadow(g, "rgba(0,0,20,.7)", 13, 5, 8); put(g, this.face(), 0, 0); }); }
  big() { return this.get("big", g => { g.save(); shadow(g, "rgba(0,0,20,.75)", 22, 12, 18); put(g, this.face(), 0, 0); g.restore(); put(g, this.edge(WHITE, 4), 0, 0); }); }
  sil(col) { return this.get("sil" + col, g => { trace(g, this.pts, PAD, PAD); g.fillStyle = C(col); g.fill(); }); }
  edge(col, w) { return this.get("edge" + col + w, g => { trace(g, this.pts, PAD, PAD); g.strokeStyle = C(col); g.lineWidth = w; shadow(g, C(col), 14); g.stroke(); g.stroke(); noShadow(g); g.stroke(); }); }
  warm() { this.lift(); this.big(); this.edge(CYAN, 4); this.edge([120, 255, 170], 4); this.edge([255, 70, 80], 5); this.sil([80, 255, 140]); }
}
function makePuzzle(img, L) {
  const s = () => Math.random() < .5 ? -1 : 1, { cols, rows, cw, ch } = L, hs = Array.from({ length: rows - 1 }, () => Array.from({ length: cols }, s)), vs = Array.from({ length: rows }, () => Array.from({ length: cols - 1 }, s)), out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push(new Piece(out.length, r, c, pieceOutline(L.padx, L.pady, cw, ch, r ? hs[r - 1][c] : 0, c < cols - 1 ? vs[r][c] : 0, r < rows - 1 ? hs[r][c] : 0, c ? vs[r][c - 1] : 0), L, img));
  return out;
}
/** Narrow areas (Duo): reference above the board. Wide areas (Single): side by side, so both can be much larger. */
function computeLayout(area, n) {
  const [cols, rows] = gridFor(n), LABEL = 32, GAP = 12, SG = 8, MID = 48, side = CFG.side_by_side && area.w > 1.5 * area.h; let bw = side ? Math.min((area.w / 2 | 0) - MID, 720) : Math.min(area.w - 20, 720), cw, ch, BW, BH, padx, pady, sw, sh, cf, rf;
  for (; ; bw -= 4) {
    cw = bw / cols | 0; ch = (bw / IMG_ASPECT | 0) / rows | 0; BW = cw * cols; BH = ch * rows; padx = Math.ceil(.27 * ch) + 2; pady = Math.ceil(.27 * cw) + 2; sw = cw + 2 * padx + SG; sh = ch + 2 * pady + SG;
    cf = area.w / sw | 0; rf = (area.h - (side ? 1 : 2) * (BH + LABEL) - 2 * GAP) / sh | 0; if ((cf > 0 && rf > 0 && cf * rf >= n) || bw < 164) break;
  }
  const cx = area.x + area.w / 2, ref = side ? R(cx - MID / 2 - BW, area.y + LABEL, BW, BH) : R(cx - (BW / 2 | 0), area.y + LABEL, BW, BH), board = side ? R(cx + MID / 2, area.y + LABEL, BW, BH) : R(ref.x, ref.y + BH + GAP + LABEL, BW, BH);
  const py = board.y + BH + GAP + (side ? 6 : 0), tray = R(area.x, py, area.w, area.y + area.h - py), used = Math.ceil(n / cf), per = Math.ceil(n / used), slots = [], grid = [], sy = tray.h / used, sx = tray.w / per; let left = n;
  for (let r = 0; r < used; r++) { const k = Math.min(per, left); left -= k; const x0 = tray.x + (tray.w - k * sx) / 2; for (let i = 0; i < k; i++) slots.push(V(x0 + (i + .5) * sx, tray.y + (r + .5) * sy)); }
  for (let y = tray.y + sh / 2; y <= tray.y + tray.h - sh / 2 + 1; y += Math.max(sh / 2 | 0, 20)) for (let x = tray.x + sw / 2; x <= tray.x + tray.w - sw / 2 + 1; x += Math.max(sw / 2 | 0, 20)) grid.push(V(x, y));
  return { cols, rows, cw, ch, padx, pady, BW, BH, n, area, ref, board, tray, slots, grid };
}

// ============================================================ LIDAR INPUT
/** Base class. poll(dt) returns raw detections: { tid, x, y, conf } with x, y in 0..1 of the floor. */
class LidarAdapter { name = "BASE"; simulated = false; poll() { return []; } key() { } setMode() { } }
/** PLACEHOLDER: connect the manufacturer's data here (in a browser usually a WebSocket sent by a small bridge program). */
class HardwareLidarAdapter extends LidarAdapter { name = "HARDWARE (not integrated)"; }
const MOUSE = { x: 0, y: 0, in: false, moved: false, right: false }, KEYS = {};
class SimulatedLidar extends LidarAdapter {
  name = "SIMULATOR"; simulated = true; duo = false; mouseOn = false;
  feet = [{ x: .5, y: .5, on: false, tid: 101, lost: false, conf: .95 }, { x: .75, y: .5, on: false, tid: 202, lost: false, conf: .95 }];
  setMode(duo) { this.duo = duo; Object.assign(this.feet[0], { x: duo ? .25 : .5, on: false, lost: false }); Object.assign(this.feet[1], { x: .75, on: false, lost: false }); }
  key(k) {
    const f = this.feet, nxt = c => c === .95 ? .5 : c === .5 ? .2 : .95;
    if (k === "Space") f[0].on = !f[0].on; else if (k === "Enter") { const t = f[this.duo ? 1 : 0]; t.on = !t.on; } else if (k === "F1") f[0].lost = !f[0].lost; else if (k === "F2") f[1].lost = !f[1].lost;
    else if (k === "F6") f[0].tid++; else if (k === "F7") f[1].tid++; else if (k === "F8") f[0].conf = nxt(f[0].conf); else if (k === "F9") f[1].conf = nxt(f[1].conf);
  }
  poll(dt) {
    const sp = .55 * dt, f = this.feet, d = k => KEYS[k] ? 1 : 0; let km = false;
    const mv = (t, l, r, u, b) => { const dx = d(r) - d(l), dy = d(b) - d(u); if (dx || dy) { km = true; t.x = clamp(t.x + dx * sp, 0, 1); t.y = clamp(t.y + dy * sp, 0, 1); } };
    mv(f[0], "KeyA", "KeyD", "KeyW", "KeyS"); mv(f[this.duo ? 1 : 0], "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown");
    if (MOUSE.moved) { this.mouseOn = true; MOUSE.moved = false; } if (km) this.mouseOn = false;
    let mf = null; if (this.mouseOn && MOUSE.in) { mf = f[this.duo && MOUSE.x >= LW / 2 ? 1 : 0]; mf.x = MOUSE.x / LW; mf.y = MOUSE.y / LH; }
    const out = f.filter(t => (t.on || t === mf) && !t.lost).map(t => ({ tid: t.tid, x: t.x, y: t.y, conf: t.conf })); if (MOUSE.right && MOUSE.in) out.push({ tid: 99, x: MOUSE.x / LW, y: MOUSE.y / LH, conf: .9 }); return out;
  }
}
/** Tracks ONE calibrated foot (by tracking id) for one player. Never silently switches feet. */
class FootTracker {
  constructor(pid, zone) { this.pid = pid; this.zone = zone; this.reset(); }
  reset() { this.tid = null; this.calibrated = this.lost = this.detected = false; this.seen = 0; this.x = this.y = .5; this.conf = 0; }
  calibrate(tid, now) { this.tid = tid; this.calibrated = true; this.lost = false; this.seen = now; }
  inZone(d) { return d.x >= this.zone[0] && d.x < this.zone[1]; }
  update(dets, now) {
    const minc = lerp(.65, .15, sens()), grace = lerp(.12, .9, stab()); let det = null;
    if (this.calibrated) { for (const d of dets) if (d.tid === this.tid && d.conf >= minc) det = d; if (det) { this.seen = now; this.lost = false; this.x = clamp(det.x, this.zone[0] + .004, Math.min(this.zone[1], 1) - .004); this.y = clamp(det.y, 0, 1); this.conf = det.conf; } else if (now - this.seen > grace) this.lost = true; }
    this.detected = !!det;
  }
}
const INPUT = {
  adapter: new SimulatedLidar(), duo: null, trackers: [], raw: [], clock: 0,
  setMode(duo) { if (duo === this.duo) return; this.duo = duo; this.adapter.setMode(duo); this.trackers = [new FootTracker(0, [0, duo ? .5 : 1.0001])]; if (duo) this.trackers.push(new FootTracker(1, [.5, 1.0001])); },
  reset() { this.trackers.forEach(t => t.reset()); },
  update(dt, hostInputs) {
    this.clock += dt;
    const points = Array.isArray(hostInputs) ? hostInputs.filter(p => Number.isFinite(p?.x) && Number.isFinite(p?.y)) : [];
    if (points.length) {
      this.raw = this.trackers.flatMap(tracker => {
        const candidates = points.filter(point => tracker.inZone(point));
        if (!candidates.length) return [];
        const anchor = tracker.calibrated ? tracker : { x: (tracker.zone[0] + tracker.zone[1]) / 2, y: .5 };
        candidates.sort((a, b) => hypot(a.x - anchor.x, a.y - anchor.y) - hypot(b.x - anchor.x, b.y - anchor.y));
        const point = candidates[0];
        return [{
          tid: point.trackId ?? point.trackingId ?? point.tid ?? point.id ?? `host-${tracker.pid}`,
          x: clamp(point.x, 0, 1),
          y: clamp(point.y, 0, 1),
          conf: Number.isFinite(point.conf) ? point.conf : Number.isFinite(point.confidence) ? point.confidence : .95
        }];
      });
    } else {
      this.raw = this.adapter.poll(dt);
    }
    for (const tracker of this.trackers) tracker.update(this.raw, this.clock);
  },
  ready() { return this.trackers.every(t => t.calibrated && !t.lost && t.detected); },
};

// ============================================================ EFFECTS / BACKGROUND
const FX = {
  p: [], acc: 0, MAX: 600,
  burst(x, y, col, n = 18, sp = 260, life = .8, size = 6, grav = 320) { while (n-- > 0 && this.p.length < this.MAX) { const a = rnd(0, TAU), v = rnd(.3, 1) * sp; this.p.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - 60, t: life * rnd(.6, 1), L: life, s: size * rnd(.6, 1.2), c: col, g: grav, k: Math.random() < .33 ? 1 : 0, r: rnd(0, 6) }); } },
  confetti(dt, rate = 130) { for (this.acc += rate * dt; this.acc >= 1; this.acc--) if (this.p.length < this.MAX) this.p.push({ x: rnd(0, LW), y: -10, vx: rnd(-60, 60), vy: rnd(120, 260), t: 4.4, L: 4.4, s: rnd(7, 12), c: choice(RAINBOW), g: 40, k: 2, r: rnd(0, 6) }); },
  update(dt) { let j = 0; for (const q of this.p) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.g * dt; q.t -= dt; q.r += dt * 5; if (q.t > 0 && q.y < LH + 30) this.p[j++] = q; } this.p.length = j; },
  draw(g) {
    for (const q of this.p) {
      const r = q.s * Math.min(1, q.t / q.L * 1.6); if (r < .7) continue;
      if (q.k === 0) disc(g, q.x, q.y, r, C(q.c)); else if (q.k === 1) { starPath(g, q.x, q.y, r * 1.7, .45, q.r); g.fillStyle = C(q.c); g.fill(); }
      else { const a = q.r * .6, ca = cos(a), sa = sin(a), w = r * 1.1, h = r * .75 * cos(q.r); g.beginPath(); for (const [u, v] of [[w, h], [-w, h], [-w, -h], [w, -h]]) g.lineTo(q.x + u * ca - v * sa, q.y + u * sa + v * ca); g.fillStyle = C(h > 0 ? q.c : dark(q.c, .65)); g.fill(); }
    }
  },
};
function decoPiece(size, col, q) {
  const w = size, h = size * .8 | 0, pad = size * .3 + 10, pts = pieceOutline(pad, pad, w, h, q.c([-1, 1]), q.c([-1, 1]), q.c([-1, 1]), q.c([-1, 1])), key = "deco" + size + col + q.i(0, 1e6);
  return () => sprite(key, w + 2 * pad, h + 2 * pad, g => { trace(g, pts); g.save(); shadow(g, "rgba(0,0,20,.5)", 8, 3, 5); g.fillStyle = vgrad(g, 0, h + 2 * pad, C(lite(col, 70)), C(col)); g.fill(); g.restore(); bevel(g, pts, 0, 0, 2.6); });
}
const BG = {
  t: 0, deco: [], stars: [], base: null, ep: -1,
  init() { const q = seeded(5); for (let i = 0; i < 14; i++) this.deco.push({ s: decoPiece(q.i(64, 120), RAINBOW[i % 6], q), x: q.u(0, LW), y: q.u(0, LH), vx: q.u(-25, 25), vy: q.u(-25, 25), r: q.u(0, TAU), vr: q.u(-.3, .3) }); for (let i = 0; i < 46; i++) this.stars.push([q.u(0, LW), q.u(0, LH), q.u(0, 6), q.c([8, 10, 15])]); },
  still() {
    if (this.ep === EPOCH) return this.base; this.ep = EPOCH; const c = this.base = newCanvas(LW, LH), g = c.g, q = seeded(3), n = 160;
    g.fillStyle = vgrad(g, 0, LH, "rgb(13,14,52)", "rgb(60,26,122)"); g.fillRect(0, 0, LW, LH);
    for (const [x, y, r, col, a] of [[.16, .3, 620, VIOLET, .47], [.52, .52, 560, CYAN, .31], [.86, .7, 640, PINK, .41], [.9, .05, 460, [70, 110, 255], .43], [.1, 1, 520, [60, 90, 255], .35]]) glow(g, LW * x, LH * y, r, col, a);
    g.strokeStyle = "rgba(190,200,255,.085)"; g.lineWidth = 1.5; for (let r = 0; r <= LH / n; r++) for (let k = 0; k < LW / n; k++) for (const v of [false, true]) { g.beginPath(); for (const p of edgePts(k * n, r * n, v ? k * n : k * n + n, v ? r * n + n : r * n, q.c([-1, 1]), v)) g.lineTo(...p); g.stroke(); }
    g.save(); g.scale(LW / 2, LH / 2); g.translate(1, 1); const v = g.createRadialGradient(0, 0, .75, 0, 0, 1.42); v.addColorStop(0, "rgba(4,4,26,0)"); v.addColorStop(1, "rgba(4,4,26,.7)"); g.fillStyle = v; g.fillRect(-1, -1, 2, 2); g.restore(); return c;
  },
  update(dt) { this.t += dt; for (const d of this.deco) { d.x = (d.x + d.vx * dt + 130 + LW + 260) % (LW + 260) - 130; d.y = (d.y + d.vy * dt + 130 + LH + 260) % (LH + 260) - 130; d.r += d.vr * dt; } },
  draw(g, n = 14) {
    put(g, this.still(), 0, 0);
    [VIOLET, CYAN, PINK].forEach((c, i) => glow(g, LW * (.2 + .3 * i) + sin(this.t * .3 + i) * 160, LH * (.3 + .2 * i) + cos(this.t * .25 + i) * 110, 380, c, .2));
    for (const [x, y, ph, r] of this.stars) glow(g, x, y, r, WHITE, .2 + .6 * (.5 + .5 * sin(this.t * 1.4 + ph)) ** 2);
    for (let i = 0; i < n; i++) { const d = this.deco[i]; g.save(); g.translate(d.x, d.y); g.rotate(d.r); g.globalAlpha = .5; putC(g, d.s(), 0, 0); g.restore(); }
  },
};

// ============================================================ UI COMPONENTS
class Button {
  constructor(r, label, cb, col = CYAN, o = {}) { Object.assign(this, { r, label, cb, col, size: 48, dwell: CFG.menu_dwell, enabled: true, icon: null, ldx: 0, selected: false, id: "" }, o); this.prog = 0; this.hot = false; }
  update(dt, ptr, clicks) {
    this.hot = this.enabled && ptr.some(p => inside(this.r, p.x, p.y)); let fire = this.enabled && clicks.some(p => inside(this.r, p.x, p.y));
    if (this.hot) { this.prog += dt / this.dwell; if (this.prog >= 1) fire = true; } else this.prog = Math.max(0, this.prog - dt * 2.5);
    if (fire) { this.prog = 0; AUDIO.play("select"); this.cb(); }
  }
  draw(g) {
    const r = this.hot ? inflate(this.r, this.r.w * .03, this.r.h * .03) : this.r, w = r.w, h = r.h, rad = Math.min(28, h / 2), rim = this.hot || this.selected, col = this.enabled ? this.col : [70, 74, 110], tc = this.enabled ? NAVY : [150, 155, 190];
    put(g, sprite(`key${w}|${h}|${col}|${rim}|${this.label}|${this.size}|${this.id}|${this.ldx}`, w + 40, h + 56, c => {
      const q = R(20, 20, w, h); c.save(); shadow(c, "rgba(0,0,10,.6)", 18, 0, 9); fillRR(c, R(20, 29, w, h), C(dark(col)), rad); c.restore();
      fillRR(c, q, vgrad(c, 20, 20 + h, C(lite(col)), C(col)), rad); fillRR(c, R(28, 26, w - 16, h * .4), "rgba(255,255,255,.22)", Math.min(rad, h * .2)); strokeRR(c, q, rim ? "#fff" : C(lite(col), .6), rad, rim ? 5 : 2);
      if (this.icon) this.icon(c, q, tc); if (this.label) { const s = fit(this.label, "btn", this.size, w - 30 - 2 * Math.abs(this.ldx)); c.font = font("btn", s); c.textAlign = "center"; c.fillStyle = C(tc); c.fillText(this.label, 20 + w / 2 + this.ldx, 20 + h / 2 + s * .35); }
    }), r.x - 20, r.y - 20);
    if (this.prog > 0) { g.save(); g.beginPath(); g.rect(r.x + 6, r.y + 6, (w - 12) * this.prog, h - 12); g.clip(); fillRR(g, inflate(r, -12), "rgba(255,255,255,.38)", rad - 6); g.restore(); }
  }
}
const iconGear = (g, r, col) => { const m = mid(r), k = r.w * .24; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; disc(g, m.x + cos(a) * k * 1.15, m.y + sin(a) * k * 1.15, k * .3, C(col)); } disc(g, m.x, m.y, k, C(col)); disc(g, m.x, m.y, k * .45, C(CYAN)); };
const iconPause = (g, r, col) => { const m = mid(r); for (const d of [-8, 8]) fillRR(g, R(m.x + d - 5, m.y - 14, 10, 28), C(col), 4); };
const iconFeet = n => (g, r, col) => { for (let k = 0; k < n; k++) drawFoot(g, r.x + 62 + k * 56, r.y + r.h / 2, 1, col, k % 2 === 0); };
const iconLevel = (n, open) => (g, r, col) => { const m = mid(r); if (!open) { fillRR(g, R(m.x - 16, m.y - 12, 32, 26), C(col), 5); g.beginPath(); g.arc(m.x, m.y - 14, 10, PI, TAU); g.strokeStyle = C(col); g.lineWidth = 5; g.stroke(); } g.font = font("info", 19); g.textAlign = "center"; g.fillStyle = C(col); g.fillText(n + " pcs", m.x, r.y + r.h - 12); };

// ============================================================ PLAYER SESSION (gameplay + interaction state machine)
const STILL_R = 38;
class PlayerSession {
  constructor(pid, name, col, L, pic) {
    Object.assign(this, { pid, name, col, L, pic, pieces: makePuzzle(pic.img, L), state: "IDLE", hover: null, carried: null, hold: 0, tgt: 0, still: 0, cool: 0, lostT: 0, foot: V(LW / 2, LH / 2), init: false, anchor: V(), placed: 0, done: false, time: null, frozen: true, active: false, status: "WAITING", rings: [], doneFx: 0, block: null, armed: false, trail: [], warmI: 0, bar: 0 });
    this.n = this.pieces.length; this.snapR = Math.max(.55 * Math.min(L.cw, L.ch), 30); const ord = shuffle([...Array(this.n).keys()]);
    for (const p of this.pieces) { p.target = V(L.board.x + (p.c + .5) * L.cw, L.board.y + (p.r + .5) * L.ch); const s = L.slots[ord[p.id]]; p.home = V(s.x, s.y); p.pos = V(s.x, s.y); p.dest = V(s.x, s.y); }
  }
  prewarm() { if (this.warmI < this.n) this.pieces[this.warmI++].warm(); }      // one piece per countdown frame, nothing is built during play
  spotFree(p, c) { const r = q => R(q.x - p.W / 2, q.y - p.H / 2, p.W, p.H), a = r(c); return contains(this.L.tray, a) && !this.pieces.some(o => o !== p && !o.placed && overlap(a, r(o.dest))); }
  findSpot(p, at) {
    const z = this.L.tray, q = V(clamp(at.x, z.x + p.W / 2, z.x + z.w - p.W / 2), clamp(at.y, z.y + p.H / 2, z.y + z.h - p.H / 2)); if (this.spotFree(p, q)) return q; if (at === p.home && this.spotFree(p, p.home)) return { ...p.home };
    for (const g of this.L.grid.slice().sort((a, b) => dist(a, q) - dist(b, q))) if (this.spotFree(p, g)) return { ...g }; return { ...p.home };
  }
  pieceAt(f, tol) { let best = null, bd = 1e9; for (const p of this.pieces) { if (p.placed || p.carried || dist(p.pos, p.dest) > 8) continue; if (Math.abs(f.x - p.pos.x) <= p.cw / 2 + tol && Math.abs(f.y - p.pos.y) <= p.ch / 2 + tol) { const d = dist(p.pos, f); if (d < bd) { best = p; bd = d; } } } return best; }
  update(dt, tr, now) {
    for (const p of this.pieces) {
      if (!p.carried) { const dx = p.dest.x - p.pos.x, dy = p.dest.y - p.pos.y; if (dx * dx + dy * dy > .25) { const k = Math.min(1, dt * (p.placed ? 14 : 11)); p.pos.x += dx * k; p.pos.y += dy * k; } else { p.pos.x = p.dest.x; p.pos.y = p.dest.y; } }
      p.green = Math.max(0, p.green - dt); p.red = Math.max(0, p.red - dt);
    }
    this.rings = this.rings.filter(r => (r.t += dt) < .7); if (this.done) this.doneFx += dt; this.bar += (this.placed / this.n - this.bar) * Math.min(1, dt * 7); if (this.frozen) return;
    this.active = tr.detected && !tr.lost && tr.calibrated;
    if (tr.calibrated && (tr.detected || !tr.lost)) { const x = tr.x * LW, y = tr.y * LH; if (!this.init) { this.foot = V(x, y); this.init = true; } else { const k = 1 - Math.exp(-dt * lerp(30, 8, stab())); this.foot.x += (x - this.foot.x) * k; this.foot.y += (y - this.foot.y) * k; } }
    if (!this.active) {
      this.hold = this.tgt = this.still = 0; if (["HOVERING", "PLACED", "RETURNED"].includes(this.state)) { this.state = "IDLE"; this.hover = null; } if (this.state === "TARGET_HOLD" || this.state === "ORIGIN_HOLD") this.state = "CARRYING";
      this.status = tr.calibrated ? "TRACKING LOST!" : "NOT CALIBRATED"; if (this.carried && (this.lostT += dt) > 5) this.release(this.carried, this.findSpot(this.carried, this.carried.home)); return;
    }
    this.lostT = 0; const f = this.foot, tol = 4 + 16 * sens(), near = this.snapR + 12 * sens();
    if (this.state === "PLACED" || this.state === "RETURNED") { this.cool += dt; this.status = this.state === "PLACED" ? "GREAT!" : "HOVER ON A PIECE TO PICK IT"; if (this.cool > .3) this.state = "IDLE"; }
    else if (this.state === "IDLE" || this.state === "HOVERING") {
      const k = this.block;                                                       // a released piece can be re-picked only after the foot leaves it
      if (k && !(Math.abs(f.x - k.dest.x) <= k.cw / 2 + tol + 12 && Math.abs(f.y - k.dest.y) <= k.ch / 2 + tol + 12)) this.block = null;
      let p = this.pieceAt(f, tol + (this.hover ? 12 : 0)); if (p === this.block) p = null; if (p !== this.hover) this.hold = 0; this.hover = p; this.state = p ? "HOVERING" : "IDLE"; this.status = p ? "HOLD TO PICK UP" : "HOVER ON A PIECE TO PICK IT";
      if (p && (this.hold += dt) >= PICK_HOLD) this.pick(p);
    } else {
      const c = this.carried, k = 1 - Math.exp(-dt * 18); c.pos.x += (f.x - c.pos.x) * k; c.pos.y += (f.y - c.pos.y) * k;
      if (dist(f, c.target) < near) { if (this.state !== "TARGET_HOLD") { this.state = "TARGET_HOLD"; this.tgt = 0; } this.tgt += dt; this.still = 0; this.status = "HOVER HERE TO PLACE"; if (this.tgt >= PLACE_HOLD) this.place(c, now - (this.tgt - PLACE_HOLD)); return; }
      if (dist(f, c.dest) < near) {
        if (this.state !== "ORIGIN_HOLD") this.tgt = 0; this.still = 0; this.anchor = { ...f };
        if (this.armed) { this.state = "ORIGIN_HOLD"; this.tgt += dt; this.status = "HOLD TO DESELECT"; if (this.tgt >= PICK_HOLD) this.release(c, { ...c.dest }); } else { this.state = "CARRYING"; this.status = "HOVER TO THE MATCHING SPOT"; }
      } else {
        this.armed = true; this.state = "CARRYING"; this.tgt = 0; this.status = "HOVER TO THE MATCHING SPOT"; if (dist(f, this.anchor) > STILL_R) { this.anchor = { ...f }; this.still = 0; } else { this.still += dt; if (this.still > .5) this.status = "HOLD STILL TO DROP"; if (this.still >= CFG.drop_hold) this.drop(); }
      }
    }
  }
  pick(p) { p.carried = true; this.carried = p; this.state = "CARRYING"; this.hover = null; this.hold = this.still = this.tgt = 0; this.anchor = { ...this.foot }; this.armed = false; AUDIO.play("pickup"); FX.burst(p.pos.x, p.pos.y, this.col, 14, 200, .5, 5, 100); this.rings.push({ x: p.pos.x, y: p.pos.y, t: 0, c: this.col }); }
  place(c, ts) { const { x, y } = c.target; c.placed = true; c.carried = false; c.dest = V(x, y); this.carried = null; c.green = 1; this.placed++; this.state = "PLACED"; this.cool = 0; AUDIO.play("correct"); FX.burst(x, y, [120, 255, 160], 26, 280, .9, 6, 200); FX.burst(x, y, YELLOW, 10, 200, .7, 5, 100); this.rings.push({ x, y, t: 0, c: GREEN }); if (this.placed === this.n) { this.done = true; this.time = ts; AUDIO.play("complete"); } }
  drop() { const c = this.carried, f = this.foot; let at = c.home; if (inside(inflate(this.L.board, 24), f.x, f.y)) { c.red = .9; AUDIO.play("wrong"); } else if (inside(this.L.tray, f.x, f.y)) at = { ...f }; this.release(c, this.findSpot(c, at)); }
  release(c, spot) { c.dest = spot; c.carried = false; this.carried = null; this.block = c; this.state = "RETURNED"; this.cool = this.still = 0; AUDIO.play("move"); }

  // -------- drawing
  guides(g, x, y) { g.lineWidth = 2; g.strokeStyle = "rgba(170,185,255,.4)"; for (const p of this.pieces) { trace(g, p.pts, x + p.c * this.L.cw - this.L.padx, y + p.r * this.L.ch - this.L.pady); g.stroke(); } }
  snapshot() { const { BW, BH, board } = this.L; const c = newCanvas(BW, BH, 1.6), g = c.g; g.fillStyle = "rgb(22,26,70)"; g.fillRect(0, 0, BW, BH); if (this.done) g.drawImage(this.pic.img, 0, 0, BW, BH); else { this.guides(g, 0, 0); for (const p of this.pieces) if (p.placed) { const t = p.tl(p.target); put(g, p.face(), t.x - board.x - PAD, t.y - board.y - PAD); } } return c; }
  resting(p) { return !p.carried && p !== this.hover && p.pos.x === p.dest.x && p.pos.y === p.dest.y && p.green <= 0 && p.red <= 0; }
  key() { let k = ""; for (const p of this.pieces) k += this.resting(p) ? (p.placed ? "P" : (p.pos.x | 0) + "," + (p.pos.y | 0)) + ";" : "-;"; return k; }      // changes only when the motionless part of the picture changes
  drawStatic(g) {
    const L = this.L, m = mid(L.board), n = mid(L.ref); glass(g, inflate(L.ref, 18), this.col, 16, "rgba(255,255,255,.24)"); g.imageSmoothingQuality = "high"; g.drawImage(this.pic.img, L.ref.x, L.ref.y, L.BW, L.BH); glass(g, inflate(L.board, 18), [104, 116, 214], 16, "rgba(10,12,42,.94)"); this.guides(g, L.board.x, L.board.y);
    text(g, "REFERENCE", "info", 18, [200, 210, 255], n.x, L.ref.y - 21); text(g, "YOUR PUZZLE", "info", 18, [200, 210, 255], m.x, L.board.y - 21); glass(g, L.tray, [84, 88, 170], 22, "rgba(150,160,255,.13)");
    for (const p of this.pieces) if (this.resting(p)) { const t = p.tl(); put(g, p.placed ? p.face() : p.lift(), t.x - PAD, t.y - PAD); }
  }
  draw(g, t) {
    const L = this.L, b = L.board, c = this.carried, at = (s, p, q) => { const o = p.tl(q); put(g, s, o.x - PAD, o.y - PAD); };
    if (c && this.state === "TARGET_HOLD") { g.globalAlpha = .5; at(c.sil([80, 255, 140]), c, c.target); g.globalAlpha = 1; at(c.edge([120, 255, 170], 4), c, c.target); }
    for (const p of this.pieces) if (p.placed && !this.resting(p)) { at(p.face(), p); if (p.green > 0) { g.globalAlpha = .6 * p.green; at(p.sil([80, 255, 140]), p); g.globalAlpha = Math.min(1, p.green * 1.5); at(p.edge([120, 255, 170], 4), p); g.globalAlpha = 1; } }
    if (this.done) {
      g.globalAlpha = clamp(this.doneFx * 1.5, 0, 1); g.drawImage(this.pic.img, b.x, b.y, b.w, b.h); g.globalAlpha = 1; strokeRR(g, inflate(b, 18), "rgb(120,255,170)", 16, 5); const k = this.doneFx * 1.1;
      if (k > .1 && k < 1.1) { g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip(); glow(g, b.x + b.w * (k - .1), b.y + b.h / 2, b.h, WHITE, .7); g.restore(); }
    }
    for (const p of this.pieces) if (!p.placed && p !== c && !this.resting(p)) { at(p.lift(), p); if (p.red > 0) at(p.edge([255, 70, 80], 5), p); if (p === this.hover && !this.frozen) { at(p.edge(CYAN, 4), p); const r = Math.max(p.cw, p.ch) * .5 + 20; disc(g, p.pos.x, p.pos.y, r, "rgba(28,40,100,.85)", 8); ring(g, p.pos.x, p.pos.y, r, 8, this.hold / PICK_HOLD, CYAN); } }
    if (c) {
      glow(g, c.pos.x, c.pos.y, Math.max(c.W, c.H) * .8, this.col, .5); putC(g, c.big(), c.pos.x, c.pos.y, 1.12);
      if (this.state === "TARGET_HOLD") { disc(g, c.target.x, c.target.y, this.snapR + 6, "rgb(24,90,60)", 9); ring(g, c.target.x, c.target.y, this.snapR + 6, 9, this.tgt / PLACE_HOLD, GREEN); } else if (this.state === "ORIGIN_HOLD") ring(g, c.dest.x, c.dest.y, this.snapR + 6, 9, this.tgt / PICK_HOLD, ORANGE); else if (this.still > .5) ring(g, c.pos.x, c.pos.y, Math.max(c.cw, c.ch) * .5 + 18, 8, this.still / CFG.drop_hold, ORANGE);
    }
    for (const r of this.rings) { const k = r.t / .7; disc(g, r.x, r.y, 20 + 100 * easeOut(k), C(r.c, 1 - k), 1 + 8 * (1 - k)); }
    if (this.init && !this.frozen) {
      const f = this.foot; if (!this.active) { disc(g, f.x, f.y, 20, C(RED), 3); return; } const T = this.trail, l = T[T.length - 1]; if (!l || dist(l, f) > 7) T.push({ x: f.x, y: f.y, t }); while (T.length && (t - T[0].t > .35 || T.length > 30)) T.shift();
      for (const q of T) { const k = 1 - (t - q.t) / .35; glow(g, q.x, q.y, 6 + 14 * k, this.col, .5 * k); } glow(g, f.x, f.y, 50, this.col, .66); disc(g, f.x, f.y, 19, C(this.col), 4); disc(g, f.x, f.y, 7, "#fff");
    }
  }
}

// ============================================================ SCREENS
class Screen {
  name = "screen"; buttons = []; t = 0; enter() { } key(k) { if (k === "Escape") G.toMenu(); }
  update(dt) { this.t += dt; if (this.t > .4) { const p = G.pointers(); for (const b of this.buttons.slice()) b.update(dt, p, G.clicks); } }
  drawButtons(g) { for (const b of this.buttons) b.draw(g); }
}
class MenuScreen extends Screen {
  name = "menu";
  constructor() { super(); this.buttons = [new Button(R(230, 520, 560, 190), "SINGLE PLAYER", () => G.pickMode("single"), CYAN, { size: 54, icon: iconFeet(1), ldx: 40, id: "f1" }), new Button(R(810, 520, 560, 190), "DUO PLAYER", () => G.pickMode("duo"), ORANGE, { size: 54, icon: iconFeet(2), ldx: 62, id: "f2" }), new Button(R(1480, 30, 90, 90), "", () => G.goto(new SettingsScreen()), VIOLET, { icon: iconGear, id: "gear" }), new Button(R(40, 900, 200, 70), "EXIT", () => G.quit(), [200, 80, 110], { size: 34 })]; }
  enter() { AUDIO.play("menu"); } key() { }
  draw(g) {
    BG.draw(g); const s = "PUZZLE MUZZLE", size = fit(s, "title", 190, 1400 - 190 * .03 * 13), ws = [...s].map(c => width(c, "title", size) + size * .03); let x = LW / 2 - ws.reduce((a, b) => a + b) / 2;
    [...s].forEach((c, i) => { if (c !== " ") putC(g, outlined(c, "title", size, RAINBOW[i % 6], INK, 8), x + ws[i] / 2, 270 + sin(this.t * 2.5 + i * .5) * 10); x += ws[i]; });
    text(g, "THINK. MOVE. SOLVE.", "reward", 62, YELLOW, LW / 2, 415, { maxw: 900, outline: INK, ow: 5 }); this.drawButtons(g); text(g, "MYRA ACADEMY  -  INTERACTIVE FLOOR", "info", 22, [170, 180, 240], LW / 2, 940);
  }
}
class IntroScreen extends Screen {
  name = "intro"; demo = decoPiece(70, ORANGE, seeded(5)); popped = false;
  constructor(mode) { super(); this.mode = mode; this.sel = clamp(G.level, 1, PROG[mode]); this.build(); }
  build() {
    const L = LEVELS[this.mode], n = L.length; this.buttons = L.map((lv, i) => { const open = lv.level <= PROG[this.mode]; return new Button(R(1200 - (n * 112 - 12) / 2 + i * 112, 320, 100, 110), open ? "" + lv.level : "", () => { this.sel = G.level = lv.level; AUDIO.play("menu"); this.build(); }, open ? CYAN : GREY, { size: 50, enabled: open, icon: iconLevel(lv.pieces, open), id: "lv" + lv.pieces, dwell: 1.2, selected: lv.level === this.sel }); });
    this.buttons.push(new Button(R(540, 790, 520, 150), "START", () => { G.level = this.sel; G.startRound(); }, GREEN, { size: 72 }), new Button(R(40, 900, 200, 70), "BACK", () => G.toMenu(), VIOLET, { size: 34 }));
  }
  update(dt) { super.update(dt); FX.update(dt); }
  draw(g) {
    BG.draw(g, 8); const one = this.mode === "single"; text(g, "READY TO SOLVE?", "reward", 110, WHITE, LW / 2, 90, { maxw: 1300, outline: INK, ow: 6 }); text(g, one ? "SINGLE PLAYER" : "DUO PLAYER", "btn", 36, one ? CYAN : ORANGE, LW / 2, 170); glass(g, R(100, 210, 780, 500), VIOLET); glass(g, R(900, 210, 600, 500), ORANGE);
    const T = this.t % 9, A = V(260, 520), B = V(680, 330), fr = R(575, 260, 210, 140), mix = (p, q, k) => V(lerp(p.x, q.x, k), lerp(p.y, q.y, k)), placed = T >= 7; let step, fp, pick = 0, hold = 0, carry = false; strokeRR(g, fr, "rgba(255,255,255,.45)", 12, 3);
    if (T < 2.5) { step = 0; fp = mix(V(160, 640), A, easeOut(T)); pick = (T - 1) / PICK_HOLD; } else if (T < 5.5) { step = 1; fp = mix(A, B, easeOut((T - 2.5) / 2.5)); carry = true; } else { step = 2; fp = B; carry = !placed; hold = placed ? 0 : (T - 5.5) / PLACE_HOLD; }
    if (placed && !this.popped) FX.burst(B.x, B.y, [120, 255, 160], 20, 250, .8, 6, 200); this.popped = placed; const pp = carry ? fp : placed ? B : A; putC(g, this.demo(), pp.x, pp.y); if (placed) strokeRR(g, fr, C(GREEN), 12, 4); FX.draw(g);
    ring(g, fp.x, fp.y, 62, 10, pick, CYAN); ring(g, fp.x, fp.y, 62, 10, hold, GREEN); drawFoot(g, fp.x, fp.y, 1.1, CYAN, true, [10, 10, 40]);
    ["1  PICK", "2  MOVE", "3  PLACE"].forEach((s, i) => { const x = 270 + i * 220, on = i === step; fillRR(g, R(x - 100, 637, 200, 56), on ? C(YELLOW) : "rgb(50,54,110)", 28); text(g, s, "btn", 28, on ? NAVY : [190, 195, 240], x, 665); });
    const L = LEVELS[this.mode][this.sel - 1]; text(g, "CHOOSE LEVEL", "btn", 40, WHITE, 1200, 255); this.drawButtons(g); text(g, `LEVEL ${L.level}  -  ${L.pieces} PIECES  -  ${L.difficulty.toUpperCase()}  -  ${G.limit / 60 | 0} MIN`, "info", 22, YELLOW, 1200, 595, { maxw: 560 }); text(g, "Finish a level to unlock the next one", "info", 20, [170, 180, 240], 1200, 645);
  }
}
class SettingsScreen extends Screen {
  name = "settings"; rows = []; msg = "";
  constructor() {
    super(); let y = 120; const B = (r, l, cb, c, o) => { const b = new Button(r, l, cb, c, o); this.buttons.push(b); return b; };
    for (const [l, k] of [["Interaction sensitivity", "sensitivity"], ["Foot tracking stability", "stability"], ["Sound volume", "sound_volume"], ["Music volume", "music_volume"]]) { const chg = d => { SET[k] = clamp(SET[k] + d, 0, 100); saveSettings(); AUDIO.volume(); }; this.rows.push([l, k, y]); B(R(1000, y, 80, 62), "-", () => chg(-5), VIOLET, { size: 44, dwell: .9 }); B(R(1240, y, 80, 62), "+", () => chg(5), VIOLET, { size: 44, dwell: .9 }); y += 78; }
    for (const [l, k, cb] of [["Sound", "sound_on"], ["Fullscreen", "fullscreen", () => G.fullscreen(SET.fullscreen)], ["Debug mode", "debug"]]) { this.rows.push([l, k, y]); B(R(1000, y, 320, 62), "", () => { SET[k] = !SET[k]; saveSettings(); AUDIO.volume(); if (cb) cb(); }, VIOLET, { size: 34, dwell: .9 }).tog = k; y += 78; }
    B(R(1000, y, 320, 62), "RESET", () => { INPUT.reset(); this.msg = "Calibration cleared"; }, ORANGE, { size: 34, dwell: 1.2 }); this.cy = y; B(R(40, 900, 200, 70), "BACK", () => G.toMenu(), GREEN, { size: 34 });
  }
  draw(g) {
    BG.draw(g, 4); text(g, "SETTINGS", "title", 84, WHITE, LW / 2, 56, { outline: INK, ow: 6 }); glass(g, R(200, 104, 1200, 652), VIOLET);
    for (const [l, k, y] of this.rows) { text(g, l, "info", 32, WHITE, 260, y + 31, { anchor: "left" }); if (typeof SET[k] === "number") text(g, SET[k] + "%", "timer", 36, YELLOW, 1160, y + 31, { maxw: 130 }); }
    text(g, "Calibration reset", "info", 32, WHITE, 260, this.cy + 31, { anchor: "left" }); text(g, this.msg, "info", 24, GREEN, 970, this.cy + 31, { anchor: "right" }); text(g, "Sensitivity changes detection tolerance - not movement speed.", "info", 22, [170, 180, 240], LW / 2, 860); for (const b of this.buttons) if (b.tog) b.label = SET[b.tog] ? "ON" : "OFF"; this.drawButtons(g);
  }
}
class CalibScreen extends Screen {
  name = "calibration"; doneT = 0;
  constructor(next) { super(); this.next = next; this.duo = G.mode === "duo"; this.buttons = [new Button(R(40, 900, 200, 70), "BACK", () => G.toMenu(), VIOLET, { size: 34 })]; this.areas = (this.duo ? [[400, 170], [1200, 170]] : [[800, 200]]).map(([x, r]) => ({ x, y: 560, r, prog: 0, cand: null, done: false })); }
  enter() { INPUT.reset(); }
  update(dt) {
    super.update(dt); FX.update(dt); if (G.screen !== this) return; const minc = lerp(.65, .15, sens());
    this.areas.forEach((a, i) => {
      if (a.done) return; const tr = INPUT.trackers[i], d = q => hypot(q.x * LW - a.x, q.y * LH - a.y), ins = INPUT.raw.filter(q => tr.inZone(q) && q.conf >= minc && d(q) < a.r); if (!ins.some(q => q.tid === a.cand)) { a.cand = null; a.prog = 0; }
      if (a.cand === null) { if (ins.length) a.cand = ins.sort((p, q) => d(p) - d(q))[0].tid; } else if ((a.prog += dt) >= CFG.calibration_hold) { tr.calibrate(a.cand, INPUT.clock); a.done = true; AUDIO.play("calib"); FX.burst(a.x, a.y, GREEN, 40, 400, 1.2, 8, 200); }
    });
    if (this.areas.every(a => a.done) && (this.doneT += dt) > 1) this.next();
  }
  draw(g) {
    BG.draw(g, 6); text(g, "CALIBRATION", "title", 96, WHITE, LW / 2, 80, { outline: INK, ow: 6 }); text(g, "STAND ON THE GLOWING CIRCLE WITH ONE FOOT", "info", 30, YELLOW, LW / 2, 160); text(g, `Hold still for ${CFG.calibration_hold} seconds`, "info", 26, [190, 200, 255], LW / 2, 205);
    this.areas.forEach((a, i) => {
      const { x, y, r, done } = a, col = done ? GREEN : this.duo ? PCOL[i] : CYAN; glow(g, x, y, r + 90, col, .6 + .24 * sin(this.t * 3)); disc(g, x, y, r, "rgb(14,18,60)"); if (!done) for (const o of [0, .5]) { const k = (this.t * .5 + o) % 1; disc(g, x, y, r * (.5 + .45 * k), C(col, .5 * (1 - k)), 3); } disc(g, x, y, r, C(col), 8);
      text(g, this.duo ? "PLAYER " + "AB"[i] : "PLAYER", "name", 46, col, x, y - r - 50);
      if (done) { g.beginPath(); g.moveTo(x - 60, y); g.lineTo(x - 15, y + 50); g.lineTo(x + 70, y - 50); g.lineWidth = 22; g.lineCap = g.lineJoin = "round"; g.strokeStyle = C(GREEN); g.stroke(); text(g, "CALIBRATED!", "reward", 48, GREEN, x, y + r + 50); }
      else { drawFoot(g, x, y, 2 + .1 * sin(this.t * 4), col, true, [10, 10, 40]); ring(g, x, y, r + 14, 14, a.prog / CFG.calibration_hold, YELLOW); text(g, "PLACE ONE FOOT HERE", "info", 28, WHITE, x, y + r + 50, { maxw: 420 }); }
    });
    if (INPUT.adapter.simulated) text(g, "FLOOR INPUT: hold a foot or pointer on the circle  |  or WASD + SPACE" + (this.duo ? "  |  Player B: arrows + ENTER" : ""), "info", 22, [170, 180, 240], LW / 2, 930, { maxw: 1100 }); FX.draw(g); this.drawButtons(g);
  }
}
class PlayScreen extends Screen {
  name = "play"; phase = "countdown"; cd = 0; round = 0; paused = false; first = null; endT = 0; warned = -1; lastCd = -1; result = null; layer = null; layerKey = "";
  constructor(mode, level) {
    super(); this.mode = mode; this.duo = mode === "duo"; this.level = level; const info = LEVELS[mode][level - 1]; this.n = info.pieces; this.diff = info.difficulty; this.limit = G.limit; const pics = LIB.choose(this.duo ? 2 : 1);
    this.sessions = (this.duo ? [R(24, 118, 764, 872), R(812, 118, 764, 872)] : [R(40, 118, 1520, 872)]).map((a, i) => new PlayerSession(i, this.duo ? "PLAYER " + "AB"[i] : "PLAYER", PCOL[i], computeLayout(a, this.n), pics[i]));
    this.pauseBtn = new Button(R(1510, 6, 70, 50), "", () => { if (this.phase === "play") this.paused = true; }, VIOLET, { icon: iconPause, id: "pause" }); this.buttons = [this.pauseBtn]; this.pb = [new Button(R(560, 430, 480, 110), "RESUME", () => { this.paused = false; }, GREEN, { size: 52 }), new Button(R(560, 570, 480, 110), "MAIN MENU", () => G.toMenu(), ORANGE, { size: 52 })];
  }
  key(k) { if (k === "Escape" && this.phase === "play") this.paused = !this.paused; }
  update(dt) {
    this.t += dt; FX.update(dt); const S = this.sessions, tr = INPUT.trackers, all = now => S.forEach(s => s.update(dt, tr[s.pid], now)), ptr = G.pointers();
    if (this.phase === "countdown") { this.cd += dt; const k = this.cd | 0; if (k !== this.lastCd && k <= 3) { this.lastCd = k; AUDIO.play(k < 3 ? "count" : "go"); } all(0); S.forEach(s => s.prewarm()); if (this.cd >= 3.8) { this.phase = "play"; S.forEach(s => s.frozen = false); } }
    else if (this.phase === "play") { if (this.paused) { for (const b of this.pb) b.update(dt, ptr, G.clicks); return; } this.round += dt; all(this.round); this.pauseBtn.update(dt, ptr, G.clicks); const rem = this.limit - this.round; if (rem > 0 && rem <= 10 && (rem | 0) !== this.warned) { this.warned = rem | 0; AUDIO.play("warn"); } this.decide(); }
    else { this.endT += dt; all(this.round); if (this.result.outcome !== "timeup") FX.confetti(dt); if (this.endT > 2.6) G.goto(new ResultScreen(this.result)); }
  }
  decide() {
    const S = this.sessions, done = S.filter(s => s.done), over = this.round >= this.limit; if (!this.duo) { if (done.length) this.finish("win", 0); else if (over) this.finish("timeup", null); return; }
    if (done.length) { if (this.first === null) this.first = Math.min(...done.map(s => s.time)); if (done.length === 2 || over || this.round >= this.first + CFG.tie_threshold) { if (done.length === 2 && Math.abs(done[0].time - done[1].time) <= CFG.tie_threshold) this.finish("draw", null); else this.finish("win", done.sort((a, b) => a.time - b.time)[0].pid); } } else if (over) this.finish("timeup", null);
  }
  finish(outcome, winner) {
    this.phase = "ending"; const S = this.sessions; S.forEach(s => s.frozen = true); AUDIO.play({ win: "victory", timeup: "defeat", draw: "draw" }[outcome]);
    if (S.some(s => s.done) && (!this.duo || CFG.duo_unlock_on_any_finish)) { PROG[this.mode] = Math.max(PROG[this.mode], Math.min(LEVELS[this.mode].length, this.level + 1)); saveProgress(); }
    this.result = { mode: this.mode, level: this.level, outcome, winner, limit: this.limit, players: S.map(s => ({ name: s.name, col: s.col, snap: s.snapshot(), placed: s.placed, total: s.n, time: s.time, done: s.done })) }; if (outcome === "win") for (const s of S) if (s.done) { const m = mid(s.L.board); FX.burst(m.x, m.y, YELLOW, 60, 500, 1.6, 9, 200); }
  }
  paint(g) {                                                                       // motionless part of the round, repainted only when a piece settles
    put(g, BG.still(), 0, 0); g.fillStyle = "rgba(6,8,30,.78)"; g.fillRect(0, 0, LW, 64); text(g, `LEVEL ${this.level}  -  ${this.diff.toUpperCase()}`, "name", 28, WHITE, 30, 32, { anchor: "left" });
    for (const s of this.sessions) { const a = s.L.area, h = R(a.x, 70, a.w, 40); fillRR(g, h, "rgba(10,12,40,.82)", 20); strokeRR(g, h, C(s.col), 20, 3); text(g, s.name, "name", 27, s.col, a.x + 20, 90, { anchor: "left", maxw: 170 }); fillRR(g, R(a.x + 200, 79, Math.min(520, a.w - 470), 22), "rgb(40,44,100)", 11); }
    if (this.duo) { text(g, `DUO  -  ${this.n} PIECES EACH`, "name", 28, ORANGE, 1470, 32, { anchor: "right" }); g.fillStyle = "rgb(150,160,230)"; g.fillRect(LW / 2 - 1, 72, 2, 918); for (let y = 80; y < 990; y += 40) disc(g, LW / 2, y, 6, C(RAINBOW[(y / 40 | 0) % 6])); } for (const s of this.sessions) s.drawStatic(g);
  }
  draw(g) {
    const k = EPOCH + "|" + this.sessions.map(s => s.key()).join("|"); if (k !== this.layerKey) { if (!this.layer || this.layerEp !== EPOCH) { this.layer = newCanvas(LW, LH); this.layerEp = EPOCH; } this.paint(this.layer.g); this.layerKey = k; } put(g, this.layer, 0, 0);
    const rem = Math.max(0, this.limit - this.round), low = rem <= 10, f = rem / this.limit; if (this.phase === "ending") text(g, { win: "COMPLETE!", timeup: "TIME'S UP!", draw: "IT'S A DRAW!" }[this.result.outcome], "timer", 40, YELLOW, LW / 2, 31); else text(g, fmtTime(rem), "timer", 44, low ? ((this.t * 3 | 0) % 2 ? [255, 170, 170] : RED) : WHITE, LW / 2, 31);
    g.fillStyle = C(f > .5 ? GREEN : f > .2 ? YELLOW : RED); g.fillRect(0, 60, LW * f, 4); if (!this.duo) text(g, `PIECES ${this.sessions[0].placed} / ${this.n}`, "name", 28, CYAN, 1470, 32, { anchor: "right" }); this.pauseBtn.draw(g);
    for (const s of this.sessions) {
      const a = s.L.area, bw = Math.min(520, a.w - 470), x = a.x + 200, w = bw * s.bar; if (w > 3) { const c = s.placed < s.n ? GREEN : YELLOW; g.save(); g.beginPath(); g.rect(x, 79, w, 22); g.clip(); fillRR(g, R(x, 79, bw, 22), vgrad(g, 79, 101, C(lite(c, 70)), C(c)), 11); g.restore(); } text(g, `${s.placed} / ${s.n}`, "name", 19, WHITE, x + bw / 2, 90, { shadow: true });
      const lost = s.status === "TRACKING LOST!" || s.status === "NOT CALIBRATED"; text(g, s.done ? "COMPLETE!" : s.status, "info", 20, lost ? ((this.t * 3 | 0) % 2 ? [255, 170, 170] : RED) : WHITE, a.x + a.w - 16, 90, { anchor: "right", maxw: a.w - bw - 250 }); if (lost && !s.frozen) strokeRR(g, inflate(a, 6), C(RED), 14, 4); s.draw(g, this.t);
    }
    FX.draw(g); if (this.phase === "countdown" && this.cd < 4) { const n = this.cd | 0, q = this.cd - n, s = .6 + .4 * easeBack(q * 3); glow(g, LW / 2, 540, 340, NAVY, .95); ring(g, LW / 2, 540, 250, 14, n < 3 ? 1 - q : 1, RAINBOW[n]); text(g, n < 3 ? "" + (3 - n) : "GO!", "reward", n < 3 ? 340 : 230, n < 3 ? YELLOW : GREEN, LW / 2, 540, { outline: INK, ow: 12, pop: s }); }
    if (this.paused) { g.fillStyle = "rgba(5,6,30,.77)"; g.fillRect(0, 0, LW, LH); text(g, "PAUSED", "title", 130, WHITE, LW / 2, 300, { outline: INK, ow: 8 }); for (const b of this.pb) b.draw(g); }
  }
}
class ResultScreen extends Screen {
  name = "result";
  constructor(d) {
    super(); this.d = d; this.duo = d.mode === "duo";
    const nextGameTitle = window.FLOOR_GAMES_UI?.getNextGameTitle?.();
    const startNextGame = window.FLOOR_GAMES_UI?.startNextGame;
    const nextGameButton = () => {
      if (typeof startNextGame !== "function") {
        console.error("[Puzzle Muzzle] The launcher cannot start the next game.");
        return;
      }
      startNextGame();
    };
    const it = [
      [`NEXT: ${(nextGameTitle || "GAME").toUpperCase()}`, nextGameButton, ORANGE],
      ["REPLAY", () => G.startRound(d.mode, d.level), CYAN],
      ["MAIN MENU", () => G.toMenu(), ORANGE],
    ];
    if (d.players.some(p => p.done) && d.level < LEVELS[d.mode].length) it.unshift(["NEXT LEVEL", () => G.startRound(d.mode, d.level + 1), GREEN]);
    const gap = 30, buttonWidth = Math.min(400, (LW - gap * (it.length - 1)) / it.length);
    const x0 = (LW - (it.length * buttonWidth + (it.length - 1) * gap)) / 2;
    this.buttons = it.map(([label, callback, color], i) => new Button(R(x0 + i * (buttonWidth + gap), 840, buttonWidth, 110), label, callback, color, { size: 44 }));
    FX.p.length = 0; if (d.outcome !== "timeup") AUDIO.play(d.outcome === "win" ? "victory" : "draw");
  }
  update(dt) { super.update(dt); FX.update(dt); if (this.d.outcome !== "timeup") FX.confetti(dt); else if ((this.t * 4 | 0) !== ((this.t - dt) * 4 | 0)) FX.p.push({ x: rnd(100, LW - 100), y: LH, vx: rnd(-20, 20), vy: -rnd(80, 160), t: 3, L: 3, s: 8, c: YELLOW, g: -10, k: 1, r: 0 }); }
  rays(g, x, y) { const s = sprite("rays", 1100, 1100, c => { const q = c.createRadialGradient(550, 550, 0, 550, 550, 550); q.addColorStop(0, "rgba(255,214,60,.5)"); q.addColorStop(1, "rgba(255,214,60,.04)"); c.fillStyle = q; for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(550, 550); c.arc(550, 550, 550, i * TAU / 16, i * TAU / 16 + .2); c.fill(); } }); g.save(); if (this.duo) { g.beginPath(); g.rect(x < LW / 2 ? 0 : LW / 2, 0, LW / 2, LH); g.clip(); } g.translate(x, y); g.rotate(this.t * .12); putC(g, s, 0, 0, 2.2); g.restore(); glow(g, x, y, 380, YELLOW, .4); }
  snap(g, p, maxw, maxh, x, y, col) { const k = Math.min(maxw / p.snap.lw, maxh / p.snap.lh), w = p.snap.lw * k, h = p.snap.lh * k; glass(g, inflate(R(x - w / 2, y, w, h), 24), col, 18, "rgba(255,255,255,.27)"); g.drawImage(p.snap, x - w / 2, y, w, h); }
  stars(g, x, y, r, gap, n) { for (let i = 0; i < 3; i++) { const on = i < n && this.t > .5 + i * .25; drawStar(g, x + (i - 1) * gap, y - (on ? 6 * Math.abs(sin(this.t * 3 + i)) : 0), r, on ? YELLOW : [70, 74, 120]); } }
  draw(g) {
    const { outcome: o, players: P, winner, limit } = this.d, pop = .5 + .5 * easeBack(this.t * 1.8); put(g, BG.still(), 0, 0);
    if (!this.duo) {
      const p = P[0]; if (o === "win") { const f = 1 - p.time / limit; this.rays(g, LW / 2, 130); FX.draw(g); text(g, "WWCD", "reward", 220, YELLOW, LW / 2, 130, { outline: [150, 60, 10], ow: 8, pop }); text(g, "PUZZLE COMPLETED!", "reward", 62, WHITE, LW / 2, 278, { outline: INK, ow: 4 }); this.snap(g, p, 700, 335, LW / 2, 338, GREEN); text(g, `TIME  ${fmtTime(p.time)}     PIECES  ${p.placed} / ${p.total}`, "timer", 32, WHITE, LW / 2, 718); this.stars(g, LW / 2, 775, 32, 84, f > .5 ? 3 : f > .2 ? 2 : 1); }
      else { FX.draw(g); text(g, "BETTER LUCK NEXT TIME!", "reward", 110, ORANGE, LW / 2, 130, { maxw: 1450, outline: INK, ow: 6, pop: this.t < .6 ? pop : 1 + .02 * sin(this.t * 3) }); text(g, "TIME'S UP  -  KEEP TRYING, YOU CAN DO IT!", "info", 32, WHITE, LW / 2, 230); this.snap(g, p, 700, 350, LW / 2, 290, ORANGE); text(g, `PIECES  ${p.placed} / ${p.total}`, "timer", 36, WHITE, LW / 2, 710); }
    } else {
      if (o === "win") this.rays(g, 400 + 800 * winner, 175); FX.draw(g);
      P.forEach((p, i) => { const x = 400 + 800 * i, won = o === "win" && winner === i, [lab, big, col] = o === "draw" ? ["IT'S A DRAW!", 84, CYAN] : o === "timeup" ? ["TIME'S UP!", 96, ORANGE] : won ? ["WWCD", 160, YELLOW] : ["BETTER LUCK NEXT TIME!", 58, [255, 170, 120]]; text(g, p.name, "name", 44, p.col, x, 60); text(g, lab, "reward", big, col, x, 172, { maxw: 720, outline: INK, ow: 6, pop }); this.snap(g, p, 700, 350, x, 285, p.done ? GREEN : p.col); text(g, `PLACED ${p.placed} / ${p.total}` + (p.done ? `   ${p.time.toFixed(1)} s` : ""), "timer", 28, WHITE, x, 690); if (won) this.stars(g, x, 765, 28, 74, 3); });
      g.fillStyle = "rgb(150,160,230)"; g.fillRect(LW / 2 - 1, 60, 3, 740);
    }
    this.drawButtons(g);
  }
}
class ByeScreen extends Screen { name = "bye"; constructor() { super(); this.buttons = [new Button(R(560, 600, 480, 110), "PLAY AGAIN", () => G.toMenu(), GREEN, { size: 48 })]; } draw(g) { BG.draw(g); text(g, "THANKS FOR PLAYING!", "reward", 110, YELLOW, LW / 2, 360, { outline: INK, ow: 6 }); text(g, "You can close this window now", "info", 32, WHITE, LW / 2, 480); this.drawButtons(g); } }

// ============================================================ GAME
const G = {
  mode: "single", level: 1, limit: 120, screen: null, clicks: [], fps: 0, ms: 0, errors: 0,
  goto(s) { this.screen = s; s.enter(); AUDIO.track(s instanceof PlayScreen ? "play" : "menu"); if (cv) cv.style.cursor = s instanceof PlayScreen && !SET.debug ? "none" : "default"; },
  toMenu() { this.goto(new MenuScreen()); },
  quit() { this.goto(new ByeScreen()); },
  pickMode(m) { this.mode = m; INPUT.setMode(m === "duo"); this.goto(new IntroScreen(m)); },
  startRound(mode = this.mode, level = this.level) { this.mode = mode; this.level = clamp(level, 1, Math.min(PROG[mode], LEVELS[mode].length)); INPUT.setMode(mode === "duo"); const go = () => this.goto(new PlayScreen(this.mode, this.level)); if (INPUT.ready()) go(); else this.goto(new CalibScreen(go)); },
  pointers() { const p = INPUT.raw.map(d => V(d.x * LW, d.y * LH)); if (INPUT.adapter.simulated && MOUSE.in) p.push(MOUSE); return p; },
  fullscreen() { },
  step(dt, hostInputs) { INPUT.update(dt, hostInputs); BG.update(dt); this.screen.update(dt); this.clicks = []; },
  render(g, width, height) { ctx = g; cv = g.canvas; g.save(); g.setTransform(width / LW, 0, 0, height / LH, 0, 0); g.globalAlpha = 1; this.screen.draw(g); if (SET.debug) this.debug(g); g.restore(); },
  debug(g) {
    const L = [`${this.fps.toFixed(0)} FPS   ${cv.width}x${cv.height}   screen: ${this.screen.name}   input: ${INPUT.adapter.name}`, `sens ${SET.sensitivity}%  stab ${SET.stability}%  raw feet: ${INPUT.raw.length}`, ...INPUT.trackers.map(f => `P${f.pid} id=${f.tid} xy=(${f.x.toFixed(2)},${f.y.toFixed(2)}) conf=${f.conf.toFixed(2)} det=${f.detected} cal=${f.calibrated} lost=${f.lost}`)];
    if (this.screen.sessions) for (const s of this.screen.sessions) L.push(`${s.name} ${s.state} hold=${s.hold.toFixed(1)} tgt=${s.tgt.toFixed(1)} still=${s.still.toFixed(1)} placed=${s.placed}/${s.n} img=${s.pic.name}`);
    L.forEach((l, i) => { g.fillStyle = "rgba(0,0,0,.8)"; g.fillRect(6, 70 + i * 24, width(l, "info", 17) + 40, 23); text(g, l, "info", 17, [120, 255, 160], 26, 82 + i * 24, { anchor: "left" }); });
    for (const d of INPUT.raw) disc(g, d.x * LW, d.y * LH, 14, "yellow", 2);
  },
  events(signal) {
    const at = e => {
      const rect = cv.getBoundingClientRect();
      MOUSE.x = (e.clientX - rect.left) / rect.width * LW;
      MOUSE.y = (e.clientY - rect.top) / rect.height * LH;
      MOUSE.in = MOUSE.x >= 0 && MOUSE.x < LW && MOUSE.y >= 0 && MOUSE.y < LH;
      MOUSE.moved = true;
    };
    cv.addEventListener("pointermove", e => { if (e.isPrimary) at(e); }, { signal });
    cv.addEventListener("pointerdown", e => { if (!e.isPrimary) return; at(e); if (e.button === 0) this.clicks.push(V(MOUSE.x, MOUSE.y)); if (e.button === 2) MOUSE.right = true; AUDIO.start(); }, { signal });
    cv.addEventListener("pointerup", e => { if (e.button === 2) MOUSE.right = false; if (e.pointerType === "touch") MOUSE.in = false; }, { signal });
    cv.addEventListener("pointercancel", () => { MOUSE.in = false; }, { signal });
    cv.addEventListener("pointerleave", () => { MOUSE.in = false; }, { signal });
    cv.addEventListener("contextmenu", e => e.preventDefault(), { signal });
    window.addEventListener("blur", () => { for (const k in KEYS) KEYS[k] = false; MOUSE.right = false; }, { signal });
    window.addEventListener("keydown", e => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (/^(Space|Enter|Arrow.*|F[1-36-9])$/.test(e.code)) e.preventDefault();
      KEYS[e.code] = true;
      if (e.repeat) return;
      if (e.code !== "Escape") AUDIO.start();
      if (e.code === "F3") { SET.debug = !SET.debug; saveSettings(); }
      INPUT.adapter.key(e.code);
      this.screen?.key(e.code);
    }, { signal });
    window.addEventListener("keyup", e => { KEYS[e.code] = false; }, { signal });
  },
};
// ============================================================ SELF-TEST  (puzzle_muzzle.html?selftest)
function selftest() {
  const log = [], sim = INPUT.adapter; let fails = 0, frames = 0; const check = (c, m) => { log.push((c ? "  ok   " : "  FAIL ") + m); if (!c) { fails++; console.error("FAIL " + m); } };
  const step = (n = 1) => { while (n--) { G.step(1 / 30); if (frames++ % 15 === 0) G.render(); } }, until = (c, s = 8) => { for (let t = 0; !c() && t < s; t += 1 / 30) step(); return !!c(); }, foot = (i, x, y) => Object.assign(sim.feet[i], { x: x / LW, y: y / LH, on: true }), off = () => sim.feet.forEach(f => f.on = false), is = K => () => G.screen instanceof K, away = () => { foot(0, 800, 112); step(15); };
  const oldS = { ...SET }, old = { ...PROG }; Object.assign(SET, DEFAULT_SETTINGS); PROG.single = PROG.duo = 3;
  try {
    for (const n of new Set([...LEVELS.single, ...LEVELS.duo].map(l => l.pieces))) for (const a of [R(40, 118, 1520, 872), R(24, 118, 764, 872)]) { const L = computeLayout(a, n), z = L.slots.map(s => R(s.x - L.cw / 2 - L.padx, s.y - L.ch / 2 - L.pady, L.cw + 2 * L.padx, L.ch + 2 * L.pady)); check(L.slots.length === n && makePuzzle(LIB.image("Happy Lion"), L).length === n && z.every(r => contains(L.tray, r)) && !z.some((r, i) => z.some((q, j) => j > i && overlap(r, q))) && [L.ref, L.board, L.tray].every(r => contains(a, r)) && !overlap(L.ref, L.board) && !overlap(L.board, L.tray), `layout ${n} pieces ${L.cols}x${L.rows}, area ${a.w}: board ${L.BW}x${L.BH}`); }
    for (const n in ART) check(LIB.image(n).width > 0, "picture " + n);
    for (const s of [new MenuScreen(), new SettingsScreen(), new IntroScreen("single"), new IntroScreen("duo")]) { G.goto(s); step(16); const b = s.buttons.map(b => b.r); check(b.every((r, i) => contains(R(6, 6, LW - 12, LH - 12), r) && !b.some((q, j) => j > i && overlap(r, q))), "buttons valid on " + s.name); }
    for (const lv of [1, 2, 3]) {
      G.pickMode("single"); off(); step(2); G.startRound("single", lv); check(is(CalibScreen)(), `L${lv} calibration shown`); foot(0, 800, 560); check(until(is(PlayScreen), 6), `L${lv} calibration -> play`); const ps = G.screen, S = ps.sessions[0]; check(until(() => ps.phase === "play", 6), `L${lv} countdown finished`);
      if (lv === 1) {
        const [p1, p2] = S.pieces, orig = sim.poll; sim.poll = dt => [...orig.call(sim, dt), { tid: 99, x: p1.pos.x / LW, y: p1.pos.y / LH, conf: .9 }]; foot(0, 800, 112); step(90); delete sim.poll; check(!S.carried, "other (decoy) foot ignored");
        foot(0, p1.pos.x, p1.pos.y); step(30); check(!S.carried && S.hover === p1, "no pick before 1.5 s"); check(until(() => S.carried === p1, 2), "hovering 1.5 s picks the piece up"); step(90); check(S.carried === p1, "staying on the origin keeps it selected"); away(); foot(0, p1.dest.x, p1.dest.y); check(until(() => !S.carried, 3) && !p1.placed, "hovering on the origin deselects"); step(90); check(!S.carried, "not re-picked while the foot stays");
        away(); foot(0, p1.pos.x, p1.pos.y); check(until(() => S.carried === p1, 3), "picked again after moving away"); foot(0, p2.target.x, p2.target.y); step(90); check(!p1.placed && !S.carried && S.placed === 0, "wrong placement -> returned"); away(); sim.feet[0].lost = true; step(30); check(S.status === "TRACKING LOST!", "tracking loss warning"); sim.feet[0].lost = false; step(10); sim.feet[0].tid++; step(30); check(S.status === "TRACKING LOST!", "different foot NOT adopted"); sim.feet[0].tid--; check(until(() => S.active, 2), "original foot reacquired");
      }
      for (const p of S.pieces) { foot(0, p.pos.x, p.pos.y); until(() => S.carried === p, 4); foot(0, p.target.x, p.target.y); until(() => p.placed, 4); until(() => S.state === "IDLE", 3); away(); } check(S.done && S.placed === S.n, `L${lv} all ${S.n} pieces placed`); check(until(is(ResultScreen), 6) && G.screen.d.outcome === "win", `L${lv} victory`); step(30);
    }
    for (const s of [60, 120, 300, 900, 1800]) { G.limit = s; G.pickMode("single"); foot(0, 800, 560); G.startRound("single", 1); until(is(PlayScreen), 6); check(G.screen.limit === s, `${s / 60} min sets the timer`); } G.limit = 120; G.screen.limit = 1; check(until(is(ResultScreen), 12) && G.screen.d.outcome === "timeup", "timeout");
    for (const sc of ["A wins", "draw", "timeup"]) {
      G.pickMode("duo"); off(); step(2); G.startRound("duo", 2); foot(0, 400, 560); foot(1, 1200, 560); check(until(is(PlayScreen), 6), "duo calibration (" + sc + ")"); const ps = G.screen, [A, B] = ps.sessions; until(() => ps.phase === "play", 6); const rest = () => { foot(0, 400, 112); foot(1, 1200, 112); };
      if (sc === "timeup") { ps.limit = 1; check(until(is(ResultScreen), 10) && G.screen.d.outcome === "timeup", "duo time's up"); continue; } check(A.n === B.n && A.pic.name !== B.pic.name, "duo: equal counts, different pictures"); const both = sc === "draw";
      A.pieces.forEach((p, i) => { const q = B.pieces[i]; rest(); step(15); foot(0, p.pos.x, p.pos.y); if (both) foot(1, q.pos.x, q.pos.y); until(() => A.carried === p && (!both || B.carried === q), 4); foot(0, p.target.x, p.target.y); if (both) foot(1, q.target.x, q.target.y); until(() => p.placed && (!both || q.placed), 4); until(() => A.state === "IDLE" && (!both || B.state === "IDLE"), 3); }); check(until(is(ResultScreen), 8) && (both ? G.screen.d.outcome === "draw" : G.screen.d.winner === 0), "duo " + sc);
    }
  } catch (e) { fails++; log.push("  CRASH " + e.stack); }
  Object.assign(SET, oldS); Object.assign(PROG, old); const sum = `SELFTEST ${fails ? "FAILED" : "PASSED"} (${log.length} checks, ${frames} steps, ${fails} failures)`; console.log(log.join("\n") + "\n" + sum); document.body.innerHTML = ""; const pre = document.createElement("pre"); pre.style.cssText = "color:#9fa;height:100vh;overflow:auto;margin:0;padding:16px"; pre.textContent = sum + "\n\n" + log.join("\n"); document.body.append(pre); document.body.dataset.result = sum;
}

// ============================================================ EMBEDDED FONTS
// Lilita One, Nunito, Bungee, Poppins and Fredoka (SIL Open Font License 1.1), reduced to the characters the game uses.
const FONT_DATA = {
  "title": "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",
  "btn": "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",
  "timer": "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",
  "info": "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",
  "reward": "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"
};

window.PuzzleMuzzle = { G, INPUT, SET, CFG, AUDIO, PROG };       // for the browser console
return {
  id: "puzzle_muzzle",
  title: "Puzzle Muzzle",
  icon: "🧩",
  desc: "Study the picture, pick matching pieces, and complete the puzzle",
  duration: 120,
  selfManaged: true,
  requiresPlayerSetup: true,
  usesCustomTimer: true,
  usesSharedDuration: true,
  usesCustomLevel: true,
  setDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) {
      throw new RangeError("Puzzle Muzzle duration must be a positive number of seconds.");
    }
    G.limit = seconds;
  },
  init() {
    cv = document.getElementById("gameCanvas");
    if (!cv) throw new Error("Puzzle Muzzle requires the game-library canvas.");
    ctx = cv.getContext("2d");
    if (!ctx) throw new Error("Puzzle Muzzle could not get the game canvas context.");
    const scale = Math.max(1, Math.min(1.6, Math.min(cv.width / LW, cv.height / LH)));
    if (scale !== RS) { RS = scale; CACHE.clear(); EPOCH++; }
    BG.deco.length = 0;
    BG.stars.length = 0;
    BG.base = null;
    BG.ep = -1;
    BG.init();
    LIB.init();
    INPUT.setMode(false);
    MOUSE.in = false;
    MOUSE.moved = false;
    MOUSE.right = false;
    for (const key in KEYS) delete KEYS[key];
    this.lastFrame = performance.now();
    this.initialized = true;
    this.stopped = false;
    this.resultSubmitted = false;
    this.eventController = new AbortController();
    G.events(this.eventController.signal);
    if (window.FontFace && document.fonts) {
      for (const [name, data] of Object.entries(FONT_DATA)) {
        const face = new FontFace("PM " + name, `url(data:font/woff2;base64,${data})`);
        face.load().then(loaded => document.fonts.add(loaded)).catch(error => console.warn("[Puzzle Muzzle font]", name, error));
      }
    }
    AUDIO.start();
    G.toMenu();
  },
  update(gameContext, width, height, inputs, addScore, hostLevel, endGame) {
    if (!this.initialized || this.stopped) return;
    cv = gameContext.canvas;
    ctx = gameContext;
    const now = performance.now();
    const dt = clamp((now - this.lastFrame) / 1000, 0, .05);
    this.lastFrame = now;
    const scale = Math.max(1, Math.min(1.6, Math.min(width / LW, height / LH)));
    if (scale !== RS) { RS = scale; CACHE.clear(); EPOCH++; }
    G.step(dt, inputs);
    if (G.screen instanceof ResultScreen && typeof endGame === "function" && !this.resultSubmitted) {
      this.resultSubmitted = true;
      const { mode, level, players } = G.screen.d;
      this.level = level;
      endGame({
        puzzleMuzzle: {
          mode,
          level,
          players: players.map(({ placed }) => ({ placed })),
        },
      });
      return;
    }
    this.level = G.screen instanceof PlayScreen ? G.screen.level : hostLevel;
    G.render(gameContext, width, height);
  },
  stop() {
    this.stopped = true;
    this.initialized = false;
    this.eventController?.abort();
    this.eventController = null;
    INPUT.reset();
    if (cv) cv.style.cursor = "default";
    if (AUDIO.ac && AUDIO.node) {
      const node = AUDIO.node;
      AUDIO.node = null;
      AUDIO.cur = null;
      AUDIO.want = "";
      const now = AUDIO.ac.currentTime;
      node.g.gain.cancelScheduledValues(now);
      node.g.gain.setTargetAtTime(0, now, .05);
      try { node.s.stop(now + .25); } catch { }
    }
    CACHE.clear();
    EPOCH++;
    BG.deco.length = 0;
    BG.stars.length = 0;
    BG.base = null;
    BG.ep = -1;
    LIB.entries.length = 0;
    LIB.img = {};
    LIB.last = null;
    cv = null;
    ctx = null;
  },
};

})();
