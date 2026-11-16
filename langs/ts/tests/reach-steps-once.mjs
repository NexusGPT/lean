#!/usr/bin/env node
// (lane m-speed, design/reach-steps-once.md) a closure applies each owner's steps without the ones that cannot change it (a
// step identical to an earlier one of the same list; a `carriedAt` step once every class is carried; an override scan of a
// member the close already scanned), and reads its switches once: every reach is the same, its order included, with
// fewer steps applied. `node tests/reach-steps-once.mjs` passes; `--break` (LEAN_BREAK=reach-steps-once on the
// mechanism's side too: every step applied, as before) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { ts } from '../common.mjs';
import { makeReach } from '../reach.mjs';
const BREAK = process.argv.includes('--break');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reach-steps-once-'));
// a file whose untyped values carry every class (`any`), with a base class, overrides in subclasses, and members that
// name the same members and classes many times over
const file = path.join(dir, 'shapes.ts');
fs.writeFileSync(file, [
  'export class Node { value: any; constructor(v: any) { this.value = v; } build(x: any): any { return this.setup(x) ?? this.update(x); } setup(x: any): any { return x; } update(x: any): any { return this.setup(x); } }',
  'export class Add extends Node { setup(x: any): any { return new Mul(x).build(x) ?? this.update(x) ?? this.update(x); } update(x: any): any { return this.setup(x) ?? super.update(x); } }',
  'export class Mul extends Node { setup(x: any): any { return new Add(x).build(x) ?? this.update(x) ?? this.setup(x); } }',
  'export class Div extends Add { update(x: any): any { return new Node(x).build(this.value) ?? helper(x) ?? helper(this.value); } }',
  'export function helper(v: any): any { const n = new Div(v); return n.build(v) ?? n.update(v) ?? n.setup(v) ?? make(v); }',
  'export const make = (v: any): any => [new Add(v), new Mul(v), new Div(v)].map((n) => n.build(v));',
  'export function top(v: any): any { return helper(v) ?? make(v) ?? new Node(v).build(v) ?? new Div(v).update(v); }',
].join('\n') + '\n');
const program = ts.createProgram([file], { strict: false, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext });
const checker = program.getTypeChecker(), sf = program.getSourceFile(file);
const roots = []; for (const st of sf.statements) { roots.push(st); if (ts.isClassDeclaration(st)) for (const m of st.members) roots.push(m); }
const base = String(process.env.LEAN_BREAK ?? '').split(',').filter((x) => x && x !== 'reach-steps-once');
const side = (names) => {
  const was = process.env.LEAN_BREAK; process.env.LEAN_BREAK = [...base, ...names].join(',');
  try {
    const r = makeReach(checker, sf);
    const out = roots.map((n) => { const o = r.owners(n); return JSON.stringify([o ? o.map((x) => x.pos) : null, (r.ownOwners(n) ?? []).map((x) => x.pos), r.keyText(n), r.reachesFile(n), r(n).classes, r(n).code]); });
    return { out, steps: r.stepsApplied() };
  } finally { if (was === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = was; }
};
const on = side(BREAK ? ['reach-steps-once'] : []), off = side(['reach-steps-once']);
ok(roots.length >= 12, `the file gives ${roots.length} roots (statements and members)`);
const differ = roots.filter((_, i) => on.out[i] !== off.out[i]).length;
ok(differ === 0, `every root's reach (owners in order, own owners, key text, whether it reaches the file, classes, code) is the one every step gives: ${differ} of ${roots.length} differ`);
ok(on.steps < off.steps, `the closes applied fewer steps: ${on.steps} against ${off.steps} with every step applied`);
// with the w9dy2 switch off too (each owner walked again), the closure is the old one on both sides
const w9on = side(BREAK ? ['reach-steps-once', 'w9dy2-reach-steps'] : ['w9dy2-reach-steps']), w9off = side(['reach-steps-once', 'w9dy2-reach-steps']);
ok(roots.every((_, i) => w9on.out[i] === w9off.out[i] && w9on.out[i] === off.out[i]), 'under LEAN_BREAK=w9dy2-reach-steps both sides give the same reaches, and the ones every step gives');
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`reach-steps-once: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`reach-steps-once: ${checks} checks pass`);
