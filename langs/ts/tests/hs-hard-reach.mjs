// Lane hs-hard-reach (design/hs-hard-reach.md): a class's state cell, a static field the program fills, is the world's.
// 1. staticCellsOf: the static fields of a top-level class that start absent or `false`, not readonly, and that a
//    function of the module assigns (`C.f = …`, `C.f ??= …`, `this.f = …` in the class's own static code); a field never
//    assigned, a readonly one, one starting at another value, an instance field: none.
// 2. The pair through exec/run.mjs (lane B, --n 30, seed 1): world_static_state's `sync` reads a singleton's instance
//    and its start-up flag through `Session.current()`: WITNESS; ASK under hs-hard-reach-static-state (every input threw
//    at the getter, as on 205ddd662f).
// --break: the mechanism broken (part 2 fails).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const NAMES = ['hs-hard-reach-static-state'];
const arg = process.argv.find((a) => a.startsWith('--break'));
const BREAK = arg ? (arg === '--break' ? NAMES : arg.slice('--break='.length).split(',')) : [];
if (BREAK.length) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...BREAK].filter(Boolean).join(',');
const { ts } = await import('../common.mjs');
const { staticCellsOf } = await import('../exec/run.mjs');

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-hard-reach-'));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const sfOf = (src, name = 'a.ts') => ts.createSourceFile(name, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
const cells = (src) => staticCellsOf(sfOf(src)).map((c) => `${c.cls}.${c.field}`).sort();

// 1. staticCellsOf
{
  const src = [
    'export class A {',
    '  private static instance: A | null = null;',
    '  static started = false;',
    '  static cache: Map<string, number> | undefined;',
    '  static readonly fixed: A | null = null;',
    '  static never: A | null = null;',
    '  static count = 0;',
    '  static made = false;',
    '  token: string | null = null;',
    '  static get(): A { if (!A.instance) A.instance = new A(); return A.instance; }',
    '  static start(): void { this.started = true; A.cache ??= new Map(); A.count++; }',
    '  static mark(): void { this.made = true; }',
    '}',
    'class B { static current: B | null = null; }',
    'export function enter(b: B): void { B.current = b; }',
    'A.never = null;',
  ].join('\n');
  const got = cells(src);
  ok(JSON.stringify(got) === JSON.stringify(['A.cache', 'A.instance', 'A.made', 'A.started', 'B.current']), `staticCellsOf: absent, null and false statics a function assigns, readonly, top-level-only and non-empty starts left out (${JSON.stringify(got)})`);
  ok(cells('export class C { static x: number | null = null; x = 1; set(): void { this.x = 2; } }').length === 0, 'staticCellsOf: an instance method\'s `this.x` is no write of the static field');
  ok(cells('export function f() { class D { static i: D | null = null; static g() { D.i = new D(); } } return D; }').length === 0, 'staticCellsOf: a class below the top level is not read');
}

// 2. the pair through lane B
{
  const d = path.join(here, 'pairs', 'world_static_state'), out = path.join(tmp, 'world_static_state.json');
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'sync', '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  let got = null; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* none */ }
  ok(got?.verdict === 'WITNESS', `pair world_static_state sync: WITNESS (${got?.verdict ?? `exit ${r.status}: ${(r.stderr || '').slice(-200)}`}; ASK under hs-hard-reach-static-state)`);
}

fs.rmSync(tmp, { recursive: true, force: true });
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`hs-hard-reach: ${checks} checks, ${failed.length} failed${BREAK.length ? ` (--break ${BREAK.join(',')}: expected to fail)` : ''}`);
process.exit(failed.length ? 1 : 0);
