// The lead (design/every-cause.md): a difference names every changed block that causes it, and a statement that holds a
// changed line is changed.
// 1. pair span: two blocks move the returned array; the second sits on the third line of the return. The site's block is
//    the return's own (by site), the earlier block is in where.causes, both are witnessed blocks of the record.
// 2. pair inert: a renamed local (a block that changes nothing) is no cause.
// --break: LEAN_BREAK=site-span,every-cause: one block per difference, the first the input ran, no causes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'site-span', 'every-cause'].filter(Boolean).join(',');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'every-cause-'));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`every-cause: FAIL ${m}`); process.exit(1); } checks++; };
const run = (name, parent, candidate, unit) => {
  const d = path.join(tmp, name); fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, 'parent.ts'), parent); fs.writeFileSync(path.join(d, 'candidate.ts'), candidate);
  const out = path.join(d, 'out.json');
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`run.mjs: exit ${r.status}: ${(r.stderr || '').slice(-400)}`);
  return JSON.parse(fs.readFileSync(out, 'utf8'));
};
const at = (h) => h?.lines?.candidate?.[0] ?? null;
{
  const P = ['export function span(a: number, b: number): number[] {', '  const lo = a - b;', '  const hi = a + b;', '  return [', '    lo,', '    hi,', '  ];', '}', ''].join('\n');
  const C = ['export function span(a: number, b: number): number[] {', '  const lo = a - b - 1;', '  const hi = a + b;', '  return [', '    lo,', '    hi + 1,', '  ];', '}', ''].join('\n');
  const r = run('span', P, C, 'span'), w = (r.witnesses ?? [])[0];
  ok(r.verdict === 'WITNESS' && w, `span: a witness (${r.verdict})`);
  ok(at(w.where.hunk) === 6 && w.where.hunk.by === 'site', `span: the return holds a changed line, so its block is the site's (${JSON.stringify(w.where.hunk)})`);
  ok((w.where.causes ?? []).some((c) => at(c) === 2), `span: the earlier block also causes the difference and is named (${JSON.stringify(w.where.causes)})`);
  ok((r.bound?.hunks ?? []).length === 2 && r.bound.hunks.every((h) => h.verdict === 'witness'), `span: both blocks are witnessed in the record (${JSON.stringify((r.bound?.hunks ?? []).map((h) => [at(h), h.verdict]))})`);
}
{
  const P = ['export function area(w: number, h: number): number {', '  const side = w;', '  const out = side * h;', '  return out;', '}', ''].join('\n');
  const C = ['export function area(w: number, h: number): number {', '  const edge = w;', '  const out = edge * h + 1;', '  return out;', '}', ''].join('\n');
  const r = run('inert', P, C, 'area'), w = (r.witnesses ?? [])[0];
  ok(r.verdict === 'WITNESS' && w, `inert: a witness (${r.verdict})`);
  ok(!(w.where.causes ?? []).length || (r.bound?.hunks ?? []).length === 1, `inert: one block (a rename and a change on adjacent lines are one block) or no second cause (${JSON.stringify([w.where.hunk, w.where.causes])})`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`every-cause: ${checks} checks pass`);
