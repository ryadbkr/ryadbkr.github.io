/* node _tools/play_test.mjs [parity.json]
   Every day's board is well formed and its solution wins; with the app's parity file (tools/web_play/dump.sh in the app's
   repo), the page's rules give the app's own answer for every tile of every walk. */
import fs from 'node:fs';
import path from 'node:path';
import { Level, Walk } from '../Zipstache/play/engine.js';
const dir = path.join(path.dirname(new URL(import.meta.url).pathname), '../Zipstache/play');
let days = 0, prev = null;
const fail = (m) => { console.error('FAIL', m); process.exit(1); };
for (const f of fs.readdirSync(path.join(dir, 'daily')).sort()) {
  for (const [d, x] of Object.entries(JSON.parse(fs.readFileSync(path.join(dir, 'daily', f), 'utf8')))) {
    if (!d.startsWith(f.slice(0, 7))) fail(`${d} in ${f}`);
    if (prev && Date.parse(d) - Date.parse(prev) !== 864e5) fail(`a day is missing between ${prev} and ${d}`);
    prev = d; days++;
    const l = new Level(d, x);
    let w = Walk.start(l);
    for (const c of l.solution.slice(1)) { const [y, r] = w.move(c); if (r !== 'Extended' && r !== 'Solved') fail(`${d}: ${r} at ${c}`); w = y; if (!w.solved && w.lost().length) fail(`${d}: the right way is called lost`); }
    if (!w.solved) fail(`${d}: the solution does not win`);
  }
}
for (const f of ['learn', 'more']) for (const [k, x] of Object.entries(JSON.parse(fs.readFileSync(path.join(dir, f + '.json'), 'utf8')))) {
  let w = Walk.start(new Level(k, x)); for (const c of x.s.slice(1)) w = w.move(c)[0]; if (!w.solved) fail(k);
}
if (Date.parse(prev) - Date.now() < 60 * 864e5) fail(`the days run out on ${prev}: cut more with tools/web_play/dump.sh in the app's repo`);
let answers = 0;
if (process.argv[2]) {
  for (const { l, steps } of JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))) {
    const level = new Level('x', l);
    for (const { p, a } of steps) {
      const w = new Walk(level, p);
      a.split(',').forEach((want, c) => { const got = w.move(c)[1]; if (got !== want) fail(`path ${p} to ${c}: app ${want}, page ${got}`); answers++; });
    }
  }
}
console.log(`OK: ${days} days up to ${prev}, ${answers} answers the same as the app's`);
