// (lane m-hard-survivors-written-kills, design/written-kills.md) a kill is the written text failing: lean's test of a new
// unit (check.mjs, the unit alone) runs its final text under lean's runner model against each planted change; the record's
// mutants say killed (lean's replay) and confirmed (the text failed), each site its own.
//   throws:     `if (n > 10) throw new RangeError('too big')`: 4 planted, 4 killed, 4 confirmed; the text asserts the throw
//               as `toThrow(/^too big$/)`, the whole message (a pattern anchored at both ends: the lead, 24 Nov)
//   part:       the same with LEAN_BREAK=whole-message (the message asserted by a string, a part of it): 4 killed, 3
//               confirmed, the string change (`"too bigx"`) not confirmed: the text passes against it
//   delegate:   `return store.read(id)`: the two kinds planted there confirmed by the text's own assertions (2 of 2)
//   mapped:     `new Map(items.map((i) => [i.id, i]))`: collection-element confirmed (1 of 1)
// --break: LEAN_BREAK=written-kills: no confirmed count on the record (exit 0 when none).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), L = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-written-confirm-'));
const put = (n, t) => { const p = path.join(dir, n); fs.writeFileSync(p, t); return p; };
const guard = put('throws.ts', "export function guard(n: number): void {\n  if (n > 10) throw new RangeError('too big');\n}\n");
const delegate = put('delegate.ts', 'export interface Item { id: string; size: number }\nexport interface Store { read(id: string): Item }\nexport function load(store: Store, id: string): Item {\n  return store.read(id);\n}\n');
const mapped = put('mapped.ts', 'export interface Item { id: string; size: number }\nexport function index(items: Item[]): Map<string, Item> {\n  return new Map(items.map((i) => [i.id, i] as [string, Item]));\n}\n');
const record = (tag, f, u, brk) => {
  const out = path.join(dir, `${tag}.json`);
  spawnSync(process.execPath, [path.join(L, 'check.mjs'), '--candidate', f, '--unit', u, '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env: { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, brk, BREAK ? 'written-kills' : null].filter(Boolean).join(',') }, encoding: 'utf8', timeout: 600000 });
  const find = (x) => { if (x && typeof x === 'object') { if (x.kind === 'new:proposed-test') return x; for (const v of Object.values(x)) { const r = find(v); if (r) return r; } } return null; };
  try { return find(JSON.parse(fs.readFileSync(out, 'utf8'))); } catch { return null; }
};
const j = (x) => JSON.stringify(x ?? null).slice(0, 300);
if (BREAK) {
  const r = record('b', guard, 'guard', null);
  fs.rmSync(dir, { recursive: true, force: true });
  const none = !!r?.mutants && r.mutants.confirmed === undefined;
  console.log(`written-confirm --break: no confirmed count: ${none} ${j(r?.mutants && { planted: r.mutants.planted, killed: r.mutants.killed, confirmed: r.mutants.confirmed })}`);
  process.exit(none ? 0 : 1);
}
const t = record('throws', guard, 'guard', null), p = record('part', guard, 'guard', 'whole-message'), d = record('delegate', delegate, 'load', null), m = record('mapped', mapped, 'index', null);
fs.rmSync(dir, { recursive: true, force: true });
const checks = [];
const ok = (name, c, x) => { checks.push(!!c); console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${x ? `: ${x}` : ''}`); };
const mu = (r) => r?.mutants && { planted: r.mutants.planted, killed: r.mutants.killed, confirmed: r.mutants.confirmed, sites: (r.mutants.sites ?? []).map((s) => `${s.kind} ${s.was} ${s.confirmed}`) };
const passes = (r) => r?.check && r.check.selected > 0 && r.check.passed === r.check.selected;
ok('throws: 4 planted, 4 killed, 4 confirmed; the text passes on the unit', t?.mutants?.planted === 4 && t.mutants.killed === 4 && t.mutants.confirmed === 4 && passes(t), j(mu(t)));
ok('throws: the throw asserted whole, by a pattern anchored at both ends', /toThrow\(\/\^too big\$\/\)/.test(t?.text ?? '') && !/toThrow\("too big"\)/.test(t?.text ?? '') && !/toThrow\(new /.test(t?.text ?? ''), j((t?.text ?? '').match(/toThrow\([^)]*\)\)?/g)));
ok('part (whole-message off): 4 killed, 3 confirmed, the string change not confirmed', p?.mutants?.killed === 4 && p.mutants.confirmed === 3 && (p.mutants.sites ?? []).some((s) => s.kind === 'string' && s.confirmed === false), j(mu(p)));
ok('delegate: the pass-through kinds confirmed by the text (2 of 2)', d?.mutants?.planted === 2 && d.mutants.confirmed === 2, j(mu(d)));
ok('mapped: the collection-element confirmed (1 of 1)', m?.mutants?.planted === 1 && m.mutants.confirmed === 1, j(mu(m)));
console.log(`written-confirm: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
