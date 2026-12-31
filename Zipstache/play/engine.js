/* The game's rules, as the app plays them (engine/PathState.kt in the app's repo): no drawing, no page.
   _tools/play_test.mjs replays the app's own answers on this file, tile by tile. */

export class Level {
  constructor(id, d) {
    this.id = id;
    this.n = d.n;
    this.cells = d.n * d.n;
    this.bowls = d.cp;
    this.end = d.cp[d.cp.length - 1];
    this.walls = d.w || [];
    this.wallSet = new Set(this.walls.map(([a, b]) => Math.min(a, b) * 100 + Math.max(a, b)));
    this.rooms = d.r ? [...d.r].map(Number) : null;
    this.tubes = d.t || [];
    this.solution = d.s;
  }
  row(c) { return Math.floor(c / this.n); }
  col(c) { return c % this.n; }
  adjacent(a, b) { return Math.abs(this.row(a) - this.row(b)) + Math.abs(this.col(a) - this.col(b)) === 1; }
  walled(a, b) { return this.wallSet.has(Math.min(a, b) * 100 + Math.max(a, b)); }
  canStep(a, b) { return this.adjacent(a, b) && !this.walled(a, b); }
  mate(c) {
    for (const [a, b] of this.tubes) { if (c === a) return b; if (c === b) return a; }
    return -1;
  }
  neighbours(c) {
    const r = this.row(c), k = this.col(c), out = [];
    if (r > 0) out.push(c - this.n);
    if (r < this.n - 1) out.push(c + this.n);
    if (k > 0) out.push(c - 1);
    if (k < this.n - 1) out.push(c + 1);
    return out;
  }
}

/** A walk so far. Never changed in place: every move gives a new one. */
export class Walk {
  constructor(level, path) {
    this.level = level;
    this.path = path;
    this.on = new Set(path);
    this.head = path[path.length - 1];
    let next = 0;
    while (next < level.bowls.length && this.on.has(level.bowls[next])) next++;
    this.nextBowl = next;
    this.closed = new Set();
    if (level.rooms) {
      for (let i = 1; i < path.length; i++) {
        const from = level.rooms[path[i - 1]];
        if (from !== level.rooms[path[i]]) this.closed.add(from);
      }
    }
  }
  static start(level) { return new Walk(level, [level.bowls[0]]); }

  get solved() { return this.path.length === this.level.cells && this.head === this.level.end; }
  get inTube() {
    const m = this.level.mate(this.head);
    return m >= 0 && (this.path.length < 2 || this.path[this.path.length - 2] !== m);
  }

  /** [walk, what happened]: Extended, Solved, Truncated, or the rule that says no. */
  move(cell) {
    const l = this.level;
    if (cell === this.head) return [this, 'NoChange'];
    if (this.on.has(cell)) return [this.backTo(cell), 'Truncated'];
    if (this.inTube) { if (cell !== l.mate(this.head)) return [this, 'TunnelExit']; }
    else if (!l.canStep(this.head, cell)) return [this, 'Blocked'];
    const bowl = l.bowls.indexOf(cell);
    if (bowl >= 0 && bowl !== this.nextBowl) return [this, 'WrongCheckpoint'];
    if (cell === l.end && this.path.length !== l.cells - 1) return [this, 'EndTooEarly'];
    if (l.rooms && l.rooms[cell] !== l.rooms[this.head] && this.closed.has(l.rooms[cell])) return [this, 'RoomClosed'];
    const next = new Walk(l, [...this.path, cell]);
    return [next, next.solved ? 'Solved' : 'Extended'];
  }
  /** Stepping into a tube comes out of the other end in the same move. */
  step(cell) {
    const [w, r] = this.move(cell);
    if (r !== 'Extended' || !w.inTube) return [w, r];
    const [out, r2] = w.move(this.level.mate(cell));
    return r2 === 'Extended' || r2 === 'Solved' ? [out, r2] : [this, r2];
  }
  backTo(cell) {
    const i = this.path.lastIndexOf(cell);
    return i < 0 || i === this.path.length - 1 ? this : new Walk(this.level, this.path.slice(0, i + 1));
  }
  undo() {
    if (this.path.length <= 1) return this;
    let p = this.path.slice(0, -1);
    let w = new Walk(this.level, p);
    if (w.inTube && p.length > 1) w = new Walk(this.level, p.slice(0, -1));   // never left standing in a tube
    return w;
  }

