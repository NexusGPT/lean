// Lane w9bu-merge-w9bd-w9bf (design/w9bu-merge.md): the shapes the early-exit work (w9bd) and the reach-limits work
// (w9bf) answer two ways, each one shape on the merged head.
// 1. w9bu-own-called-now: search.mjs valueSites `own` (w9bd) walks into a function the value calls while it evaluates
//    (drives.mjs calledNow, w9bf: an array's or a string's method's callback, an immediately invoked function); an object
//    literal's method stays one the value only creates. Fixture own/: the change sits in a map callback and the versions
//    agree; the row carries no `unreached` and the world search climbs no exit (under the break: `unreached`, exit climbs).
// 2. w9bu-instance-fills: an instance's field filled before the function runs (instances.mjs giveInstances, w9bf) answers
//    by the function's own text: a field it only calls is a handle (as w9bd answers a called member), one it reads is
//    drawn as a drive argument's field, never by the statement that ran last (fake.mjs calledHere's stale site).
// --break: LEAN_BREAK=w9bu-own-called-now,w9bu-instance-fills: parts 1 and 2 fail; each name alone fails its own part.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const MINE = ['w9bu-own-called-now', 'w9bu-instance-fills'];
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...MINE].filter(Boolean).join(',');
const { ts } = await import('../common.mjs');
const { valueSites } = await import('../exec/search.mjs');
const { instanceTests, giveInstances } = await import('../exec/instances.mjs');
const { noteSource } = await import('../exec/called.mjs');
const { Environment } = await import('../exec/fake.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9bu-'));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`w9bu-merge: FAIL ${m}`); process.exit(1); } checks++; };

// 1a. own: which nested functions run with the value
{
  const src = [
    'export function f(xs: number[], s: string) {',
    '  const a = xs.map((x) =>',
    '    x + 1);',
    '  const b = s.replace(/a/g, (m) =>',
    '    m.toUpperCase());',
    '  const c = (() =>',
    '    xs.length)();',
    '  const d = { on: () =>',
    '    xs.length };',
    '  return [a, b, c, d];',
    '}',
    '',
  ].join('\n');
  const sf = ts.createSourceFile('f.ts', src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const ownAt = (line) => valueSites(sf, 'f', new Set([line])).map((e) => e.own);
  ok(ownAt(3).some(Boolean), `a map callback's changed line is the value's own (${JSON.stringify(ownAt(3))})`);
  ok(ownAt(5).some(Boolean), `a replace callback's changed line is the value's own (${JSON.stringify(ownAt(5))})`);
  ok(ownAt(7).some(Boolean), `an immediately invoked function's changed line is the value's own (${JSON.stringify(ownAt(7))})`);
  ok(!ownAt(9).some(Boolean), `an object literal's method's changed line is not (the value only creates it; w9bd) (${JSON.stringify(ownAt(9))})`);
}

// 1b. the run: no `unreached` where the change ran on every non-empty array
{
  const fx = path.join(here, 'fixtures', 'w9bu-merge', 'own'), out = path.join(tmp, 'own.json');
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(fx, 'parent.ts'), '--candidate', path.join(fx, 'candidate.ts'), '--unit', 'totals', '--n', '30', '--seed', '1', '--out', out], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  ok(r.status === 0, `run.mjs exits 0 (exit ${r.status}: ${String(r.stderr).slice(-300)})`);
  const j = JSON.parse(fs.readFileSync(out, 'utf8'));
  ok(j.verdict === 'PASS-bounded', `the versions agree: PASS-bounded (${j.verdict})`);
  ok(!j.bound?.unreached, `the row does not say the edit never ran (${JSON.stringify(j.bound?.unreached ?? null)})`);
  ok(!j.bound?.world?.pastExit, `the world search climbs no exit (${JSON.stringify(j.bound?.world?.pastExit ?? null)})`);
}

// 2. the instance fills
{
  const fnSrc = '({ event }) => { if (event instanceof K) { event.preventDefault(); return event.key; } return null; }';
  const sf = ts.createSourceFile('h.js', fnSrc, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const fn = sf.statements[0].expression;
  const tests = instanceTests(fn);
  ok(tests.length === 1 && JSON.stringify(tests[0].calls) === '["preventDefault"]' && tests[0].reads.includes('key'), `the test, its reads and the field it only calls (${JSON.stringify(tests)})`);
  // the statement that ran last calls `.key()`: a stale site, as fake.mjs siteState.current holds after the unit returned
  const stale = path.join(tmp, 'stale.ts'), staleSrc = 'export function g(o: any) {\n  return o.key();\n}\n';
  noteSource(stale, staleSrc);
  const at = (t, f) => `drive#0.call1.arg${t.param}.${[...t.path, f].join('.')}`;
  const plainOf = (seed, p) => { const e = new Environment(seed); return e.drawn(p, false); }; // a fill with no statement reading it
  // a seed on which both fields draw a plain value (not a handle), so a handle can only come from a rule
  let seed = 1; for (; seed < 400; seed++) { const k = plainOf(seed, at(tests[0], 'key')), p = plainOf(seed, at(tests[0], 'preventDefault')); if (!k?.__isFake && !p?.__isFake) break; }
  ok(seed < 400, 'a seed whose fills are plain values');
  const env = new Environment(seed);
  env.siteState = { current: { site: { file: stale, start: 2, text: 'return o.key();' } } };
  class K {}
  env.instanceClasses = { K };
  const args = [{ event: {} }];
  giveInstances(env, args, tests, at);
  const ev = args[0].event;
  ok(ev instanceof K, 'the event is an instance of K');
  ok(typeof ev.preventDefault === 'function', `a field the function only calls is a handle (${typeof ev.preventDefault})`);
  const want = plainOf(seed, at(tests[0], 'key'));
  ok(!ev.key?.__isFake && JSON.stringify(ev.key) === JSON.stringify(want), `a field it reads is drawn as with no statement running, not by the stale site that calls .key() (${typeof ev.key} ${JSON.stringify(ev.key)}, want ${JSON.stringify(want)})`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`w9bu-merge: ${checks} checks pass${BREAK ? ' (--break: expected to fail)' : ''}`);
