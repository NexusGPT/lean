// (lane m-hard-survivors-written-kills, design/written-kills.md) the planted changes where nothing was planted: a
// pass-through to a collaborator, a construction from the input, an awaited call. exec/mutate.mjs sitesOf with the hard
// kinds, and lean's own test of each unit through check.mjs (the unit alone, no parent):
//   delegate:   `return store.read(id)`: answer-dropped and collaborator-argument planted, both killed
//   awaited:    `return await api.fetch(id)`: the same two; no dropped-await (a returned await outside a try is equivalent)
//   mapped:     `new Map(items.map((i) => [i.id, i]))`: collection-element planted and killed, the killing case (a
//               non-empty list) kept in the test beside the empty one
//   kept:       an await whose value is read (`const x = await api.fetch(id); return x.size`): dropped-await planted
//   equivalent: `await api.save(id);` as a statement: no dropped-await (dropped-effect plants the statement)
//   returned:   `const x = await api.fetch(id); return x;`: no dropped-await (a returned await by another name)
//   told:       the `kept` unit through check.mjs: its dropped-await killed by lean and confirmed by the written text
// --break: LEAN_BREAK=hard-kind:answer-dropped,hard-kind:collaborator-argument,hard-kind:dropped-await,hard-kind:collection-element:
// none of the four kinds listed (exit 0 when none is).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), L = path.join(here, '..');
const BREAK = process.argv.includes('--break'), KINDS = ['answer-dropped', 'collaborator-argument', 'dropped-await', 'collection-element'];
if (BREAK && !process.env.LEAN_BREAK?.includes('hard-kind:answer-dropped')) {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--break'], { env: { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, ...KINDS.map((k) => `hard-kind:${k}`)].filter(Boolean).join(',') }, stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-written-kinds-'));
const put = (n, t) => { const p = path.join(dir, n); fs.writeFileSync(p, t); return p; };
const delegate = put('delegate.ts', 'export interface Item { id: string; size: number }\nexport interface Store { read(id: string): Item }\nexport function load(store: Store, id: string): Item {\n  return store.read(id);\n}\n');
const awaited = put('awaited.ts', 'export interface Item { id: string; size: number }\nexport interface Api { fetch(id: string): Promise<Item> }\nexport async function get(api: Api, id: string): Promise<Item> {\n  return await api.fetch(id);\n}\n');
const mapped = put('mapped.ts', 'export interface Item { id: string; size: number }\nexport function index(items: Item[]): Map<string, Item> {\n  return new Map(items.map((i) => [i.id, i] as [string, Item]));\n}\n');
const kept = put('kept.ts', 'export interface Item { id: string; size: number }\nexport interface Api { fetch(id: string): Promise<Item> }\nexport async function size(api: Api, id: string): Promise<number> {\n  const x = await api.fetch(id);\n  return x.size;\n}\n');
const returned = put('returned.ts', 'export interface Item { id: string; size: number }\nexport interface Api { fetch(id: string): Promise<Item> }\nexport async function one(api: Api, id: string): Promise<Item> {\n  const x = await api.fetch(id);\n  return x;\n}\n');
const stmt = put('stmt.ts', 'export interface Api { save(id: string): Promise<void> }\nexport async function store(api: Api, id: string): Promise<void> {\n  await api.save(id);\n}\n');
const { sitesOf } = await import(path.join(L, 'exec/mutate.mjs'));
const kinds = (f, u) => sitesOf(f, u, { project: false, hard: true }).sites.map((s) => s.kind);
const kd = kinds(delegate, 'load'), ka = kinds(awaited, 'get'), km = kinds(mapped, 'index'), kk = kinds(kept, 'size'), ks = kinds(stmt, 'store'), kr = kinds(returned, 'one');
const ours = (ks2) => ks2.filter((k) => KINDS.includes(k));
if (BREAK) {
  const none = [kd, ka, km, kk, ks].every((x) => !ours(x).length);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`written-kinds --break: none of the four kinds listed: ${none} (${JSON.stringify([kd, ka, km, kk, ks].map(ours))})`);
  process.exit(none ? 0 : 1);
}
const record = (f, u) => {
  const out = path.join(dir, `${u}.json`);
  spawnSync(process.execPath, [path.join(L, 'check.mjs'), '--candidate', f, '--unit', u, '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { encoding: 'utf8', timeout: 600000 });
  const find = (x) => { if (x && typeof x === 'object') { if (x.kind === 'new:proposed-test') return x; for (const v of Object.values(x)) { const r = find(v); if (r) return r; } } return null; };
  try { return find(JSON.parse(fs.readFileSync(out, 'utf8'))); } catch { return null; }
};
const rd = record(delegate, 'load'), rm = record(mapped, 'index'), rk = record(kept, 'size');
fs.rmSync(dir, { recursive: true, force: true });
const checks = [];
const ok = (name, c, d) => { checks.push(!!c); console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${d ? `: ${d}` : ''}`); };
const j = (x) => JSON.stringify(x ?? null).slice(0, 240);
ok('delegate: answer-dropped and collaborator-argument listed', ours(kd).join() === 'answer-dropped,collaborator-argument', j(kd));
ok('awaited: the same two, no dropped-await at a returned await outside a try', ours(ka).join() === 'answer-dropped,collaborator-argument', j(ka));
ok('mapped: collection-element listed', ours(km).join() === 'collection-element', j(km));
ok('kept: an await whose value is read is a dropped-await site', ours(kk).includes('dropped-await'), j(kk));
ok('equivalent: an await statement is no dropped-await site', !ours(ks).includes('dropped-await'), j(ks));
ok('returned: an await bound and returned by the next statement is no dropped-await site', !ours(kr).includes('dropped-await'), j(kr));
ok('told: the kept unit\'s dropped-await is killed by lean and confirmed by the written text', (rk?.mutants?.sites ?? []).some((s) => s.kind === 'dropped-await' && s.killer !== undefined && s.killer !== null && s.confirmed === true), j((rk?.mutants?.sites ?? []).filter((s) => s.kind === 'dropped-await')));
ok('delegate through check.mjs: 2 planted, 2 killed', rd?.mutants?.planted === 2 && rd?.mutants?.killed === 2, j(rd?.mutants?.kinds));
ok('mapped through check.mjs: 1 planted, 1 killed, a non-empty list kept beside the empty one', rm?.mutants?.planted === 1 && rm?.mutants?.killed === 1 && /index\(\[\{/.test(rm?.text ?? ''), j({ kinds: rm?.mutants?.kinds, cases: (rm?.text ?? '').match(/it\("[^"]*/g) }));
console.log(`written-kinds: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
