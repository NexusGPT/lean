// (design/used-lists.md) PAST REACH, THE LIST A LATER LOOP READS IS MOVED, AND WITH THE LATER LOOKUP'S JOIN IN ONE INPUT.
// Pair tests/fixtures/used-lists/many_answers (unit `Dispatcher.run`) at seed 1: the changed loop body writes a text into
// a map under an owner's id; a second loop writes the same map unless an early answer's list holds the need's code; the
// run then asks six more calls, so the early answer's list is past worldListsOf's cap of 8 and gets no move. The rules:
// such a list is kept for its read past reach (used-lists), its move there is a step (use-list-steps), and a change idle
// before the step is tried again from the step's entry (use-step-idle): the recipe holds the list and the join.
//   node tests/used-lists.mjs                    green
//   node tests/used-lists.mjs --break            LEAN_BREAK=used-lists,use-list-steps,use-step-idle (red)
//   node tests/used-lists.mjs --break=<name>     that switch alone (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const NAMES = ['used-lists', 'use-list-steps', 'use-step-idle'];
const arg = process.argv.find((a) => a === '--break' || a.startsWith('--break='));
const off = !arg ? [] : arg === '--break' ? NAMES : arg.slice('--break='.length).split(',').filter((n) => NAMES.includes(n));
if (arg && !off.length) { console.log(`used-lists: --break= names none of ${NAMES.join(', ')}`); process.exit(2); }
if (off.length) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...off].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/used-lists/many_answers/', import.meta.url));
const f = await check({unit: 'Dispatcher.run', parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 100, seed: 1, project: false});
const B = f.certificate?.lanes?.B ?? {}, hunks = B.bound?.hunks ?? [], s = B.bound?.search ?? {}, w = f.witness ?? null;
const ch = (w?.input?.changes ?? []).map(String);
const said = JSON.stringify({verdict: f.verdict, hunks: hunks.map((h) => [h.lines?.candidate, h.verdict]), search: {tried: s.tried, kept: s.kept, stop: s.stop}, changes: ch}).slice(0, 900);
ok(f.verdict === 'WITNESS' && hunks.some((h) => h.verdict === 'witness'), `the loop's hunk has a witness (${said})`);
ok(ch.some((c) => /\.cleared = \[/.test(c)), `the recipe moves the list the overwriting loop reads (${said})`);
ok(ch.some((c) => /^arg0\.lots\[\d+\] set /.test(c)), `the recipe holds the later lookup's join (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`used-lists: ${checks} checks, ${failed.length} failed${off.length ? ` (--break ${off.join(',')}: expected to fail)` : ''}`);
process.exit(failed.length ? 1 : 0);
