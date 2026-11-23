#!/usr/bin/env node
// tests/declared-shape-fence.mjs (m-hard-ask, the lead's word of 23 Nov on item 3: the declared shape for stand-ins and
// draws): a guard that pins today's behaviour, so that a later build which fills a member by its declared type cannot
// hide a real defect. Six stand-ins through check.mjs; parent and candidate differ only after the member read.
//   1. THE FENCE: the unit builds records, drops a field in a later step, casts the result to the declared type and reads
//      the dropped field. It must still throw on every input: the row stays one the checker reads as open (PASS-bounded
//      whose changed line no input completed: "no input completes line N ... every input threw before it"), never
//      WITNESS. A value the unit built itself is never filled.
//   2 to 6. THE MIRRORS: the same kind of read on a value lean supplies, declared non-null: a constructor parameter's
//      field, a declared field left unassigned, an imported call's answer under a local annotation, a drawn argument's
//      nested member, a Map field's value. Each is filled by its declared shape today: WITNESS.
// No LEAN_BREAK name: the test pins behaviour, it covers no new mechanism. `node tests/declared-shape-fence.mjs` passes.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const env = { ...process.env, LEAN_NET: 'deny' };
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'declared-shape-fence-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const run = (name, unit, parent) => {
  const p = path.join(tmp, `${name}.parent.ts`), c = path.join(tmp, `${name}.candidate.ts`), out = path.join(tmp, `${name}.json`);
  fs.writeFileSync(p, parent); fs.writeFileSync(c, parent.replace(' : 2;', ' : 3;'));
  spawnSync(process.execPath, [path.join(ts, 'check.mjs'), '--parent', p, '--candidate', c, '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--out', out], { env, encoding: 'utf8', cwd: tmp });
  let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
  return { verdict: d?.verdict ?? null, reason: String(d?.reason ?? '') };
};
const said = (x) => `${x.verdict} | ${x.reason.slice(0, 160)}`;
{ const x = run('fence-built', 'f', [
    'export interface Attrs { uv?: number }',
    'export interface Rec { mesh: number; original: { attributes: Attrs } }',
    'export function f(n: number): number {',
    '  const records: Rec[] = [{ mesh: n, original: { attributes: { uv: n } } }];',
    '  const meshes: Rec[] = records.map((r) => ({ mesh: r.mesh }) as Rec);',
    '  const r = meshes[0];',
    '  return r.original.attributes.uv ? 1 : 2;',
    '}', ''].join('\n'));
  check(x.verdict !== 'WITNESS' && /no input completes line 7 /.test(x.reason) && /every input threw before it/.test(x.reason) && /reading 'attributes'/.test(x.reason), `1. a field the unit dropped from a value it built, then read: still throws, the row open: ${said(x)}`); }
const mirrors = [
  ['ctor-field', 'C.f', 'export interface Shape { borderRadius: number }\nexport interface Theme { shape: Shape }\nexport class C { constructor(private theme: Theme) {} f(n: number): number { return this.theme.shape.borderRadius > n ? 1 : 2; } }\n'],
  ['declared-field', 'C.f', 'export interface Db { selectFrom(t: string): number }\nexport class C { private db!: Db; f(n: number): number { return this.db.selectFrom("t") > n ? 1 : 2; } }\n'],
  ['import-annotated', 'f', 'import { useTheme } from "some-ui";\nexport interface Shape { borderRadius: number }\nexport interface Theme { shape: Shape }\nexport function f(n: number): number { const theme: Theme = useTheme(); return theme.shape.borderRadius > n ? 1 : 2; }\n'],
  ['arg-nested', 'f', 'export interface Shape { borderRadius: number }\nexport interface Theme { shape: Shape }\nexport function f(t: Theme, n: number): number { return t.shape.borderRadius > n ? 1 : 2; }\n'],
  ['map-value', 'C.f', 'export interface Cfg { target: string }\nexport interface Sess { config: Cfg }\nexport class C { private sessions = new Map<string, Sess>(); f(id: string): number { return this.sessions.get(id)?.config.target === "x" ? 1 : 2; } }\n'],
];
mirrors.forEach(([name, unit, src], i) => { const x = run(name, unit, src); check(x.verdict === 'WITNESS', `${i + 2}. a value lean supplies, declared non-null (${name}): filled, the change decided: ${said(x)}`); });
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `declared-shape-fence: ${bad} of ${n} check(s) failed` : `declared-shape-fence: ${n} checks pass`);
process.exit(bad ? 1 : 0);
