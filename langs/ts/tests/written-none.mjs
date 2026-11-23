// (lane m-hard-survivors-written-kills, design/written-kills.md) the row says why nothing was killed: lean's test of a new
// unit (check.mjs, the unit alone), its record's mutants.none:
//   nosite:    `return x` of an object parameter: nothing can be planted: none "no site", planted 0
//   survived:  `await Promise.resolve();` alone: the one change planted (the statement dropped) changes nothing the text
//              sees: none "survived", confirmed 0
//   confirmed: `return store.read(id)`: planted and confirmed: no none
// --break: LEAN_BREAK=written-none: no none on any record (exit 0 when none).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), L = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-written-none-'));
const put = (n, t) => { const p = path.join(dir, n); fs.writeFileSync(p, t); return p; };
const nosite = put('same.ts', 'export interface Item { id: string; size: number }\nexport function same(x: Item): Item {\n  return x;\n}\n');
const survived = put('wait.ts', 'export async function settle(): Promise<void> {\n  await Promise.resolve();\n}\n');
const confirmed = put('delegate.ts', 'export interface Item { id: string; size: number }\nexport interface Store { read(id: string): Item }\nexport function load(store: Store, id: string): Item {\n  return store.read(id);\n}\n');
const record = (tag, f, u) => {
  const out = path.join(dir, `${tag}.json`);
  spawnSync(process.execPath, [path.join(L, 'check.mjs'), '--candidate', f, '--unit', u, '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env: { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'written-none' : null].filter(Boolean).join(',') }, encoding: 'utf8', timeout: 600000 });
  const find = (x) => { if (x && typeof x === 'object') { if (x.kind === 'new:proposed-test') return x; for (const v of Object.values(x)) { const r = find(v); if (r) return r; } } return null; };
  try { return find(JSON.parse(fs.readFileSync(out, 'utf8'))); } catch { return null; }
};
const a = record('nosite', nosite, 'same'), b = record('survived', survived, 'settle'), c = record('confirmed', confirmed, 'load');
fs.rmSync(dir, { recursive: true, force: true });
const mu = (r) => r?.mutants ? { planted: r.mutants.planted, killed: r.mutants.killed, confirmed: r.mutants.confirmed, none: r.mutants.none } : null;
const j = (x) => JSON.stringify(x ?? null).slice(0, 240);
if (BREAK) { const no = [a, b, c].every((r) => r?.mutants && r.mutants.none === undefined); console.log(`written-none --break: no none on any record: ${no} ${j([a, b, c].map(mu))}`); process.exit(no ? 0 : 1); }
const checks = [];
const ok = (name, x, d) => { checks.push(!!x); console.log(`${x ? 'ok  ' : 'FAIL'} ${name}${d ? `: ${d}` : ''}`); };
ok('nosite: none "no site", planted 0', a?.mutants?.none === 'no site' && a.mutants.planted === 0, j(mu(a)));
ok('survived: none "survived", confirmed 0 of 1 or more planted', b?.mutants?.none === 'survived' && b.mutants.planted > 0 && b.mutants.confirmed === 0, j(mu(b)));
ok('confirmed: planted and confirmed, no none', c?.mutants?.none === undefined && c?.mutants?.confirmed > 0, j(mu(c)));
console.log(`written-none: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
