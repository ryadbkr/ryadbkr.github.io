/* The playable page: which grid, what Pistache says, the buttons, the win. Rules in engine.js, drawing in board.js. */
import { Level, Walk } from './engine.js';
import { Board } from './board.js';

const $ = (s) => document.querySelector(s);
const { T, lang, art, store, url } = JSON.parse($('#data').textContent);
const say = (k, v = {}) => T[k].replace(/\{(\w+)\}/g, (_, n) => v[n]);
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const DAYS = 30, MORE = 30;
const KINDS = { e: 'easy', m: 'medium', h: 'hard' };
// The app is offered where it can be installed: no Google Play button on an iPhone.
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
document.documentElement.classList.toggle('apple', apple);

/* ---------- what this browser remembers ----------
   done: { id: { ms, h: 1 with help, t: 1 solved on its own day } }, path: { id: { p: tiles, ms, h, s: steps back } } */
const KEY = 'zipstache-play';
const plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
const num = (x) => (Number.isFinite(+x) && +x >= 0 ? +x : 0);
function read() {
  let raw, m = {};
  try { raw = localStorage.getItem(KEY); } catch { return null; }   // no storage here: the visit remembers
  try { m = plain(JSON.parse(raw)); } catch { /* another page's crumbs */ }
  const done = {}, path = {};
  for (const [k, v] of Object.entries(plain(m.done))) done[k] = { ms: num(plain(v).ms), h: plain(v).h ? 1 : 0, t: plain(v).t ? 1 : 0 };
  for (const [k, v] of Object.entries(plain(m.path))) if (Array.isArray(plain(v).p)) path[k] = { p: v.p, ms: num(v.ms), h: v.h ? 1 : 0, s: num(v.s) };
  return { done, path };
}
let memory = read() || { done: {}, path: {} };
/** Another tab may have written since: its wins and its other walks are kept, only this tab's walk is ours. */
function keep() {
  const there = read(), mine = memory.path[id];
  if (there) { memory.done = { ...there.done, ...memory.done }; memory.path = there.path; }
  if (mine) memory.path[id] = mine; else delete memory.path[id];
  for (const k of Object.keys(memory.path)) if (kind(k) === 'day' && k < before(today, DAYS)) delete memory.path[k];
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* the visit remembers */ }
}
addEventListener('storage', (e) => { if (e.key === KEY) { memory.done = { ...read()?.done, ...memory.done }; picker(); } });

