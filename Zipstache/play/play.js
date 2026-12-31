/* The playable page: which grid, what Pistache says, the buttons, the win. Rules in engine.js, drawing in board.js. */
import { Level, Walk } from './engine.js';
import { Board } from './board.js';

const $ = (s) => document.querySelector(s);
const { T, lang, art, store, url } = JSON.parse($('#data').textContent);
const say = (k, v = {}) => T[k].replace(/\{(\w+)\}/g, (_, n) => v[n]);
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const LESSONS = ['1', '2', '3'];

/* ---------- what this browser remembers ---------- */
const KEY = 'zipstache-play';
let memory = { done: {}, path: {} };
try { const m = JSON.parse(localStorage.getItem(KEY)); if (m && m.done && m.path) memory = m; } catch { /* private window: the visit remembers */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* same */ } };

/* ---------- days ---------- */
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayOf = (id) => { const [y, m, d] = id.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const before = (id, n) => { const d = dayOf(id); d.setDate(d.getDate() - n); return iso(d); };
const format = (id, o) => new Intl.DateTimeFormat(lang, o).format(dayOf(id));
let today = iso(new Date());
const isDay = (id) => id.length > 2;

const packs = {};
const pack = (name) => packs[name] ??= fetch(`${art}${name}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { delete packs[name]; throw e; });
const boardOf = async (id) => {
  const all = await pack(isDay(id) ? `daily/${id.slice(0, 7)}` : 'learn');
  if (!all[id]) throw new Error('no grid');
  return new Level(id, all[id]);
};

/* ---------- the game ---------- */
let level = null, walk = null, id = null;
let hint = null;          // { left: tiles still to follow } once the bulb was touched
let helped = false, slips = 0, idle = false, idleTimer = 0, note = null, noteTimer = 0;
let spent = 0, since = 0;  // the clock: from the first tile, stopped while the page is hidden
let shown = false;         // the solution drew itself
let ticket = 0;

const board = new Board($('#board'), `${art}art/`, { press: touch, drag: touch, release });
const clock = () => spent + (since ? performance.now() - since : 0);
const time = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

async function open(next, { focus = false } = {}) {
  const mine = ++ticket;
  let l;
  try { l = await boardOf(next); } catch { if (mine === ticket) lostGrid(next); return; }
  if (mine !== ticket) return;
  level = l; id = next;
  const saved = memory.path[id];
  walk = Walk.start(level);
  if (saved) for (const c of saved.p.slice(1)) { const [w, r] = walk.move(c); if (r !== 'Extended') break; walk = w; }
  spent = saved && walk.path.length > 1 ? saved.ms : 0; since = 0;
  helped = !!saved?.h; slips = saved?.s || 0;
  hint = null; note = null; shown = false; clearTimeout(noteTimer);
  $('#retry').hidden = true; $('#solution').hidden = !(isDay(id) && id !== today);
  board.open(walk); refresh(); picker();
  if (focus) $('#board').focus({ preventScroll: true });
}
function lostGrid(next) {
  note = null; clearTimeout(noteTimer);
  $('#word').textContent = say('fail'); $('#retry').hidden = false; $('#retry').onclick = () => open(next);
}

/** The finger or the mouse is on [cell]. */
function touch(cell) {
  if (!walk || walk.solved) return;
  const cue = cueNow();
  // The gold target after a wrong turn: back to the last right tile, then on.
  if (cue?.wrong != null && cell === cue.next) { const back = walk.backTo(walk.path[walk.right - 1]); apply(back, 'Truncated'); return apply(...back.step(cell)); }
  // A tile of the trail being shown: he goes there along it.
  const k = cue?.trail ? cue.trail.indexOf(cell) : -1;
  if (k >= 0 && cue.wrong == null) { let w = walk, r = 'Extended'; for (const c of cue.trail.slice(0, k + 1)) { if (w.on.has(c)) continue; [w, r] = w.step(c); if (r !== 'Extended' && r !== 'Solved') break; } return apply(w, r); }
  apply(...walk.toward(cell));
}
function apply(next, result, cell) {
  const grew = next.path.length > walk.path.length, shrank = next.path.length < walk.path.length;
  walk = next;
  if (grew && !since && !document.hidden) since = performance.now();
  if (shrank) slips++;
  if (grew || shrank) { note = null; idle = false; if (hint && !(hint.left = hint.left.filter((c) => !walk.on.has(c))).length) hint = null; board.show(walk); }
  if (result === 'Solved') return win();
  const no = { WrongCheckpoint: 'bowl', EndTooEarly: 'early', RoomClosed: 'room', TunnelExit: 'exit', TooFar: 'far', Blocked: 'wall' }[result];
  if (no) {
    if (no === 'far') { if (lesson()) idle = true; else tell('far'); }
    else { board.refuse(cell); tell(no, { n: walk.nextBowl + 1 }); }
  }
  save(); refresh();
}
/** The finger is up: if a tile can't be reached any more, say so on the grid. */
function release() {
  if (!walk || walk.solved || walk.path.length < 2 || cueNow()?.wrong != null) return;
  const lost = walk.lost();
  if (lost.length) { board.refuse(null, lost); tell('lost'); }
}
function save() {
  if (walk.path.length > 1) memory.path[id] = { p: walk.path, ms: Math.round(clock()), h: helped ? 1 : 0, s: slips }; else delete memory.path[id];
  // Yesterday's crumbs go with the grids nobody can open any more.
  for (const k of Object.keys(memory.path)) if (isDay(k) && k < before(today, 7)) delete memory.path[k];
  keep();
}

/* ---------- help ---------- */
const lesson = () => !isDay(id) && id;
/** To the next bowl along the right way. */
function stretch() { const s = level.solution, to = s.indexOf(level.bowls[walk.nextBowl]); return s.slice(walk.right, to + 1); }
/** What is shown on the grid now: { wrong, next, trail, count } or null. */
function cueNow() {
  if (!walk || walk.solved) return null;
  const m = walk.mark();
  if (hint) return { ...m, trail: m.wrong == null ? hint.left : [], count: true };
  if (!lesson()) return null;
  // The first grid shows the way as far as the fifth bowl: past it every tile has one way on. The two others only when he is stuck.
  const guided = id === '1' && walk.nextBowl < 5;
  if (m.wrong != null) return id === '1' || idle ? { ...m, trail: [] } : null;
  return guided || idle ? { ...m, trail: stretch() } : null;
}
function askHint() {
  if (!walk || walk.solved) return;
  helped = true;
  const m = walk.mark();
  if (m.wrong != null) walk = walk.backTo(walk.path[walk.right - 1]);
  const from = walk.path.length;
  hint = { left: level.solution.slice(from, from + 3) };
  board.show(walk); note = null; save(); refresh();
}
function tell(key, v) { note = say(key, v); clearTimeout(noteTimer); noteTimer = setTimeout(() => { note = null; refresh(); }, 3600); }

function words(cue) {
  if (walk.solved) return say(shown ? 'shown' : helped || slips ? 'won' : 'perfect');
  if (note) return note;
  const k = walk.path.length;
  if (cue?.wrong != null) return say('wrong');
  if (hint) return say('hint');
  if (id === '1') {
    if (k === 1) return say(mouse.matches ? 'start_mouse' : 'start');
    if (cue) return say(walk.nextBowl < 5 ? 'go' : 'follow');
    return say(level.cells - k <= 4 ? 'end' : 'yours');
  }
  if (cue) return say('follow');
  if (k < 4) return say(level.rooms ? 'rooms' : level.tubes.length ? 'tube' : level.walls.length ? 'walls' : 'plain');
  const n = level.cells - k;
  return say(n === 1 ? 'left1' : 'left', { n });
}
function refresh() {
  const cue = cueNow();
  let paw = null;
  if (id === '1' && cue && !since || id === '1' && cue && idle) {
    paw = walk.path.length === 1 ? level.solution.slice(0, level.solution.indexOf(level.bowls[2]) + 1)
      : cue.wrong != null ? [walk.path[walk.right - 1], cue.next] : [walk.head, ...cue.trail];
  }
  board.mark(cue, paw && paw.length > 1 ? paw : null);
  const w = words(cue); if ($('#word').textContent !== w) $('#word').textContent = w;
  $('#undo').disabled = walk.path.length < 2 || walk.solved; $('#restart').disabled = walk.path.length < 2;
  $('#hint').disabled = $('#solution').disabled = walk.solved || shown; if (shown) $('#undo').disabled = true;
  clearTimeout(idleTimer);
  if (lesson() && !walk.solved && !idle) idleTimer = setTimeout(() => { idle = true; refresh(); }, id === '1' ? 2500 : 6000);
  watch();
}
let ticking = 0;
function watch() {
  $('#clock').textContent = time(clock());
  clearTimeout(ticking);
  if (since) ticking = setTimeout(watch, 1000 - (clock() % 1000));
}
document.addEventListener('visibilitychange', () => {
  if (!walk) return;
  if (document.hidden) { if (since) { spent = clock(); since = 0; if (!walk.solved) save(); } }
  else {
    if (walk.path.length > 1 && !walk.solved) since = performance.now();
    const now = iso(new Date()); if (now !== today) { const was = today; today = now; if (id === was && walk.path.length < 2) open(today); else picker(); }
    watch();
  }
});

/* ---------- the buttons ---------- */
$('#undo').onclick = () => { const w = walk.undo(); if (w !== walk) { hint = null; apply(w, 'Truncated'); } };
$('#restart').onclick = () => { if (walk.solved || shown) { delete memory.path[id]; keep(); return open(id); } hint = null; apply(walk.backTo(level.bowls[0]), 'Truncated'); };
$('#hint').onclick = askHint;
$('#solution').onclick = () => {
  if (walk.solved || shown) return;
  if (since) { spent = clock(); since = 0; }
  helped = shown = true; hint = note = null; walk = walk.backTo(walk.path[walk.right - 1]); board.show(walk); board.locked = true;
  const mine = ticket;
  (function go() { if (mine !== ticket) return; const [w, r] = walk.step(level.solution[walk.path.length]); walk = w; board.show(walk); refresh(); if (r === 'Solved') { board.win(); } else setTimeout(go, calm.matches ? 0 : 90); })();
};
$('#board').addEventListener('keydown', (e) => {
  if (!walk || walk.solved || board.locked) return;
  const n = level.n, h = walk.head, c = level.col(h);
  const to = { ArrowUp: h - n, ArrowDown: h + n, ArrowLeft: c > 0 ? h - 1 : -1, ArrowRight: c < n - 1 ? h + 1 : -1 }[e.key];
  if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); $('#undo').click(); return; }
  if (to === undefined) return;
  e.preventDefault();
  if (to < 0 || to >= level.cells) return;
  touch(to); release();
  const at = walk.head, b = level.bowls.indexOf(at);
  $('#where').textContent = say('pos', { r: level.row(at) + 1, c: level.col(at) + 1 }) + (b >= 0 ? `, ${say('posBowl', { n: b + 1 })}` : '');
});

/* ---------- choosing a grid ---------- */
function picker() {
  for (const b of document.querySelectorAll('[data-id]')) {
    const mine = b.dataset.id === 'today' ? today : b.dataset.id;
    b.toggleAttribute('data-done', !!memory.done[mine]);
    if (mine === id) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  }
  $('#date').textContent = format(today, { day: '2-digit', month: '2-digit' });
  const past = $('#past'), key = `${today}|${id}|${Object.keys(memory.done).length}`;
  if (past.dataset.key === key) return;
  past.dataset.key = key;
  past.replaceChildren(...[1, 2, 3, 4, 5, 6].map((n) => {
    const day = before(today, n), li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.dataset.id = day; b.toggleAttribute('data-done', !!memory.done[day]);
    if (day === id) b.setAttribute('aria-current', 'true');
    const wd = document.createElement('span'), dd = document.createElement('b');
    wd.textContent = format(day, { weekday: 'short' }).replace('.', ''); dd.textContent = format(day, { day: 'numeric' });
    b.append(wd, dd); b.setAttribute('aria-label', format(day, { weekday: 'long', day: 'numeric', month: 'long' }) + (memory.done[day] ? `, ${say('solved')}` : ''));
    li.append(b); return li;
  }));
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-id]'); if (!b) return;
  const next = b.dataset.id === 'today' ? today : b.dataset.id;
  if (next !== id || walk?.solved) open(next);
  if (b.closest('#past')) $('#game').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
});

/* ---------- the win ---------- */
const won = $('#won');
function streak() { let n = 0, d = memory.done[today] ? today : before(today, 1); while (memory.done[d]) { n++; d = before(d, 1); } return n; }
function win() {
  spent = clock(); since = 0;
  const ms = spent, best = memory.done[id];
  memory.done[id] = { ms: best && !best.h ? Math.min(best.ms, ms) : Math.round(ms), h: helped ? 1 : 0 };
  delete memory.path[id]; keep(); hint = null;
  board.show(walk); refresh(); picker();
  const mine = ticket;
  setTimeout(() => { if (mine === ticket) celebrate(ms); }, board.win());
}
function celebrate(ms) {
  const day = isDay(id), perfect = !helped && !slips;
  $('#won-title').textContent = say(perfect ? 'perfect' : 'won');
  $('#won-line').textContent = [time(ms), !helped && !perfect ? say('nohint') : '', id === today && streak() > 1 ? say('streak', { n: streak() }) : ''].filter(Boolean).join('  ·  ');
  const next = $('#won-next'), rest = LESSONS.filter((k) => !memory.done[k] && k !== id);
  const to = !day ? (id !== '3' && rest.length ? rest[0] : today) : !memory.done[today] ? today : null;
  next.hidden = !to;
  if (to) { next.textContent = say(to === today ? 'nextToday' : 'next'); next.onclick = () => { won.close(); open(to, { focus: true }); }; }
  $('#won-app').hidden = !day || !store; $('#won-share').hidden = !day;
  $('#won-share').className = to || store ? 'btn quiet' : 'btn';
  $('#won-wait').hidden = id !== today;
  if (id === today) { const m = Math.max(1, Math.round((new Date(new Date().setHours(24, 0, 0, 0)) - Date.now()) / 6e4)); $('#won-wait').textContent = say('nextIn', { t: m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min` }); }
  $('#won-share').onclick = () => share(ms);
  won.showModal();
  won.classList.remove('go'); void won.offsetWidth; won.classList.add('go');
  confetti();
}
$('#won-close').onclick = () => won.close();
won.addEventListener('click', (e) => { if (e.target === won) won.close(); });
async function share(ms) {
  const text = say('shareText', { d: format(id, { day: 'numeric', month: 'long' }), t: time(ms) }), b = $('#won-share');
  if (navigator.share && !mouse.matches) { try { await navigator.share({ text, url }); } catch { /* he changed his mind */ } return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); b.textContent = say('copied'); } catch { prompt('', `${text} ${url}`); }
  setTimeout(() => { b.textContent = say('share'); }, 2600);
}
function confetti() {
  const box = $('#confetti'); box.replaceChildren(); if (calm.matches) return;
  const tint = ['#8CC26A', '#8EC7E8', '#B9A6E8', '#F2A0B8', '#F2A65A', '#F5C451'];
  for (let i = 0; i < 34; i++) {
    const s = document.createElement('i');
    s.style.cssText = `left:${50 + (Math.random() - 0.5) * 20}%;background:${tint[i % 6]};--x:${(Math.random() - 0.5) * 420}px;--y:${-120 - Math.random() * 190}px;--r:${Math.random() * 900 - 450}deg;animation-delay:${Math.random() * 120}ms;${i % 3 ? '' : 'border-radius:50%;'}`;
    box.append(s);
  }
}

/* ---------- which grid first ---------- */
const asked = new URLSearchParams(location.search).get('d') || (location.hash === '#today' ? today : null);
const canOpen = asked && (LESSONS.includes(asked) || /^\d{4}-\d\d-\d\d$/.test(asked) && asked <= today && asked >= before(today, 6));
const newcomer = !Object.keys(memory.done).length && !Object.keys(memory.path).length;
document.fonts?.load('600 20px Fredoka', '123').then(() => board.wake());
open(canOpen ? asked : newcomer ? '1' : today);
