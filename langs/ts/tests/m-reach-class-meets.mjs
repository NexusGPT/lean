// Lane m-reach (design/m-reach-class-meets.md): a class test the run evaluates false on a handle is a meet.
// 1. meetTable: `x instanceof C` is a site of kind `class` (in the given spans only); classPairOf: a handle that is no object
//    of the class gives the pair { at: <the handle's path>, cls }, a plain object or a non-class right gives none;
//    classMeetChanges: the pair's change `proto:<name>` at the handle's path.
// 2. The pair through exec/run.mjs (lane B, --n 30, seed 1): world_class_meet's `typeOf` hands its node to a callee of
//    another file that throws unless the node is a RemoteNode: WITNESS; ASK under m-reach-class-meets (every input threw
//    at the callee's guard, as on 47bbd31611).
// --break: the mechanism broken (every part fails).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const NAMES = ['m-reach-class-meets'];
const arg = process.argv.find((a) => a.startsWith('--break'));
const BREAK = arg ? (arg === '--break' ? NAMES : arg.slice('--break='.length).split(',')) : [];
if (BREAK.length) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...BREAK].filter(Boolean).join(',');
const { ts } = await import('../common.mjs');
const S = await import('../exec/search.mjs');
const { meetTable } = S, has = typeof S.classPairOf === 'function' && typeof S.classMeetChanges === 'function'; // a lean without the rule fails part 1 by its checks, not by an import error
const classPairOf = has ? S.classPairOf : () => null, classMeetChanges = has ? S.classMeetChanges : () => [];

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'm-reach-class-'));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };

// 1. the site, the pair, the change
{
  const src = 'export function f(x: unknown, y: unknown) { if (x instanceof Date) return 1; return y === 2 ? 2 : 0; }\nexport function g(z: unknown) { return z instanceof Map; }';
  const sf = ts.createSourceFile('a.ts', src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const fEnd = src.indexOf('\nexport function g');
  const kinds = meetTable(sf, [[0, fEnd]]).map((e) => e.kind);
  ok(kinds.includes('class') && kinds.includes('compare') && kinds.filter((k) => k === 'class').length === 1, `meetTable: one class site in the span, none outside it (${JSON.stringify(kinds)})`);
  class Remote { }
  const handle = new Proxy(function fakeTarget() {}, { get: (t, p) => (p === '__isFake' ? true : p === '__fakePath' ? 'arg0.node' : undefined) });
  const pair = classPairOf(handle, Remote);
  ok(pair && pair.at === 'arg0.node' && pair.cls === 'Remote' && pair.a === undefined && Array.isArray(pair.bs) && pair.bs.length === 0, `classPairOf: a handle that is no Remote gives its path and the class (${JSON.stringify(pair)})`);
  ok(classPairOf({ a: 1 }, Remote) === null && classPairOf(handle, 'Remote') === null && classPairOf(new Remote(), Remote) === null, 'classPairOf: a plain object, a right that is no class, an object of the class: none');
  const ch = classMeetChanges(pair ? [pair, { a: 1, bs: [2] }] : []);
  ok(ch.length === 1 && ch[0].op === 'world-kind' && ch[0].at[0] === 'world' && ch[0].at[1] === 'arg0.node' && ch[0].value === 'proto:Remote', `classMeetChanges: one change, proto:Remote at the handle's path (${JSON.stringify(ch)})`);
}

// 2. the pair through lane B
{
  const d = path.join(here, 'pairs', 'world_class_meet'), out = path.join(tmp, 'world_class_meet.json');
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'typeOf', '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  let got = null; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* none */ }
  ok(got?.verdict === 'WITNESS', `pair world_class_meet typeOf: WITNESS (${got?.verdict ?? `exit ${r.status}: ${(r.stderr || '').slice(-200)}`}; ASK under m-reach-class-meets)`);
}

fs.rmSync(tmp, { recursive: true, force: true });
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`m-reach-class-meets: ${checks} checks, ${failed.length} failed${BREAK.length ? ` (--break ${BREAK.join(',')}: expected to fail)` : ''}`);
process.exit(failed.length ? 1 : 0);