/* ---------- the grids ---------- */
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayOf = (x) => { const [y, m, d] = x.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const before = (x, n) => { const d = dayOf(x); d.setDate(d.getDate() - n); return iso(d); };
const format = (x, o) => new Intl.DateTimeFormat(lang, o).format(dayOf(x));
const kind = (x) => (/^\d{4}-\d\d-\d\d$/.test(x) ? 'day' : /^[123]$/.test(x) ? 'learn' : 'more');
const known = (x) => kind(x) !== 'day' ? /^([123]|[emh]([1-9]|[12]\d|30))$/.test(x) : x <= today && x >= before(today, DAYS);
const nameOf = (x) => kind(x) === 'learn' ? say('learnTitle', { n: x }) : kind(x) === 'more' ? `${say(KINDS[x[0]])} ${x.slice(1)} / ${MORE}` : format(x, { weekday: 'long', day: 'numeric', month: 'long' });
/** The next grid of a level not solved yet, after number [from] and round to the first. */
const openOf = (k, from = 0) => { for (let i = 0; i < MORE; i++) { const x = k + ((from + i) % MORE + 1); if (!memory.done[x] && x !== k + from) return x; } return null; };
const nextOf = (x) => openOf(x[0], +x.slice(1));
/** The next past day not solved: the one before [from], back to thirty days ago, then round. */
const pastOpen = (from = today) => {
  const days = Array.from({ length: DAYS }, (_, n) => before(today, n + 1)), at = days.indexOf(from) + 1;
  return [...days.slice(at), ...days.slice(0, at)].find((x) => x !== from && !memory.done[x]) || null;
};
let today = iso(new Date());

const packs = {};
function pack(name) {
  if (packs[name]) return packs[name];
  const stop = new AbortController(), late = setTimeout(() => stop.abort(), 12000);
  return packs[name] = fetch(`${art}${name}.json`, { signal: stop.signal })
    .then((r) => { if (r.status === 404) throw new Error('none'); if (!r.ok) throw new Error(r.status); return r.json(); })
    .catch((e) => { delete packs[name]; throw e; }).finally(() => clearTimeout(late));
}
async function boardOf(x) {
  const all = await pack({ day: `daily/${x.slice(0, 7)}`, learn: 'learn', more: 'more' }[kind(x)]);
  if (!all[x]) throw new Error('none');
  return new Level(x, all[x]);
}

/* ---------- the game ---------- */
let level = null, walk = null, id = '';
let hint = 0;             // the hint shows the way as far as this many tiles from the start; 0 = none
let helped = false, slips = 0, idle = false, idleTimer = 0, note = null, noteTimer = 0;
let shown = false;        // the solution drew itself
let failed = null;        // the grid that did not come: 'fail' or 'none'
let spent = 0, since = 0; // the clock: from the first tile, stopped while the page is hidden
let ticket = 0;

const board = new Board($('#board'), `${art}art/`, { press: touch, drag: touch, release });
const clock = () => spent + (since ? performance.now() - since : 0);
const time = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const novice = () => !Object.keys(memory.done).length;

async function open(next, { focus = false } = {}) {
  const mine = ++ticket;
  if (walk && !walk.solved && !shown) { spent = clock(); since = 0; save(); }
  id = next; walk = null; since = 0; failed = null; note = null; board.locked = true;
  clearTimeout(idleTimer); clearTimeout(noteTimer); clearTimeout(ticking);
  $('#board').setAttribute('aria-busy', 'true'); picker();
  let l;
  try { l = await boardOf(next); } catch (e) { if (mine === ticket) lostGrid(e.message === 'none' ? 'none' : 'fail'); return; }
  if (mine !== ticket) return;
  level = l; walk = Walk.start(level);
  const saved = memory.path[id];
  if (saved) for (const c of saved.p.slice(1)) { if (!Number.isInteger(c) || c < 0 || c >= level.cells) break; const [w, r] = walk.move(c); if (r !== 'Extended') break; walk = w; }
  spent = saved && walk.path.length > 1 ? saved.ms : 0;
  helped = !!(saved?.h || memory.done[id]?.h); slips = saved?.s || 0; hint = 0; idle = false; shown = false;
  $('#board').removeAttribute('aria-busy'); $('#retry').hidden = true;
  $('#desc').textContent = describe(); $('#where').textContent = '';
  board.open(walk); refresh(); picker();
  address();
  if (focus) $('#board').focus({ preventScroll: true });
}
/** The page's address names the grid, so a reload or a copied link comes back to it. */
function address() { try { history.replaceState(null, '', id === today ? location.pathname : `?d=${id}`); } catch { /* a frame that keeps its address */ } }
function lostGrid(why) {
  failed = why; walk = null; board.clear();
  $('#board').removeAttribute('aria-busy');
  for (const b of ['undo', 'restart', 'hint']) $(`#${b}`).disabled = true;
  $('#solution').hidden = true; $('#word').textContent = say(why); $('.word').classList.remove('guide');
  const wanted = id, r = $('#retry');
  r.hidden = false; r.textContent = say(why === 'fail' ? 'retry' : 'next'); r.onclick = () => open(why === 'fail' ? wanted : openOf('m') || 'm1');
}

/** The finger or the mouse is on [cell]. */
function touch(cell) {
  if (!walk || walk.solved || board.locked) return;
  const cue = cueNow();
  // The gold target after a wrong turn: back to the last right tile, then on.
  if (cue?.wrong != null && cell === cue.next) { const back = walk.backTo(walk.path[walk.right - 1]); apply(back, 'Truncated'); return apply(...back.step(cell)); }
  // A tile of the trail being shown: he goes there along it.
  const k = cue?.trail ? cue.trail.indexOf(cell) : -1;
  if (k >= 0 && cue.wrong == null) { let w = walk, r = 'Extended'; for (const c of cue.trail.slice(0, k + 1)) { if (w.on.has(c)) continue; [w, r] = w.step(c); if (r !== 'Extended' && r !== 'Solved') break; } return apply(w, r); }
  apply(...walk.toward(cell));
}
let refused = '';         // the last "no", for the ears (the keyboard's live line)
function apply(next, result, cell) {
  const grew = next.path.length > walk.path.length, shrank = next.path.length < walk.path.length;
  walk = next; refused = '';
  if (grew && !since && !document.hidden) since = performance.now();
  if (shrank) slips++;
  if (grew || shrank) { note = null; idle = false; if (hint && walk.right >= hint) hint = 0; board.show(walk); }
  if (result === 'Solved') return win();
  const no = { WrongCheckpoint: 'bowl', EndTooEarly: 'early', RoomClosed: 'room', TunnelExit: 'exit', TooFar: 'far', Blocked: 'wall' }[result];
  if (no) {
    refused = say(no, { n: walk.nextBowl + 1 });
    if (no === 'far' && guiding()) idle = true;
    else { if (no !== 'far') board.refuse(cell); tell(no, { n: walk.nextBowl + 1 }); }
  }
  save(); refresh();
}
/** The finger is up: if a tile can't be reached any more, say so on the grid. */
function release() {
  if (!walk || walk.solved || walk.path.length < 2 || cueNow()?.wrong != null) return;
  const lost = walk.lost();
  if (lost.length) { board.refuse(null, lost); tell('lost'); refused ||= say('lost'); refresh(); }
}
function save() {
  if (walk.path.length > 1 || helped) memory.path[id] = { p: walk.path, ms: Math.round(clock()), h: helped ? 1 : 0, s: slips }; else delete memory.path[id];
  keep();
}

/* ---------- help ---------- */
/** The learning grids show the way; the first grid of a first visit shows how the finger goes, as far as bowl 2. */
const guiding = () => kind(id) === 'learn' || (novice() && walk.nextBowl === 1);
function stretch() { const s = level.solution, to = s.indexOf(level.bowls[walk.nextBowl]); return s.slice(walk.right, to + 1); }
/** What is shown on the grid now: { wrong, next, trail, count } or null. */
function cueNow() {
  if (!walk || walk.solved) return null;
  const m = walk.mark();
  if (hint) return { ...m, trail: m.wrong == null ? level.solution.slice(walk.right, hint) : [], count: true };
  if (!guiding()) return null;
  // The first learning grid shows the way as far as the fifth bowl: past it every tile has one way on. Elsewhere only when he is stuck.
  const led = id === '1' && walk.nextBowl < 5;
  if (m.wrong != null) return id === '1' || idle ? { ...m, trail: [] } : null;
  return led || idle ? { ...m, trail: stretch() } : null;
}
function askHint() {
  if (!walk || walk.solved || board.locked) return;
  helped = true;
  if (walk.mark().wrong != null) walk = walk.backTo(walk.path[walk.right - 1]);
  hint = Math.min(walk.path.length + 3, level.cells);
  board.show(walk); note = null; save(); refresh();
}
function tell(key, v) { note = say(key, v); clearTimeout(noteTimer); noteTimer = setTimeout(() => { note = null; refresh(); }, 3600); }

function words(cue) {
  if (walk.solved) return say(shown ? 'shown' : helped || slips ? 'won' : 'perfect');
  if (note) return note;
  const k = walk.path.length;
  if (k === 1 && !cue && novice() && id === today) return say('goal');
  if (cue?.wrong != null) return say('wrong');
  if (hint) return say('hint');
  if (k === 1 && cue && id === today) return say('lead2');
  if (k === 1 && cue) return say(mouse.matches ? 'start_mouse' : 'start');
  if (id === '1') return cue ? say(walk.nextBowl < 5 ? 'go' : 'follow') : say(level.cells - k <= 4 ? 'end' : 'yours');
  if (cue) return say('follow');
  if (k < 4) return say(level.rooms ? 'rooms' : level.tubes.length ? 'tube' : level.walls.length ? 'walls' : 'plain');
  const n = level.cells - k;
  return say(n === 1 ? 'left1' : 'left', { n });
}
function off(b, yes) { const e = $(`#${b}`); if (yes && document.activeElement === e) $('#board').focus({ preventScroll: true }); e.disabled = yes; }
function refresh() {
  if (!walk || failed) return;
  const cue = cueNow();
  let paw = null;
  if (cue && !hint && (id === '1' || walk.path.length === 1) && (!since || idle)) paw = cue.wrong != null ? [walk.path[walk.right - 1], cue.next] : [walk.head, ...cue.trail];
  board.mark(cue, paw && paw.length > 1 ? paw : null);
  const w = words(cue); if ($('#word').textContent !== w) $('#word').textContent = w;
  $('.word').classList.toggle('guide', !!cue && !note);
  $('#game').classList.toggle('won', walk.solved && !shown);
  off('undo', walk.path.length < 2 || walk.solved || shown); off('restart', walk.path.length < 2);
  off('hint', walk.solved || shown);
  // The solution was shown: the same place offers what comes next.
  const on = kind(id) === 'more' ? nextOf(id) : pastOpen(id), end = shown && walk.solved && !!on; $('#solution').textContent = say(end ? 'next' : 'solution'); $('#solution').classList.toggle('go', end); off('solution', shown ? !end : walk.solved);
  clearTimeout(idleTimer);
  if (guiding() && !walk.solved && !idle) idleTimer = setTimeout(() => { idle = true; refresh(); }, id === '1' || walk.path.length === 1 ? 2500 : 6000);
  watch();
}
let ticking = 0;
function watch() {
  $('#clock').textContent = time(clock());
  clearTimeout(ticking);
  if (since) ticking = setTimeout(watch, 1000 - (clock() % 1000));
}
/** Midnight, whether the page was looked at or not. */
let midnight = 0;
function syncDay() {
  clearTimeout(midnight); midnight = setTimeout(syncDay, Math.min(36e5, new Date().setHours(24, 0, 1, 0) - Date.now()));
  const now = iso(new Date()); if (now === today) return;
  const was = today; today = now;
  if (id === was && !(walk && walk.path.length > 1)) open(today); else { picker(); if (walk) address(); }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (since) { spent = clock(); since = 0; if (!walk.solved) save(); } return; }
  if (walk && walk.path.length > 1 && !walk.solved && !shown) since = performance.now();
  syncDay(); watch();
});

