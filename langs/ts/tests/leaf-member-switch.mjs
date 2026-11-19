#!/usr/bin/env node
// The member switch of a tagged union (lane r3-leaf-values, design/leaf-member-switch.md). A union of records told apart
// by a tag (`{ kind: 'None' } | { kind: 'RefValue'; loc?: ... } | ...`): the input search may move a value to the option
// a tag literal of the unit names, one argument or every such argument at once, and walks a value that fits no option as
// the option its tag names. Part 1 reads the search's changes (exec/search.mjs changesOf) on a spec of react's tyEqual
// shape; part 2 runs lane B (exec/run.mjs) on a pair whose changed line needs two members no draw or alias holds.
// Run: node langs/ts/tests/leaf-member-switch.mjs   (LEAN_BREAK=leaf-member-switch: red)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { specOf } from '../exec/spec.mjs';
import { changesOf } from '../exec/search.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-member-switch-'));
let fail = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); if (!ok) fail++; };

// part 1: tyEqual's union (ValidateNoRefAccessInRender.ts 68-79), its guard `a.kind !== b.kind`, then `case 'RefValue'`
const tyFile = path.join(tmp, 'ty.ts');
fs.writeFileSync(tyFile, `type RefAccessType = { kind: 'None' } | { kind: 'Nullable' } | { kind: 'Guard'; refId: number } | RefAccessRefType;
type RefAccessRefType = { kind: 'Ref'; refId: number } | { kind: 'RefValue'; loc?: string; refId?: number } | { kind: 'Structure'; value: null | RefAccessRefType };
export function tyEqual(a: RefAccessType, b: RefAccessType): boolean {
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case 'RefValue': return a.loc == b.loc;
    default: return true;
  }
}
`);
const sp = specOf(tyFile, 'tyEqual', { project: false });
const lits = { strings: ['RefValue', 'None'], numbers: [], near: { strings: ['RefValue'], numbers: [], members: [] } };
const text = (c) => JSON.stringify([c.at, c.op, c.value, (c.also ?? []).map((x) => [x.at, x.value])]);
const has = (cs, pred) => cs.some(pred);
const kindOf = (v) => (v && typeof v === 'object' ? v.kind : undefined);
{
  const cs = changesOf([{ kind: 'None' }, { kind: 'Nullable' }], sp.params, sp.defs, lits);
  check('one argument moved to the RefValue member', has(cs, (c) => JSON.stringify(c.at) === '[0]' && c.op === 'set' && kindOf(c.value) === 'RefValue' && !c.also),
    cs.filter((c) => c.at.length === 1).map(text).join(' ; ') || 'no change of a whole argument');
  check('both arguments moved to RefValue at once', has(cs, (c) => JSON.stringify(c.at) === '[0]' && kindOf(c.value) === 'RefValue' && (c.also ?? []).some((x) => JSON.stringify(x.at) === '[1]' && kindOf(x.value) === 'RefValue')),
    cs.filter((c) => c.also).map(text).join(' ; ') || 'no joint change');
  const moved = cs.find((c) => JSON.stringify(c.at) === '[0]' && kindOf(c.value) === 'RefValue');
  check('a moved value fits its declared type', !!moved && moved.value.kind === 'RefValue' && Object.keys(moved.value).every((k) => ['kind', 'loc', 'refId', 'None'].includes(k)), moved ? JSON.stringify(moved.value) : 'none');
}
{
  // a Ref record whose refId is not a number fits no option: it is walked as the Ref option its tag names, so its tag is
  // never set to the first option's literal ("None")
  const cs = changesOf([{ kind: 'Ref', refId: 'x' }, { kind: 'Ref', refId: 1 }], sp.params, sp.defs, lits);
  const bad = cs.filter((c) => JSON.stringify(c.at) === '[0,"kind"]');
  check('a value that fits no option keeps its own option', bad.length === 0, bad.map(text).join(' ; ') || 'no change of its tag leaf');
}
// part 2: lane B on a pair whose changed line needs a to be H and b to be q7, two unions told apart by the same key
const T = 'type T =\n' + [...'ABCDEFGH'].map((c) => `  | { kind: '${c}'; v${c}: number }`).join('\n') + ';\n';
const U = 'type U =\n' + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `  | { kind: 'q${i}'; w${i}: string }`).join('\n') + ';\n';
const pair = (extra) => `${T}${U}export function pair2(a: T, b: U): number {\n  if (a.kind === 'H' && b.kind === 'q7') {\n    return a.vH + b.w7.length${extra};\n  }\n  return 0;\n}\n`;
fs.writeFileSync(path.join(tmp, 'parent.ts'), pair('')); fs.writeFileSync(path.join(tmp, 'candidate.ts'), pair(' + 1'));
const out = path.join(tmp, 'run.json');
const r = spawnSync(process.execPath, [path.join(lean, 'exec/run.mjs'), '--parent', path.join(tmp, 'parent.ts'), '--candidate', path.join(tmp, 'candidate.ts'), '--unit', 'pair2', '--n', '30', '--no-project', '--out', out], { cwd: lean, env: process.env, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 600000 });
fs.writeFileSync(path.join(tmp, 'run.log'), `${r.stdout}\n${r.stderr}`);
let res = {}; try { res = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (e) { res = { error: String(e.message) }; }
const st = res.bound?.search?.statements ?? {};
check('lane B reaches the changed line of both sides', r.status === 0 && st.reached === 2 && st.targets === 2, `exit ${r.status}, verdict ${res.verdict ?? res.error}, changed statements ${st.reached}/${st.targets} (by draws ${st.reachedByDraws}), stop ${res.bound?.search?.stop}`);
check('and finds the difference', res.verdict === 'WITNESS', `verdict ${res.verdict}`);
if (fail) console.log(`kept for reading: ${tmp}`); else fs.rmSync(tmp, { recursive: true, force: true });
console.log(fail ? `leaf-member-switch: ${fail} check(s) failed` : 'leaf-member-switch: every check passes');
process.exit(fail ? 1 : 0);
