#!/usr/bin/env node
// tests/vocab-bounded.mjs (m-hard-ask, design/vocab-bounded.md, the lead's three cases of 23 Nov): when the theorem refuses
// only because the two sides' vocabulary differs, lane B's rung stands only where the unit's inputs take the same shapes on
// both sides. Five stand-ins through check.mjs, counted:
//   1. an input shape gains a member (case 1): ASK, as before (the added member was never drawn)
//   2. an input shape loses a member (case 2): ASK
//   3. a new callee with the same results (case 3): PASS-bounded, the reason naming the inputs compared and the proof's refusal
//   4. a new callee whose results differ: WITNESS, as ever
//   5. a signature change: ASK
//   6. a callee that differs where the draws do not reach (an opaque block calls a function that differs): ASK, as before
// `node tests/vocab-bounded.mjs` passes; `--break` (LEAN_BREAK=vocab-bounded) must fail at 3.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const BREAK = process.argv.includes('--break');
const env = { ...process.env, LEAN_NET: 'deny', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'vocab-bounded' : null].filter(Boolean).join(',') };
if (!env.LEAN_BREAK) delete env.LEAN_BREAK;
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'vocab-bounded-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const run = (name, parent, candidate) => {
  const p = path.join(tmp, `${name}.parent.ts`), c = path.join(tmp, `${name}.candidate.ts`), out = path.join(tmp, `${name}.json`);
  fs.writeFileSync(p, parent); fs.writeFileSync(c, candidate);
  spawnSync(process.execPath, [path.join(ts, 'check.mjs'), '--parent', p, '--candidate', c, '--unit', 'f', '--n', '30', '--seed', '1', '--no-project', '--out', out], { env, encoding: 'utf8', cwd: tmp });
  let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
  return { verdict: d?.verdict ?? null, reason: String(d?.reason ?? ''), a: d?.certificate?.lanes?.A?.verdict ?? null, detail: String(d?.certificate?.lanes?.A?.detail ?? '') };
};
const said = (x) => `${x.verdict} | lane A ${x.a}: ${x.detail.slice(0, 90)} | ${x.reason.slice(0, 120)}`;
{ const x = run('added', 'export interface Opt { a: number }\nexport function f(o: Opt): number { return o.a + 1; }\n', 'export interface Opt { a: number; b?: string }\nexport function f(o: Opt): number { return 1 + o.a; }\n');
  check(x.verdict === 'ASK' && /refused/.test(x.detail), `1. an input shape gains a member: ${said(x)}`); }
{ const x = run('removed', 'export interface Opt { a: number; c: string }\nexport function f(o: Opt): number { return o.a + 1; }\n', 'export interface Opt { a: number }\nexport function f(o: Opt): number { return 1 + o.a; }\n');
  check(x.verdict === 'ASK', `2. an input shape loses a member: ${said(x)}`); }
{ const x = run('callee', 'export function f(n: number): number { return n + 1; }\n', 'function inc(x: number): number { return x + 1; }\nexport function f(n: number): number { return inc(n); }\n');
  check(x.verdict === 'PASS-bounded' && /same on the \d+ input\(s\) drawn, each given alike to both sides/.test(x.reason) && /the proof refused: theorem: refused: scope lists/.test(x.reason), `3. a new callee, the same results: ${said(x)}`); }
{ const x = run('callee-differs', 'export function f(n: number): number { return n + 1; }\n', 'function inc(x: number): number { return x + 2; }\nexport function f(n: number): number { return inc(n); }\n');
  check(x.verdict === 'WITNESS', `4. a new callee whose results differ: ${said(x)}`); }
{ const x = run('signature', 'export function f(n: number): number { return n + 1; }\n', 'export function f(n: number, k?: number): number { return n + 1; }\n');
  check(x.verdict === 'ASK', `5. a signature change: ${said(x)}`); }
{ const x = run('callee-differs-rare', 'function weight(x: number): number { return (x * 7919) % 104729 === 3 ? 2 : 1; }\nexport function f(x: number): number { const o2: Record<string, number> = { a: x, b: 1 }; let k = ""; let n = 0; for (k in o2) n += weight(x); return n + k.length; }\n', 'function weight(x: number): number { return (x * 7919) % 104729 === 3 ? 3 : 1; }\nexport function f(x: number): number { const o2: Record<string, number> = { a: x, b: 1 }; let k = ""; let n = 0; for (k in o2) n += weight(x); return n + k.length; }\n');
  check(x.verdict === 'ASK', `6. a callee that differs on a rare input (not vocabulary): ASK, as before: ${said(x)}`); }
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `vocab-bounded: ${bad} of ${n} check(s) failed` : `vocab-bounded: ${n} checks pass`);
process.exit(bad ? 1 : 0);