/* ---------- the buttons ---------- */
$('#undo').onclick = () => { if (!walk) return; const w = walk.undo(); if (w !== walk) { hint = 0; apply(w, 'Truncated'); } };
$('#restart').onclick = () => {
  if (!walk) return;
  if (!walk.solved && !shown) { hint = 0; return apply(walk.backTo(level.bowls[0]), 'Truncated'); }
  // The way was seen: the next try is not a perfect one.
  if (shown || helped) memory.path[id] = { p: [level.bowls[0]], ms: 0, h: 1, s: 0 }; else delete memory.path[id];
  keep(); shown = true; open(id);
};
$('#hint').onclick = askHint;
$('#solution').onclick = () => {
  if (shown) { const on = kind(id) === 'more' ? nextOf(id) : pastOpen(id); return walk?.solved && on && open(on); }
  if (!walk || walk.solved) return;
  if (since) { spent = clock(); since = 0; }
  helped = shown = true; hint = 0; note = null; walk = walk.backTo(walk.path[walk.right - 1]); memory.path[id] = { p: [level.bowls[0]], ms: 0, h: 1, s: 0 }; keep();
  board.show(walk); board.locked = true; refresh();
  const mine = ticket;
  (function go() { if (mine !== ticket) return; const [w, r] = walk.step(level.solution[walk.path.length]); walk = w; board.show(walk); refresh(); if (r === 'Solved') board.win(); else setTimeout(go, calm.matches ? 0 : 90); })();
};

