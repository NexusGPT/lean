#!/usr/bin/env node
// (design/absent-bounds.md) THE ABSENT SIDE OF AN ORDER COMPARE.
// 1. boundaryPairsOf: one side undefined, the other a finite number N: one pair, the absent side met by N, N - 1, N + 1;
//    two numbers as before; nothing for null, a text, NaN, or two absent sides.
// 2. meetTable: the receiver of a member an order compare reads is a `held` site, as an equality's is; an optional
//    chain none.
// 3. The pair through exec/run.mjs (lane B, --n 30, seed 1): world_absent_order's `visit` hands its node to a callee of
//    another file that compares `n.depth` with a module constant by `>`; the node's declared type has no `depth`:
//    WITNESS; PASS-bounded under absent-bounds (every input returns at the guard).
//   node tests/absent-bounds.mjs            green
//   node tests/absent-bounds.mjs --break    LEAN_BREAK=absent-bounds (red)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'absent-bounds'].filter(Boolean).join(',');
const { ts } = await import('../common.mjs');
const { meetTable, boundaryPairsOf } = await import('../exec/search.mjs');
const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'absent-bounds-'));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const one = (p, bs) => p.length === 1 && Object.hasOwn(p[0], 'a') && p[0].a === undefined && p[0].bound === true && JSON.stringify(p[0].bs) === JSON.stringify(bs);

// 1. the pair of an absent side
ok(one(boundaryPairsOf(undefined, 0, []), [0, -1, 1]), `an absent left side against 0 is met by 0, -1, 1 (${JSON.stringify(boundaryPairsOf(undefined, 0, []))})`);
ok(one(boundaryPairsOf(4, undefined, []), [4, 3, 5]), `an absent right side against 4 is met by 4, 3, 5 (${JSON.stringify(boundaryPairsOf(4, undefined, []))})`);
ok([[undefined, undefined], [undefined, 'x'], [undefined, NaN], [null, 3], [undefined, null]].every(([l, r]) => boundaryPairsOf(l, r, []).length === 0), 'two absent sides, a text, NaN and null make no pair');
ok(JSON.stringify(boundaryPairsOf(5, 3, [{ v: 5, sign: 1 }])) === JSON.stringify([{ a: 5, bs: [3, 2, 4], bound: true }]), `two numbers give the operand's boundary as before (${JSON.stringify(boundaryPairsOf(5, 3, [{ v: 5, sign: 1 }]))})`);

// 2. the held sites
{
  const src = [
    'export function f(a: any, b: any, c: any, d: any, e: any) {',
    '  if (a.depth > 3) return 1;',
    '  if (b.size <= 2) return 2;',
    '  if (3 < c.rank) return 3;',
    '  if (d?.level > 1) return 4;',
    '  if (e.kind === 7) return 5;',
    '  return 0;',
    '}',
  ].join('\n');
  const sf = ts.createSourceFile('a.ts', src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const held = meetTable(sf, [[0, src.length]]).filter((x) => x.kind === 'held').map((x) => x.name).sort();
  ok(JSON.stringify(held) === JSON.stringify(['depth', 'kind', 'rank', 'size']), `meetTable: an order compare's member reads hold their receivers on either side, as an equality's; an optional chain none (${JSON.stringify(held)})`);
}

// 3. the pair through lane B
{
  const d = path.join(here, 'pairs', 'world_absent_order'), out = path.join(tmp, 'world_absent_order.json');
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'visit', '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  let got = null; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* none */ }
  ok(got?.verdict === 'WITNESS', `pair world_absent_order visit: WITNESS (${got?.verdict ?? `exit ${r.status}: ${(r.stderr || '').slice(-200)}`}; PASS-bounded under absent-bounds)`);
}

fs.rmSync(tmp, { recursive: true, force: true });
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`absent-bounds: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break absent-bounds: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
