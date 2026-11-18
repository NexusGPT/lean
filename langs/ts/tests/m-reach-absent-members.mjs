// Lane m-reach (design/m-reach-absent-members.md): a member a compare or a switch reads, absent from the drawn object.
// 1. meetTable: the receiver of `o.k === X` and of `switch (o.k)` is a `held` site (named `k`), as an argument's `o.k` is;
//    an optional chain `o?.k` and a computed read are none. Under the break: none.
// 2. The pair through exec/run.mjs (lane B, --n 30, seed 1): world_absent_member's `visit` hands its node to a callee of
//    another file that compares `n.kind` with a module constant; the node's declared type has no `kind`: WITNESS;
//    PASS-bounded under m-reach-absent-members (every input returned at the guard, as on 47bbd31611).
// --break: the mechanism broken (every part fails).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const NAMES = ['m-reach-absent-members'];
const arg = process.argv.find((a) => a.startsWith('--break'));
const BREAK = arg ? (arg === '--break' ? NAMES : arg.slice('--break='.length).split(',')) : [];
if (BREAK.length) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...BREAK].filter(Boolean).join(',');
const { ts } = await import('../common.mjs');
const { meetTable } = await import('../exec/search.mjs');

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'm-reach-absent-'));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };

// 1. the held sites
{
  const src = [
    'export function f(a: any, b: any, c: any, d: any) {',
    '  if (a.kind === 3) return 1;',
    '  switch (b.tag) { case 1: return 2; }',
    '  if (c?.mode === "x") return 3;',
    '  if (d["k"] === 1) return 4;',
    '  return 0;',
    '}',
  ].join('\n');
  const sf = ts.createSourceFile('a.ts', src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const held = meetTable(sf, [[0, src.length]]).filter((e) => e.kind === 'held').map((e) => e.name).sort();
  ok(JSON.stringify(held) === JSON.stringify(['kind', 'tag']), `meetTable: a compare's and a switch's member reads hold their receivers; an optional chain and a computed read none (${JSON.stringify(held)})`);
}

// 2. the pair through lane B
{
  const d = path.join(here, 'pairs', 'world_absent_member'), out = path.join(tmp, 'world_absent_member.json');
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'visit', '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  let got = null; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* none */ }
  ok(got?.verdict === 'WITNESS', `pair world_absent_member visit: WITNESS (${got?.verdict ?? `exit ${r.status}: ${(r.stderr || '').slice(-200)}`}; PASS-bounded under m-reach-absent-members)`);
}

fs.rmSync(tmp, { recursive: true, force: true });
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`m-reach-absent-members: ${checks} checks, ${failed.length} failed${BREAK.length ? ` (--break ${BREAK.join(',')}: expected to fail)` : ''}`);
process.exit(failed.length ? 1 : 0);