/* ---------- the keyboard, and the ears ---------- */
const place = (c) => say('pos', { r: level.row(c) + 1, c: level.col(c) + 1 });
function describe() {
  const s = [say('size', { n: level.n }), ...level.bowls.map((c, i) => `${say('posBowl', { n: i + 1 })}: ${place(c)}`)];
  for (const [a, b] of level.walls) s.push(say('wallAt', { a: place(a), b: place(b) }));
  for (const [a, b] of level.tubes) s.push(say('tubeAt', { a: place(a), b: place(b) }));
  if (level.rooms) { s.push(say('rooms')); for (let r = 0; r <= Math.max(...level.rooms); r++) s.push(`${say('roomNo', { n: r + 1 })}: ${level.rooms.flatMap((x, c) => x === r ? [`${level.row(c) + 1}-${level.col(c) + 1}`] : []).join(', ')}`); }
  return `${s.join('. ')}. ${say('keys')}`;
}
const STEP = { ArrowUp: [-1, 0, 'up'], ArrowDown: [1, 0, 'down'], ArrowLeft: [0, -1, 'west'], ArrowRight: [0, 1, 'right'] };
const beside = ([r, c]) => { const y = level.row(walk.head) + r, x = level.col(walk.head) + c; return y < 0 || x < 0 || y >= level.n || x >= level.n ? -1 : y * level.n + x; };
function heard() {
  const at = walk.head, b = level.bowls.indexOf(at);
  const free = Object.values(STEP).filter((d) => { const c = beside(d); return c >= 0 && !walk.on.has(c) && ['Extended', 'Solved'].includes(walk.step(c)[1]); }).map((d) => say(d[2]));
  const line = [refused, place(at), b >= 0 ? say('posBowl', { n: b + 1 }) : '', level.rooms ? say('roomNo', { n: level.rooms[at] + 1 }) : '', free.length ? say('free', { x: free.join(', ') }) : say('stuck')].filter(Boolean).join('. ');
  $('#where').textContent = $('#where').textContent === line ? `${line}\u00a0` : line;   // the same words twice are said twice
}
// On the board, the keyboard's own line speaks; elsewhere, Pistache's.
$('#board').addEventListener('focus', () => $('#word').setAttribute('aria-live', 'off')); $('#board').addEventListener('blur', () => $('#word').setAttribute('aria-live', 'polite'));
$('#board').addEventListener('keydown', (e) => {
  if (!walk || walk.solved || board.locked || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); if (!$('#undo').disabled) $('#undo').click(); refused = ''; return heard(); }
  const d = STEP[e.key]; if (!d) return;
  e.preventDefault();
  const to = beside(d); if (to < 0) { refused = say('edge'); return heard(); }
  touch(to); if (!walk.solved) { release(); heard(); }
});

