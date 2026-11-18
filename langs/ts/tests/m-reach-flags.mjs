// Lane m-reach (design/m-reach-flags.md): a module flag that starts false is state the program's start-up sets.
// 1. stateCellsOf: an exported `let` that starts absent or `false` and that a function of its module assigns; one that
//    starts at another value, a `const`, one no function assigns, one not exported: none. Under the break, `false` is out.
// 2. The pair through exec/run.mjs (lane B, --n 30, seed 1): world_false_flag's `publish` runs past `if (!liveMode)` only
//    when the start-up raised the flag: WITNESS; PASS-bounded under m-reach-false-state (every input returned at the
//    guard, as on 47bbd31611).
// --break: the mechanism broken (both parts fail).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const NAMES = ['m-reach-false-state'];
const arg = process.argv.find((a) => a.startsWith('--break'));
const BREAK = arg ? (arg === '--break' ? NAMES : arg.slice('--break='.length).split(',')) : [];
if (BREAK.length) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...BREAK].filter(Boolean).join(',');
const { ts } = await import('../common.mjs');
const { stateCellsOf } = await import('../exec/run.mjs');

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'm-reach-flags-'));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const cells = (src) => stateCellsOf(ts.createSourceFile('a.ts', src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)).sort();

// 1. stateCellsOf
{
  const src = [
    'export let current: object | null = null;',
    'export let started = false;',
    'export let count = 0;',
    'export let label = "";',
    'export let never = false;',
    'export const fixed = false;',
    'let hidden = false;',
    'export let on = false, off = true;',
    'export function start(): void { started = true; current = {}; count++; label = "x"; hidden = true; on = true; off = false; }',
  ].join('\n');
  const got = cells(src);
  const want = ['current', 'on', 'started'];
  ok(JSON.stringify(got) === JSON.stringify(want), `stateCellsOf: exported lets a function assigns that start absent or false; other starts, a const, a module-private let and one never assigned left out (${JSON.stringify(got)})`);
}

// 2. the pair through lane B
{
  const d = path.join(here, 'pairs', 'world_false_flag'), out = path.join(tmp, 'world_false_flag.json');
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'publish', '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  let got = null; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* none */ }
  ok(got?.verdict === 'WITNESS', `pair world_false_flag publish: WITNESS (${got?.verdict ?? `exit ${r.status}: ${(r.stderr || '').slice(-200)}`}; PASS-bounded under m-reach-false-state)`);
}

fs.rmSync(tmp, { recursive: true, force: true });
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`m-reach-flags: ${checks} checks, ${failed.length} failed${BREAK.length ? ` (--break ${BREAK.join(',')}: expected to fail)` : ''}`);
process.exit(failed.length ? 1 : 0);
