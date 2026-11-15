// Lane d-hard-cause (design/union-not-a-level.md): a union is no level of structure. A parameter whose records nest
// behind optional fields (`input?: { request?: { requirements?: Req[] } }`) is read to the depth of its records, not to
// the depth of its records plus one for each `| undefined`: the list's element is a record the draws and the search's
// own element draws (gen.mjs elementDraw) fill with its fields. Run with cut-record-leaves off, so the reading past the
// bound does not stand in for it.
// --break: LEAN_BREAK=union-not-a-level: the element sits past the bound and is read as lean's opaque stand-in
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`union-not-a-level: FAIL ${m}`); process.exit(1); } checks++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'union-level-'));
fs.writeFileSync(path.join(dir, 'unit.ts'), `export interface Use { id: string; kind: 'workflow' | 'agent' }
export interface Req { id: string; usedBy: Use[] }
export interface Plan { input?: { request?: { requirements?: Req[] } } }
export function count(plan: Plan): number {
  let n = 0;
  for (const r of plan.input?.request?.requirements ?? []) n += r.usedBy.filter((u) => u.kind === 'workflow').length;
  return n;
}
`);
// the element of `requirements` as the spec reads it, and the element the search draws for an empty list of it
const probe = `import { specOf } from ${JSON.stringify(path.join(here, '..', 'exec', 'spec.mjs'))};
import { elementDraw } from ${JSON.stringify(path.join(here, '..', 'exec', 'gen.mjs'))};
const s = specOf(${JSON.stringify(path.join(dir, 'unit.ts'))}, 'count', { project: false }), defs = s.defs ?? {};
const res = (x) => (x && x.kind === 'ref' ? res(defs[x.key]) : x);
const strip = (x) => { x = res(x); return x?.kind === 'union' ? res(x.options.find((o) => !['undefined', 'null'].includes(res(o)?.kind))) : x; };
let t = strip(s.params[0].spec);
for (const k of ['input', 'request', 'requirements']) t = strip(t?.fields?.[k]?.spec);
const req = strip(t?.of);
console.log(JSON.stringify({ req: req?.kind, usedBy: strip(req?.fields?.usedBy?.spec)?.kind, draw: elementDraw(t?.of, defs, 7)?.value ?? null }));`;
const read = (extra) => {
  const env = { ...process.env, LEAN_BREAK: ['cut-record-leaves', process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', ['--input-type=module', '-e', probe], { env, encoding: 'utf8', timeout: 120000 });
  try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { error: (r.stderr || r.stdout || '').slice(-300) }; }
};
const on = read(BREAK ? 'union-not-a-level' : null);
ok(on.req === 'record' && on.usedBy === 'array', `the element of the optional list behind two optional records is a record with its list field (${JSON.stringify(on)})`);
ok(Array.isArray(on.draw?.usedBy), `the search's drawn element holds a list where the type declares one (${JSON.stringify(on.draw)})`);
const off = read('union-not-a-level');
ok(off.req !== 'record' || off.usedBy !== 'array', `with the mechanism off the element is read past the bound (${JSON.stringify(off)})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`union-not-a-level: ${checks} checks pass`);