/* ---------- choosing a grid ---------- */
const past = $('#past');
function picker() {
  const k = kind(id);
  $('#date').textContent = format(today, { day: '2-digit', month: '2-digit' });
  if (past.dataset.day !== today) {
    past.dataset.day = today;
    past.replaceChildren(...Array.from({ length: DAYS }, (_, n) => {
      const day = before(today, n + 1), li = document.createElement('li'), b = document.createElement('button'), wd = document.createElement('span'), dd = document.createElement('b');
      b.type = 'button'; b.dataset.id = day;
      wd.textContent = format(day, { weekday: 'short' }).replace('.', ''); dd.textContent = format(day, { day: 'numeric' });
      b.append(wd, dd); li.append(b); return li;
    }));
  }
  for (const b of document.querySelectorAll('[data-id]')) {
    const x = b.dataset.id, mine = x === 'today' ? today : x, group = KINDS[x];
    const done = group ? !openOf(x) : !!memory.done[mine], here = group ? k === 'more' && id[0] === x : mine === id;
    b.toggleAttribute('data-done', done);
    if (here) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    if (b.parentNode.id === 'nums') b.setAttribute('aria-label', nameOf(x) + (done ? `, ${say('solved')}` : ''));
    else if (b.parentNode.parentNode === past) b.setAttribute('aria-label', format(x, { weekday: 'long', day: 'numeric', month: 'long' }) + (done ? `, ${say('solved')}` : ''));
  }
  for (const x of 'emh') { let n = 0; for (let i = 1; i <= MORE; i++) if (memory.done[x + i]) n++; $(`#n-${x}`).textContent = `${n} / ${MORE}`; $(`#n-${x}`).style.setProperty('--p', n / MORE); }
  $('#tag').textContent = id && id !== today ? nameOf(id) : ''; $('#tag').hidden = !id || id === today; $('.frame').classList.toggle('tagged', !!id && id !== today);
  $('#solution').hidden = !(k === 'day' && id !== today) && k !== 'more';
  const small = ['1', '2', '3'].find((x) => !memory.done[x]), begun = small && small !== '1';
  $('#first').hidden = !small || id !== today || !(novice() || begun); if (small) { $('#first').dataset.id = small; $('#first').textContent = begun ? nameOf(small) : say('first'); }
  // A level being played shows its thirty numbers.
  const nums = $('#nums'); nums.hidden = k !== 'more'; nums.style.setProperty('--tint', { e: '#EAF6DA', m: '#FFF1CF', h: '#FFE1D7' }[id[0]] || '');
  if (k === 'more' && nums.dataset.k !== id[0]) { nums.dataset.k = id[0]; nums.replaceChildren(...Array.from({ length: MORE }, (_, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id[0] + (i + 1); b.textContent = i + 1; return b; })); picker(); }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-id]'); if (!b) return;
  syncDay();
  const x = b.dataset.id, next = x === 'today' ? today : KINDS[x] ? (kind(id) !== 'more' || id[0] !== x ? openOf(x) || `${x}1` : walk?.solved || shown ? nextOf(id) || `${x}1` : id) : x;
  if (next !== id || walk?.solved || failed) open(next, b.closest('.start') ? { focus: true } : undefined);
  if (b.closest('.below, .start')) $('#game').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
});
$('#all').onclick = () => { past.classList.add('all'); $('#all').hidden = true; past.querySelector('li:nth-child(7) button').focus({ preventScroll: true }); };