  /** How many tiles, from the start, are the solution's. */
  get right() {
    const s = this.level.solution;
    let k = 0;
    while (k < this.path.length && k < s.length && this.path[k] === s[k]) k++;
    return Math.max(k, 1);
  }
  /** { wrong: the first tile off the way or null, next: the tile to take from the last right one }. */
  mark() {
    const s = this.level.solution, k = this.right;
    return { wrong: k < this.path.length ? this.path[k] : null, next: k < s.length ? s[k] : null };
  }

  /** The tiles this walk can no longer reach. */
  lost() {
    if (this.solved) return [];
    const l = this.level;
    const open = (c) => !this.on.has(c) && (!l.rooms || l.rooms[c] === l.rooms[this.head] || !this.closed.has(l.rooms[c]));
    const reached = new Set(), left = new Set(), queue = [];
    const emerge = (c) => { reached.add(c); if (!left.has(c)) { left.add(c); queue.push(c); } };
    const enter = (c) => { const m = l.mate(c); if (m < 0) emerge(c); else if (open(m)) { reached.add(c); emerge(m); } };
    if (this.inTube) { const m = l.mate(this.head); if (open(m)) emerge(m); }
    else for (const c of l.neighbours(this.head)) if (l.canStep(this.head, c) && open(c)) enter(c);
    while (queue.length) { const u = queue.shift(); for (const c of l.neighbours(u)) if (l.canStep(u, c) && open(c)) enter(c); }
    const out = new Set();
    let free = 0;
    for (let c = 0; c < l.cells; c++) { if (!open(c)) continue; free++; if (!reached.has(c)) out.add(c); }
    if (free > 1) {
      for (let c = 0; c < l.cells; c++) {
        if (!open(c) || out.has(c) || c === l.end || l.mate(c) >= 0) continue;
        let doors = 0;
        for (const x of l.neighbours(c)) if (l.canStep(c, x) && (x === this.head || open(x))) doors++;
        if (doors <= 1) out.add(c);
      }
    }
    return [...out];
  }

  /** The tiles to cross to reach [to]: straight on, or round one corner. Null when neither works. */
  route(to) {
    const l = this.level, from = this.head;
    const r0 = l.row(from), c0 = l.col(from), r1 = l.row(to), c1 = l.col(to);
    const line = (ra, ca, rb, cb) => {
      const out = [];
      while (ra !== rb || ca !== cb) { if (ra !== rb) ra += rb > ra ? 1 : -1; else ca += cb > ca ? 1 : -1; out.push(ra * l.n + ca); }
      return out;
    };
    if (r0 === r1 || c0 === c1) return line(r0, c0, r1, c1);
    if (Math.abs(r0 - r1) + Math.abs(c0 - c1) > 4) return null;
    const viaRow = [...line(r0, c0, r0, c1), ...line(r0, c1, r1, c1)];
    const viaCol = [...line(r0, c0, r1, c0), ...line(r1, c0, r1, c1)];
    const works = (way) => { let w = this; for (const c of way) { const [x, r] = w.step(c); if (r !== 'Extended' && r !== 'Solved') return false; w = x; } return true; };
    const a = works(viaRow), b = works(viaCol), p = this.path;
    const down = p.length > 1 && l.col(p[p.length - 1]) === l.col(p[p.length - 2]);
    return a && b ? (down ? viaCol : viaRow) : a ? viaRow : b ? viaCol : null;
  }

  /** A finger or a click on [cell]: [walk, result, the tile that said no]. */
  toward(cell) {
    if (this.on.has(cell)) return cell === this.head ? [this, 'NoChange'] : [this.backTo(cell), 'Truncated'];
    const way = this.route(cell);
    if (!way) return this.level.adjacent(this.head, cell) ? [this, this.step(cell)[1], cell] : [this, 'TooFar', cell];
    let w = this, last = 'NoChange';
    for (const c of way) {
      const [x, r] = w.step(c);
      if (r === 'Solved') return [x, r];
      if (r === 'Extended' || r === 'Truncated') { w = x; last = r; } else if (r !== 'NoChange') return [w, r, c];
    }
    return [w, last];
  }
}
