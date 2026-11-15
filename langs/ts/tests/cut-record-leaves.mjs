// Lane d-hard-cause (design/cut-record-leaves.md): plain data past the type-reading bound keeps its leaves. A record
// nested deeper than the bound (a list's element five records down) is read as a record of its primitive and literal
// members, the discriminant a guard compares (`u.kind === 'workflow'`) among them, never further; a record with a
// method stays lean's stand-in, as before.
// --break: LEAN_BREAK=cut-record-leaves: the element past the bound is lean's opaque stand-in, and the search's drawn
// element of the list holds `{}` where the record's fields were
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`cut-record-leaves: FAIL ${m}`); process.exit(1); } checks++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cut-leaves-'));
fs.writeFileSync(path.join(dir, 'unit.ts'), `export interface Use { id: string; kind: 'workflow' | 'agent'; note?: string }
export interface Svc { id: string; run(): number }
export interface Plan { a: { b: { c: { d: { uses: Use[]; svcs: Svc[] } } } } }
export function count(plan: Plan): number {
  return plan.a.b.c.d.uses.filter((u) => u.kind === 'workflow').length + plan.a.b.c.d.svcs.length;
}
`);
const probe = `import { specOf } from ${JSON.stringify(path.join(here, '..', 'exec', 'spec.mjs'))};
import { elementDraw } from ${JSON.stringify(path.join(here, '..', 'exec', 'gen.mjs'))};
const s = specOf(${JSON.stringify(path.join(dir, 'unit.ts'))}, 'count', { project: false }), defs = s.defs ?? {};
const res = (x) => (x && x.kind === 'ref' ? res(defs[x.key]) : x);
let t = res(s.params[0].spec);
for (const k of ['a', 'b', 'c', 'd']) t = res(t?.fields?.[k]?.spec);
const uses = res(t?.fields?.uses?.spec), use = res(uses?.of), svc = res(res(t?.fields?.svcs?.spec)?.of);
console.log(JSON.stringify({ uses: uses?.kind, use: use?.kind, kind: use?.fields?.kind?.spec, note: use?.fields?.note?.spec?.kind, svc: svc?.kind, draw: elementDraw(uses?.of, defs, 7)?.value ?? null }));`;
const read = (extra) => {
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', ['--input-type=module', '-e', probe], { env, encoding: 'utf8', timeout: 120000 });
  try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { error: (r.stderr || r.stdout || '').slice(-300) }; }
};
const on = read(BREAK ? 'cut-record-leaves' : null);
ok(on.uses === 'array' && on.use === 'record' && JSON.stringify(on.kind?.values) === '["workflow","agent"]', `the element past the bound is a record holding its literal discriminant (${JSON.stringify(on)})`);
ok(on.note === 'union', `an optional primitive member stays a primitive or absent (${JSON.stringify(on)})`);
ok(['workflow', 'agent'].includes(on.draw?.kind) && typeof on.draw?.id === 'string', `the search's drawn element holds the record's leaves (${JSON.stringify(on.draw)})`);
ok(on.svc === 'opaque', `a record with a method past the bound stays lean's stand-in (${JSON.stringify(on)})`);
const off = read('cut-record-leaves');
ok(off.use !== 'record', `with the mechanism off the element past the bound is the opaque stand-in (${JSON.stringify(off)})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`cut-record-leaves: ${checks} checks pass`);