/* ---------- the win ---------- */
const won = $('#won');
/** Days in a row, each solved on its own day. */
function streak() { let n = 0, d = memory.done[today]?.t ? today : before(today, 1); while (memory.done[d]?.t) { n++; d = before(d, 1); } return n; }
function win() {
  spent = clock(); since = 0; hint = 0;
  const ms = Math.round(spent), old = memory.done[id];
  memory.done[id] = { ms: old && !old.h ? Math.min(old.ms, ms) : ms, h: old && !old.h ? 0 : helped ? 1 : 0, t: old?.t || (id === iso(new Date()) ? 1 : 0) };
  delete memory.path[id]; keep();
  board.show(walk); refresh(); picker();
  const mine = ticket;
  setTimeout(() => { if (mine === ticket) celebrate(ms); }, board.win());
}
function celebrate(ms) {
  syncDay();
  const k = kind(id), day = k === 'day', n = id === today ? streak() : 0;
  $('#won-title').textContent = say(helped || slips ? 'won' : 'perfect');
  $('#won-time').textContent = time(ms);
  $('#won-extra').textContent = n > 1 ? say('streak', { n }) : helped ? '' : say('nohint'); $('#won-extra').hidden = !$('#won-extra').textContent;
  // What comes next: the learning grids lead to today's, a level to its next grid, a day to the last one missed.
  const left = ['2', '3'].filter((x) => x > id && !memory.done[x]);
  const to = k === 'learn' ? left[0] || (memory.done[today] ? openOf('e') : today) : k === 'more' ? nextOf(id) || (memory.done[today] ? pastOpen() : today) : !memory.done[today] ? today : pastOpen(id) || openOf('m');
  const next = $('#won-next'); next.hidden = !to;
  if (to) { next.textContent = say(to === today ? 'nextToday' : to === before(today, 1) ? 'nextPast' : 'next'); next.onclick = () => { won.close(); open(to, { focus: true }); }; }
  // The app is offered after a day's grid, and at every fifth grid of a level.
  const count = Object.keys(memory.done).filter((x) => kind(x) === 'more').length, sell = !apple && (day || k === 'more' && count % 5 === 0);
  const buy = $('#won-app a'); buy.href = day ? buy.dataset.win : buy.dataset.level; $('#won-app').hidden = !sell; $('#won-share').hidden = !day;
  next.className = sell ? 'btn quiet' : 'btn';
  $('.acts').classList.toggle('two', !!to && day);
  $('#won-wait').hidden = id !== today;
  if (id === today) { const m = Math.max(1, Math.round((new Date(new Date().setHours(24, 0, 0, 0)) - Date.now()) / 6e4)); $('#won-wait').textContent = say('nextIn', { t: m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min` }); }
  $('#won-share').onclick = () => share(ms);
  board.photo($('#won-photo'));
  won.showModal();
  won.classList.remove('go'); void won.offsetWidth; won.classList.add('go');
  confetti();
}
$('#won-close').onclick = () => won.close();
won.addEventListener('click', (e) => { if (e.target === won) won.close(); });
won.addEventListener('close', () => { won.classList.remove('go'); $('#board').focus({ preventScroll: true }); });
async function share(ms) {
  const text = say(memory.done[id]?.h ? 'shareText' : 'shareProud', { d: format(id, { day: 'numeric', month: 'long' }), t: time(ms) }), link = `${url}?d=${id}`, b = $('#won-share');
  if (navigator.share && !mouse.matches) { try { return await navigator.share({ text, url: link }); } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(`${text} ${link}`); b.textContent = say('copied'); setTimeout(() => { b.textContent = say('share'); }, 2600); } catch { /* no clipboard here */ }
}
function confetti() {
  const box = $('#confetti'); box.replaceChildren(); if (calm.matches) return;
  const tint = ['#8CC26A', '#8EC7E8', '#B9A6E8', '#F2A0B8', '#F2A65A', '#F5C451'], r = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 60; i++) {
    const s = document.createElement('i'), side = i % 2 ? 1 : -1;
    s.style.cssText = `background:${tint[i % 6]};--x:${side * r(30, 250)}px;--y:${-r(40, 230)}px;--f:${r(260, 420)}px;--r:${r(-540, 540)}deg;animation-delay:${r(620, 860)}ms;${i % 3 ? '' : 'border-radius:50%;'}`;
    box.append(s);
  }
}

/* ---------- which grid first ---------- */
const asked = new URLSearchParams(location.search).get('d');
document.fonts?.load('600 20px Fredoka', '123').then(() => board.wake());
syncDay();
open(asked && known(asked) ? asked : today);
