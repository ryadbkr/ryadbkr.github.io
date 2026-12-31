/* The board, drawn as the app draws it (ui/game/Board.kt, Yarn.kt): same tiles, bowls, wool and marks, same proportions.
   It knows nothing of the rules: it shows a walk and says which tile the finger is on. */

const C = {
  ink: '#5A3A28', tile: '#F0E7D6', wall: '#5A4636', path: '#F2A65A', broken: '#E0574F', gold: '#F5A623', goal: '#FDBE3E',
  yarn: '#CC3C5E', yarnDark: '#A32241', yarnLight: '#F2A0B4', card: '#C89C6D', cardDark: '#8A6238', hole: '#4A3222',
};
const OMBRE = ['#8CC26A', '#8EC7E8', '#B9A6E8', '#F2A0B8', '#F2A65A', '#F5C451'];
const BOWLS = ['#3FC25E', '#3FA0F0', '#F56BA6', '#9B6BF5', '#2FC0B4', '#F2994A'];
const ROOMS = ['#FF8A6B', '#5FB8F5', '#9FD94E', '#FFC73E', '#B07BF0', '#FF8FB3', '#53D1B6'];
const TUBES = ['#2FC0B4', '#9B6BF5', '#F2994A'];
const PAD = 0.22, INSET = 0.04, MAGNET = 0.42, TAU = Math.PI * 2;

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const fade = (h, a) => `rgba(${rgb(h).join(',')},${a})`;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const pop = (t) => { if (t >= 1) return 1; const s = 1.7, x = t - 1; return 1 + (s + 1) * x * x * x + s * x * x; };
const ombre = (t) => { const x = clamp(t) * (OMBRE.length - 1), i = Math.min(Math.floor(x), OMBRE.length - 2); return mix(mix(OMBRE[i], OMBRE[i + 1], x - i), '#ffffff', 0.12); };

// Older browsers (Safari before 16, Chrome before 99) know no rounded rectangle.
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
  this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
};

function image(src) { const i = new Image(); i.decoding = 'async'; i.src = src; return i; }
const ready = (i) => i.complete && i.naturalWidth > 0;

