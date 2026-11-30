// (lane h34-ownacts round 3, design/redraw-own-fields.md) A RE-DRAWN INSTANCE IS RESTATED BY ITS OWN FIELDS, AND A ROUND
// THAT CHANGES NO TEXT ENDS THE RE-DRAW.
// lean's checker (check.mjs, the writer's whole path) on tests/fixtures/redraw-own-fields/marks.ts: three units read a
// type that is declared and not installed (every draw goes through lean's handle, whose member is a function, while the
// test's literal states an object) and number their result with a module counter:
//   markOf  returns an instance of a class of the module that is not exported, whose prototype carries a data field
//   pinOf   the same with a class the module exports
//   bareOf  returns no instance (the control)
// each case's one-case test fails on its literal once, and the re-draw restates the run's value. Checks 1 to 3 run
// without LEAN_MEASURE_SEARCH, as a counted run does; check 4 reads the module loads of the stage aid, so it runs with it
//   1. markOf: no case dropped, the cases re-drawn, and no `$proto` in a re-drawn value or the written text
//   2. pinOf: the same
//   3. control: bareOf: no case dropped, the cases re-drawn (as before the rules)
//   4. under LEAN_BREAK=redraw-own-fields, markOf loads its module fewer times when a round that changes no text ends
//      the re-draw than under LEAN_BREAK=redraw-own-fields,redraw-same-text, and drops the same cases
//   5. under LEAN_BREAK=redraw-own-fields without LEAN_MEASURE_SEARCH (the same-text stop met in a counted run), markOf
//      ends with no error and drops the cases check 4 drops: the stop is the drop, never a throw
//   every run: the checker's error stream holds no TypeError
//   node tests/redraw-own-fields.mjs                        green
//   node tests/redraw-own-fields.mjs --break                 LEAN_BREAK=redraw-own-fields (red: checks 1 and 2)
//   node tests/redraw-own-fields.mjs --break-same-text       check 4 runs with the rule off on both sides (red: check 4)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), F = path.join(here, 'fixtures', 'redraw-own-fields');
const CHECK = path.join(here, '..', 'check.mjs');
const BREAK = process.argv.includes('--break'), BREAK_SAME = process.argv.includes('--break-same-text');
const breaks = (...xs) => [process.env.LEAN_BREAK, ...xs].filter(Boolean).join(',');
const run = (unit, env) => {
  const base = { ...process.env, LC_ALL: 'C.UTF-8' }; delete base.LEAN_MEASURE_SEARCH;
  const r = spawnSync(process.execPath, [CHECK, '--candidate', path.join(F, 'marks.ts'), '--unit', unit, '--n', '30', '--json'], { cwd: F, encoding: 'utf8', env: { ...base, ...env }, maxBuffer: 1 << 28 });
  const t = String(r.stdout ?? ''), e = String(r.stderr ?? '') + t;
  let d = null; try { d = JSON.parse(t.slice(t.indexOf('{'))); } catch { d = null; }
  const find = (o, test) => { if (!o || typeof o !== 'object') return null; if (test(o)) return o; for (const v of Object.values(o)) { const x = find(v, test); if (x) return x; } return null; };
  const unitOut = find(d, (o) => o.reobserved && typeof o.reobserved === 'object' && !Array.isArray(o.reobserved));
  const stage = find(d, (o) => o.kind === 'new:stage-cpu');
  return { status: r.status, typeError: /TypeError/.test(e), reobserved: unitOut?.reobserved ?? null, redrawn: unitOut?.redrawn ?? [], text: String(unitOut?.text ?? ''), loads: stage?.loads?.count ?? null };
};
const plainEnv = BREAK ? { LEAN_BREAK: breaks('redraw-own-fields') } : {};
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const clean = (r) => r.status === 0 && !r.typeError;
const kept = (r) => clean(r) && r.reobserved?.dropped === 0 && (r.reobserved?.redrawn ?? 0) > 0;
const noProto = (r) => !r.text.includes('$proto') && !JSON.stringify(r.redrawn.map((x) => x.values?.map((v) => v.now))).includes('$proto');
const show = (r) => JSON.stringify({ status: r.status, typeError: r.typeError, dropped: r.reobserved?.dropped ?? null, redrawn: r.reobserved?.redrawn ?? null, loads: r.loads, proto: !noProto(r) });
const a = run('markOf', plainEnv), b = run('pinOf', plainEnv), c = run('bareOf', plainEnv);
ok(kept(a) && noProto(a), `1. markOf: no case dropped, the cases re-drawn, no $proto stated (${show(a)})`);
ok(kept(b) && noProto(b), `2. pinOf: no case dropped, the cases re-drawn, no $proto stated (${show(b)})`);
ok(kept(c), `3. bareOf: no case dropped, the cases re-drawn (${show(c)})`);
const on = run('markOf', { LEAN_MEASURE_SEARCH: '1', LEAN_BREAK: breaks('redraw-own-fields', ...(BREAK_SAME ? ['redraw-same-text'] : [])) });
const off = run('markOf', { LEAN_MEASURE_SEARCH: '1', LEAN_BREAK: breaks('redraw-own-fields', 'redraw-same-text') });
ok(clean(on) && clean(off) && on.loads !== null && off.loads !== null && on.loads < off.loads && on.reobserved?.dropped === off.reobserved?.dropped,
  `4. a round that changes no text ends the re-draw: fewer loads, the same drops (with ${show(on)}; without ${show(off)})`);
const counted = run('markOf', { LEAN_BREAK: breaks('redraw-own-fields') });
ok(clean(counted) && counted.reobserved !== null && counted.reobserved.dropped === on.reobserved?.dropped,
  `5. the same-text stop in a run with no measuring: no error, the drops of check 4 (${show(counted)}; check 4 ${show(on)})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`redraw-own-fields: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break redraw-own-fields: expected to fail)' : ''}${BREAK_SAME ? ' (--break-same-text: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