export class Board {
  constructor(canvas, art, { press, drag, release }) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.faces = image(art + 'faces.webp');
    this.tidy = image(art + 'yarn_tidy.webp');
    this.messy = image(art + 'yarn_messy.webp');
    for (const i of [this.faces, this.tidy, this.messy]) i.addEventListener('load', () => this.wake());
    this.walk = null; this.cue = null; this.paw = null; this.locked = false;
    this.grown = 0; this.alert = null; this.winAt = 0; this.moodUntil = 0; this.visible = true; this.last = 0;
    new ResizeObserver(() => this.fit()).observe(canvas);
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.wake(); }).observe(canvas);
    document.addEventListener('visibilitychange', () => this.wake());

    let last = null;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.walk || this.locked || e.button > 0 || !e.isPrimary) return;
      const c = this.at(e, false);
      if (c === null) return;
      e.preventDefault(); canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId);
      last = c; press(c);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (last === null || this.locked || !e.isPrimary) return;
      // Every point the finger went through, not only the last one: a fast swipe skips no tile.
      for (const p of (e.getCoalescedEvents?.() || []).concat(e)) {
        const c = this.at(p, true);
        if (c !== null && c !== last) { last = c; drag(c); if (this.locked) break; }
      }
    });
    const up = () => { if (last !== null) { last = null; release(); } };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, up);
  }

  /** A new board: the tiles come one after the other from Pistache's, then he does. */
  open(walk) {
    this.walk = walk; this.grown = walk.path.length - 1; this.cue = null; this.paw = null; this.alert = null; this.winAt = 0; this.locked = false;
    this.openedAt = performance.now();
    this.canvas.parentElement.style.setProperty('--round', `min(34px, ${((0.2 + PAD) / (walk.level.n + 2 * PAD)) * 100}%)`);
    this.fit();
  }
  /** No grid came: the card stays, empty. */
  clear() { this.walk = null; this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.canvas.width, this.canvas.height); }
  show(walk) { if (this.alert?.lost.length) this.alert = null; this.walk = walk; this.wake(); }
  /** The finished board, small, for the win. */
  photo(to) { const s = to.width = to.height = 300; const g = to.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(this.canvas, 0, 0, s, s); }
  mark(cue, paw) { const same = JSON.stringify(paw) === JSON.stringify(this.paw); this.cue = cue; this.paw = paw; if (!paw) this.pawLine = null; if (!same) this.pawAt = performance.now(); this.wake(); }
  refuse(cell, lost = []) { this.alert = { cell, lost, at: performance.now(), ms: 620 }; this.mood(4, 900); this.wake(); }
  mood(face, ms) { this.face = face; this.moodUntil = performance.now() + ms; this.wake(); }
  /** A light runs along the wool to the last bowl. */
  win() { this.locked = true; this.winAt = performance.now(); this.mood(5, 1e9); return this.still.matches ? 300 : 1150; }

  fit() {
    const w = this.canvas.clientWidth;
    if (!w || !this.walk) return;
    const k = Math.min(devicePixelRatio || 1, 3);
    if (this.canvas.width !== Math.round(w * k)) this.canvas.width = this.canvas.height = Math.round(w * k);
    this.k = k; this.w = w;
    this.cs = w / (this.walk.level.n + 2 * PAD);
    this.o = this.cs * PAD;
    this.wake();
  }
  at(e, magnet) {
    if (!this.walk) return null;
    const b = this.canvas.getBoundingClientRect(), n = this.walk.level.n;
    const x = e.clientX - b.left - this.o, y = e.clientY - b.top - this.o;
    const c = Math.floor(x / this.cs), r = Math.floor(y / this.cs);
    if (c < 0 || r < 0 || c >= n || r >= n) return null;
    if (magnet && Math.hypot(x - (c + 0.5) * this.cs, y - (r + 0.5) * this.cs) > MAGNET * this.cs) return null;
    return r * n + c;
  }
  mid(c) { const l = this.walk.level; return [this.o + (l.col(c) + 0.5) * this.cs, this.o + (l.row(c) + 0.5) * this.cs]; }

  wake() { if (!this.raf && this.walk) this.raf = requestAnimationFrame((t) => this.tick(t)); }
  tick(t) {
    this.raf = 0;
    if (!this.visible || document.hidden) return;
    if (!this.walk) return;
    const dt = Math.min(50, t - (this.last || t)); this.last = t;
    const goal = this.walk.path.length - 1, still = this.still.matches;
    // The head's glide: quick, and quicker when the finger is ahead.
    this.grown = still || Math.abs(goal - this.grown) < 0.01 ? goal : this.grown + (goal - this.grown) * (1 - Math.exp(-dt / 55));
    this.draw(t, still);
    // Something always breathes while a walk is on (the next bowl, his eyes); asked not to, the board is a picture.
    if (this.winAt && t - this.winAt > 1300 && this.grown === goal) return;
    const calmed = !this.alert || this.alert.lost.length && t - this.alert.at > this.alert.ms;
    if (!still || !calmed) { if (this.grown === goal && calmed && !this.winAt && !this.paw && t - this.openedAt > 900) setTimeout(() => this.wake(), 33); else this.wake(); }
  }

  draw(t, still) {
    const { g, k, cs, walk } = this, l = walk.level, n = l.n;
    const ent = still ? 1 : clamp((t - this.openedAt) / 760);
    const s0 = l.bowls[0], far = 2 * (n - 1);
    const arrive = (c) => ent >= 1 ? 1 : clamp((ent - 0.12 - 0.5 * (Math.abs(l.row(c) - l.row(s0)) + Math.abs(l.col(c) - l.col(s0))) / far) / 0.2);
    const pulse = still ? 0.4 : (1 - Math.cos((t % 1400) / 1400 * TAU)) / 2;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, this.w, this.w);
    g.lineCap = g.lineJoin = 'round';

    const order = new Map(walk.path.map((c, i) => [c, i]));
    const side = cs * (1 - 2 * INSET);
    for (let c = 0; c < l.cells; c++) {
      const a = arrive(c); if (a <= 0) continue;
      let fill = order.has(c) ? ombre(order.get(c) / (l.cells - 1)) : C.tile;
      if (l.rooms && !order.has(c)) { fill = mix(C.tile, ROOMS[l.rooms[c] % ROOMS.length], 0.82); if (walk.closed.has(l.rooms[c])) fill = mix(fill, C.ink, 0.22); }
      const [x, y] = this.mid(c), z = side * pop(a);
      this.tile(x, y, z, fill);
    }
    // The tube's dotted ribbon, on the floor.
    l.tubes.forEach(([a, b], i) => {
      const [ax, ay] = this.mid(a), [bx, by] = this.mid(b), d = Math.hypot(bx - ax, by - ay);
      g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo((ax + bx) / 2 - (by - ay) / d * cs * 0.45, (ay + by) / 2 + (bx - ax) / d * cs * 0.45, bx, by);
      g.setLineDash([cs * 0.08, cs * 0.14]); this.stroke(fade(TUBES[i % 3], 0.45 * ent), cs * 0.05); g.setLineDash([]);
    });

    const runs = this.wool(0, this.grown);
    this.drawWool(runs, cs * 0.09);
    if (this.winAt && !still) {
      const at = (t - this.winAt) / 1050 * (walk.path.length - 1), out = clamp((walk.path.length - 1 - at) / 0.8);
      if (out > 0) for (const r of this.wool(Math.max(0, at - 1.7), at)) { this.line(r); this.stroke(fade('#FFD98A', 0.45 * out), cs * 0.28); this.line(r); this.stroke(`rgba(255,255,255,${0.8 * out})`, cs * 0.08); }
      this.wave = at;
    } else this.wave = null;

    l.tubes.forEach(([a, b], i) => { for (const c of [a, b]) this.tube(c, TUBES[i % 3], arrive(c), walk.on.has(c)); });
    this.ball(ent);

    for (const [a, b] of l.walls) {
      const v = Math.min(arrive(a), arrive(b)); if (v <= 0) continue;
      const r = l.row(a), c = l.col(a), o = this.o, up = b === a + 1;
      const p = up ? [o + (c + 1) * cs, o + r * cs + cs * 0.08, o + (c + 1) * cs, o + (r + 1) * cs - cs * 0.08] : [o + c * cs + cs * 0.08, o + (r + 1) * cs, o + (c + 1) * cs - cs * 0.08, o + (r + 1) * cs];
      const seg = (dx, dy, col, w) => { g.beginPath(); g.moveTo(p[0] + dx, p[1] + dy); g.lineTo(p[2] + dx, p[3] + dy); this.stroke(col, w); };
      seg(0, cs * 0.05, fade(C.ink, 0.14 * v), cs * 0.15); seg(0, 0, fade(C.wall, v), cs * 0.15);
      seg(up ? -cs * 0.022 : 0, up ? 0 : -cs * 0.022, fade(mix(C.wall, '#ffffff', 0.32), v), cs * 0.05);
    }

    let shake = 0, at = 1;
    if (this.alert) { at = (t - this.alert.at) / this.alert.ms; if (at >= 1) { at = 1; if (!this.alert.lost.length) this.alert = null; } else if (!still) shake = Math.sin(at * Math.PI * 8) * (1 - at) * cs * 0.09; }
    if (this.alert) {
      const a = still ? 1 : Math.min(1, at * 4);   // the lost tiles stay marked until he moves
      for (const c of this.alert.lost) { const [x, y] = this.mid(c); g.globalAlpha = 0.5 * a; this.tile(x, y, side, C.broken); g.globalAlpha = 1; this.cross(x, y, cs * 0.14, fade(C.broken, 0.9 * a)); }
    }

    this.trail();
    l.bowls.forEach((c, i) => {
      const a = arrive(c); if (!i || a <= 0) return;
      const [x0, y] = this.mid(c), x = x0 + (this.alert?.cell === c ? shake : 0);
      const next = i === walk.nextBowl && !this.winAt, last = i === l.bowls.length - 1, got = walk.on.has(c);
      let z = pop(a) * (next ? 1 + 0.08 * pulse : 1);
      if (this.wave !== null) { const d = this.wave - order.get(c); if (d >= 0 && d < 0.9) z *= 1 + 0.28 * (1 - d / 0.9); }
      const col = last ? C.goal : BOWLS[(i - 1) % 6], r = cs * 0.34 * z;
      g.globalAlpha = got ? 0.55 : 1;
      this.disc(x, y + r * 0.14, r, mix(col, '#000000', 0.28)); this.disc(x, y, r, col);
      g.beginPath(); g.arc(x, y, r * 0.82, 0, TAU); this.stroke('rgba(255,255,255,.55)', r * 0.09);
      g.globalAlpha = 1;
      if (next) { g.beginPath(); g.arc(x, y, cs * 0.44 * z, 0, TAU); this.stroke(mix(col, '#ffffff', 0.15), cs * 0.055); }
      this.text(i + 1, x, y, cs * 0.36 * Math.min(1, z), last ? '#6E4A2E' : '#ffffff', last ? null : mix(col, '#000000', 0.42));
    });
    if (this.alert && this.alert.cell !== null) { const [x, y] = this.mid(this.alert.cell); g.beginPath(); g.arc(x + shake, y, cs * 0.44, 0, TAU); this.stroke(fade(C.broken, 0.9 * (1 - at)), cs * 0.07); }

    this.marks(pulse);
    this.kitten(t, still, ent);
    // The wrong step's cross, a badge on the tile's corner: never under his face.
    if (this.cue && this.cue.wrong !== null && this.cue.wrong !== undefined && !this.winAt) { const [x0, y0] = this.mid(this.cue.wrong), x = x0 + cs * 0.3, y = y0 - cs * 0.3; this.disc(x, y, cs * 0.21, '#fff'); this.disc(x, y, cs * 0.17, C.broken); this.cross(x, y, cs * 0.065, '#fff'); }
    if (this.paw && !this.winAt) this.ghost(t, still);
  }

  tile(x, y, s, fill) { const { g } = this; g.fillStyle = fill; g.beginPath(); g.roundRect(x - s / 2, y - s / 2, s, s, this.cs * 0.2 * s / (this.cs * 0.92)); g.fill(); }
  disc(x, y, r, c) { const { g } = this; g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); }
  stroke(c, w) { const { g } = this; g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  line(p) { const { g } = this; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); }
  cross(x, y, d, c) { const { g } = this; g.beginPath(); g.moveTo(x - d, y - d); g.lineTo(x + d, y + d); g.moveTo(x + d, y - d); g.lineTo(x - d, y + d); this.stroke(c, this.cs * 0.07); }
  text(s, x, y, px, c, edge) { const { g } = this; g.font = `600 ${px}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = c; const m = g.measureText(s); y += (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; if (edge) { g.strokeStyle = edge; g.lineWidth = px * 0.17; g.strokeText(s, x, y + px * 0.03); } g.fillText(s, x, y); }

  /** The slack thread through the tiles from link [from] to [to]: a run per stretch, a tube cuts it. */
  wool(from, to) {
    const { walk, cs } = this, l = walk.level, p = walk.path;
    if (p.length < 2 || to <= from) return [];
    const h = (a, b, s) => { let x = (a * 73856093) ^ (b * 19349663) ^ (s * 83492791); x ^= x >>> 13; x = Math.imul(x, 0x5bd1e995); x ^= x >>> 15; return ((x >>> 8) & 0xffff) / 65535; };
    const knot = (i) => { const [x, y] = this.mid(p[i]); return i ? [x + (h(p[i], 0, 1) * 2 - 1) * cs * 0.07, y + (h(p[i], 0, 2) * 2 - 1) * cs * 0.07] : [x, y]; };
    const sag = (i) => {
      const a = knot(i), b = knot(i + 1), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
      const amp = cs * (0.05 + 0.08 * h(p[i], p[i + 1], 3)) * (h(p[i], p[i + 1], 4) < 0.5 ? -1 : 1), along = (h(p[i], p[i + 1], 5) - 0.5) * cs * 0.12;
      return [(a[0] + b[0]) / 2 - dy / d * amp + dx / d * along, (a[1] + b[1]) / 2 + dx / d * amp + dy / d * along];
    };
    const out = [];
    for (let i = 0, start = 0; i < p.length; i++) {
      if (i < p.length - 1 && l.adjacent(p[i], p[i + 1])) continue;
      const ctrl = [];
      for (let j = start; j <= i; j++) { ctrl.push(knot(j)); if (j < i) ctrl.push(sag(j)); }
      const run = [];
      const A = (from - start) * 12, B = (to - start) * 12;
      for (let q = Math.max(0, Math.ceil(A)); q <= Math.min((i - start) * 12, Math.floor(B)); q++) {
        const j = Math.min(Math.floor(q / 6), ctrl.length - 2), u = q / 6 - j;
        const p0 = ctrl[Math.max(0, j - 1)], p1 = ctrl[j], p2 = ctrl[j + 1], p3 = ctrl[Math.min(ctrl.length - 1, j + 2)];
        if (!p1 || !p2) break;
        run.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * u + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u * u + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * u * u * u)));
      }
      if (run.length > 1) out.push(run);
      start = i + 1;
    }
    return out;
  }
  drawWool(runs, w) {
    const { g } = this;
    const all = (dx, dy, c, wide) => { g.beginPath(); for (const r of runs) r.forEach(([x, y], i) => i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy)); this.stroke(c, wide); };
    if (!runs.length) return;
    all(w * 0.18, w * 0.38, fade(C.ink, 0.18), w * 1.25); all(0, 0, C.yarnDark, w * 1.3); all(0, 0, C.yarn, w);
    const dark = new Path2D(), light = new Path2D(), step = w * 0.62;
    for (const r of runs) {
      let acc = 0;
      for (let q = 1; q < r.length; q++) {
        const [ax, ay] = r[q - 1], [bx, by] = r[q], d = Math.hypot(bx - ax, by - ay); if (!d) continue;
        const ux = (bx - ax) / d, uy = (by - ay) / d, hh = w * 0.42, sk = w * 0.3;
        for (acc += d; acc >= step;) {
          acc -= step; const f = 1 - acc / d, x = ax + (bx - ax) * f, y = ay + (by - ay) * f;
          dark.moveTo(x - ux * sk - uy * hh, y - uy * sk + ux * hh); dark.lineTo(x + ux * sk + uy * hh, y + uy * sk - ux * hh);
          light.moveTo(x - ux * w * 0.3 - uy * hh * 0.5, y - uy * w * 0.3 + ux * hh * 0.5); light.lineTo(x - ux * w * 0.12, y - uy * w * 0.12);
        }
      }
    }
    g.strokeStyle = fade(C.yarnDark, 0.85); g.lineWidth = w * 0.2; g.stroke(dark);
    g.strokeStyle = fade(C.yarnLight, 0.8); g.lineWidth = w * 0.16; g.stroke(light);
  }
  ball(ent) {
    const { g, cs, walk } = this, l = walk.level, p = (walk.path.length - 1) / (l.cells - 1);
    const im = p < 0.15 ? this.tidy : this.messy, [x, y] = this.mid(l.bowls[0]), r = cs * (0.34 - 0.12 * p) * pop(clamp((ent - 0.72) / 0.28));
    if (r <= 0 || !this.grown) return;   // under Pistache until he goes
    g.fillStyle = fade(C.ink, 0.12); g.beginPath(); g.ellipse(x, y + r * 0.85, r * 0.95, r * 0.35, 0, 0, TAU); g.fill();
    if (!ready(im)) { this.disc(x, y, r, C.yarn); return; }
    g.save(); g.translate(x, y); g.rotate(-this.grown * 14 * Math.PI / 180); g.drawImage(im, -r * 1.2, -r * 1.2, r * 2.4, r * 2.4); g.restore();
  }
  tube(c, col, a, used) {
    if (a <= 0) return;
    const { g, cs } = this, [x, y] = this.mid(c), r = cs * 0.36 * pop(a);
    g.fillStyle = fade(C.ink, 0.14); g.beginPath(); g.ellipse(x, y + r * 0.72, r * 0.95, r * 0.3, 0, 0, TAU); g.fill();
    this.disc(x, y + cs * 0.03, r, C.cardDark); this.disc(x, y, r, C.card);
    this.disc(x, y, r * 0.62, used ? mix(C.hole, C.card, 0.45) : C.hole);
    g.beginPath(); g.arc(x, y, r * 0.68, 0, TAU); this.stroke(C.cardDark, cs * 0.05);
    g.beginPath(); g.arc(x, y, r * 0.86, 0, TAU); this.stroke(col, cs * 0.07);
  }
  /** The way being shown, on the floor and under the bowls. Through a tube it stops at one end and goes on at the other. */
  trail() {
    const { g, cs, cue, walk } = this, tr = cue?.trail; if (!tr || !tr.length || this.winAt) return;
    const l = walk.level, way = cue.count ? tr : [walk.head, ...tr], ghost = this.paw;
    if (this.pawLine) { this.line(this.pawLine.pts); this.stroke(fade(C.path, 0.6 * this.pawLine.a), cs * 0.16); }
    g.setLineDash([cs * 0.02, cs * 0.14]); g.beginPath();
    way.forEach((c, i) => { const [x, y] = this.mid(c); if (i && l.adjacent(way[i - 1], c)) g.lineTo(x, y); else g.moveTo(x, y); });
    if (!ghost) this.stroke('#D98A12', cs * 0.075);
    g.setLineDash([]);
  }
  marks(pulse) {
    const { g, cs, cue } = this; if (!cue || this.winAt) return;
    if (cue.wrong !== null && cue.wrong !== undefined) {
      const [x, y] = this.mid(cue.wrong); this.disc(x, y, cs * 0.46, fade(C.broken, 0.18));
      g.beginPath(); g.arc(x, y, cs * 0.42, 0, TAU); this.stroke(C.broken, cs * 0.07);
    }
    const tr = cue.trail || [], bowls = this.walk.level.bowls;
    if (cue.count) tr.forEach((c, i) => { if (bowls.includes(c)) return; const [x, y] = this.mid(c); if (!i) return; this.disc(x, y, cs * 0.24, '#fff'); this.disc(x, y, cs * 0.2, C.gold); this.text(i + 1, x, y, cs * 0.24, '#5A3A28'); });
    if (cue.next === null || cue.next === undefined) return;
    const [x, y] = this.mid(cue.next), on = bowls.includes(cue.next), r = cs * ((on ? 0.44 : 0.4) + 0.05 * pulse);
    if (!on) { this.disc(x, y, cs * 0.52, fade(C.gold, 0.2)); this.disc(x, y, cs * 0.3, 'rgba(255,255,255,.9)'); if (cue.count) { this.disc(x, y, cs * 0.2, C.gold); this.text(1, x, y, cs * 0.24, '#5A3A28'); } }
    g.beginPath(); g.arc(x, y, r, 0, TAU); this.stroke('#C27A0E', cs * 0.12); this.stroke(C.gold, cs * 0.075);
    if (this.paw) return;   // the paw points at it already
    const ty = y - cs * 0.46 + pulse * cs * 0.06, w = cs * 0.17, hh = cs * 0.2;
    g.beginPath(); [[0, hh], [-w, 0], [-w * 0.45, 0], [-w * 0.45, -hh * 0.7], [w * 0.45, -hh * 0.7], [w * 0.45, 0], [w, 0]].forEach(([dx, dy], i) => i ? g.lineTo(x + dx, ty + dy) : g.moveTo(x + dx, ty + dy)); g.closePath();
    this.stroke('#C27A0E', cs * 0.06); g.fillStyle = C.gold; g.fill();
  }
  kitten(t, still, ent) {
    const { g, cs, walk } = this, a = pop(clamp((ent - 0.72) / 0.28)); if (a <= 0 || !ready(this.faces)) return;
    const v = clamp(this.grown, 0, walk.path.length - 1), i = Math.min(Math.floor(v), Math.max(0, walk.path.length - 2)), f = v - i;
    const A = this.mid(walk.path[i]), B = this.mid(walk.path[Math.min(i + 1, walk.path.length - 1)]);
    const x = A[0] + (B[0] - A[0]) * f, y = A[1] + (B[1] - A[1]) * f;
    const q = still ? 0 : t % 5200;
    const face = t < this.moodUntil ? this.face : q > 4300 && q < 4370 || q > 4470 && q < 4540 ? 1 : q >= 4370 && q <= 4470 ? 2 : q > 2100 && q < 3000 ? 3 : 0;
    const s = cs * 0.94 * a, box = cs * 0.92 * 0.94 * a, S = this.faces.naturalHeight;
    g.save(); g.beginPath(); g.roundRect(x - box / 2, y - box / 2, box, box, cs * 0.19); g.clip();
    g.drawImage(this.faces, face * S, 0, S, S, x - s / 2, y - s / 2, s, s); g.restore();
  }
  /** The paw shows the gesture: it comes down, slides along the way, lifts. */
  ghost(t, still) {
    const { g, cs } = this, pts = this.paw.map((c) => this.mid(c)), len = pts.length - 1, ms = 1500 + 330 * len;
    const u = still ? 0.72 : ((t - this.pawAt) % ms) / ms;
    const down = clamp(u / 0.14), e = clamp((u - 0.2) / 0.58), sl = e * e * (3 - 2 * e), up = clamp((u - 0.88) / 0.12), at = sl * len, i = Math.min(Math.floor(at), len - 1), f = at - i;
    const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
    this.pawLine = sl > 0 ? { pts: [...pts.slice(0, i + 1), [x, y]], a: 1 - up } : null;   // drawn under the bowls at the next frame
    const ring = clamp((u - 0.1) / 0.18);
    if (ring > 0 && ring < 1) { g.beginPath(); g.arc(pts[0][0], pts[0][1], cs * (0.2 + 0.34 * ring), 0, TAU); this.stroke(`rgba(255,255,255,${0.9 * (1 - ring)})`, cs * 0.07); }
    const air = Math.max(1 - down, up), s = cs * (0.7 + 0.24 * air) / 100;
    g.save(); g.globalAlpha = Math.min(1, down * 3) * (1 - up); g.translate(x + cs * (0.2 + 0.1 * air), y + cs * (0.26 + 0.2 * air)); g.scale(s, s);
    const toes = [[-24, -26], [-8, -38], [10, -38], [26, -26]], el = (cx, cy, rx, ry) => { g.moveTo(cx + rx, cy); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); };
    const sil = () => { g.beginPath(); el(0, 14, 30, 34); toes.forEach(([a, b]) => el(a, b, 11, 13)); };
    g.translate(3, 5); sil(); g.fillStyle = g.strokeStyle = 'rgba(90,58,40,.3)'; g.lineWidth = 12; g.stroke(); g.fill(); g.translate(-3, -5);
    sil(); g.fillStyle = g.strokeStyle = '#fff'; g.stroke(); g.fill();
    sil(); g.fillStyle = '#FBE6CD'; g.fill();
    g.fillStyle = '#FF9FB0'; g.beginPath(); el(0, 10, 15, 13); toes.forEach(([a, b]) => el(a, b + 2, 6, 7)); g.fill();
    g.restore();
  }
}
