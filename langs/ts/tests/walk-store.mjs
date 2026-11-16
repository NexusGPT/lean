#!/usr/bin/env node
// (lane m-speed, design/walk-store.md) a finished reach walk is kept for the run and taken by a later unit's child whose
// walk has the same key: two members of one class each join their constructor's walk; the second member's child takes it
// from the store, and its result is the result it has with no store (time fields aside). `node tests/walk-store.mjs`
// passes; `--break` (LEAN_BREAK=walk-store on the store's side: every child walks) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'walk-store-'));
fs.mkdirSync(path.join(dir, 'src')); const store = path.join(dir, 'store'); fs.mkdirSync(store);
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'lean-walk-store', private: true, devDependencies: { vitest: '^2.0.0' } }));
fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true, skipLibCheck: true } }));
fs.writeFileSync(path.join(dir, 'src', 'lib.ts'), [
  "let seen = 0;",
  "const MODE: string = process.env.WS_FIXTURE_MODE ?? 'plain';",
  "export function scale(v: number): number { seen++; return MODE === 'none' ? 0 : v * 3; }",
  "export function label(v: number): string { return `#${v}`; }",
].join('\n') + '\n');
fs.writeFileSync(path.join(dir, 'src', 'box.ts'), [
  "import { scale, label } from './lib';",
  'export class Box {',
  '  private v: number;',
  '  constructor(v: number) { this.v = scale(v); }',
  '  get(): number { return this.v; }',
  '  twice(): number { return this.v * 2; }',
  '  name(): string { return label(this.v); }',
  '}',
].join('\n') + '\n');
const run = (unit, { withStore, off = [] }) => {
  const out = path.join(dir, `r-${unit}-${withStore ? 'store' : 'none'}-${off.join('+') || 'on'}.json`);
  const env = { ...process.env, LEAN_UNIT_TRACE: '1', LEAN_BREAK: [process.env.LEAN_BREAK, ...off].filter(Boolean).join(',') };
  const p = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'src', 'box.ts'), '--unit', unit, '--n', '8', '--seed', '1', '--dafny-seconds', '10', '--out', out, ...(withStore ? ['--walk-store', store] : [])], { encoding: 'utf8', env, cwd: dir });
  let trace = null; for (const l of (p.stderr ?? '').split('\n')) if (l.startsWith('lean new-unit-trace ')) { try { trace = JSON.parse(l.slice('lean new-unit-trace '.length)); } catch { /* not one */ } }
  let r = null; try { r = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { r = null; }
  return { status: p.status, r, walks: trace?.walks ?? null };
};
const strip = (r) => JSON.stringify(r ?? null, (k, v) => (['timing', 'seconds', 'cpuMs', 'ms', 'wallMs', 'cpuSeconds', 'wallSeconds', 'elapsed', 'load'].includes(k) ? undefined : v));
const side = BREAK ? ['walk-store'] : [];
const first = run('Box.get', { withStore: true, off: side });
const kept = fs.readdirSync(store).filter((f) => f.endsWith('.json')).length;
const second = run('Box.twice', { withStore: true, off: side }), alone = run('Box.twice', { withStore: false });
console.log(`first ${first.r?.verdict} walks ${JSON.stringify(first.walks)}; store ${kept} file(s); second ${second.r?.verdict} walks ${JSON.stringify(second.walks)}; alone ${alone.r?.verdict}`);
ok(first.r?.verdict === 'NEW' && kept >= 1, `the first member's child keeps its finished walks in the store (${kept} kept)`);
ok((second.walks?.taken ?? 0) >= 1, `the second member's child takes its constructor's walk from the store (taken ${second.walks?.taken ?? 0})`);
ok(second.r && alone.r && strip(second.r) === strip(alone.r), `the second member's result is the one it has with no store (${strip(second.r).length} and ${strip(alone.r).length} characters)`);
// a file the stored walk read changes its text: the stored entry is not read, the child walks again, and its result is
// the one it has with no store on the changed text
fs.appendFileSync(path.join(dir, 'src', 'lib.ts'), 'export const LATER = 1;\n');
const changed = run('Box.name', { withStore: true, off: side }), changedAlone = run('Box.name', { withStore: false });
ok(changed.r?.verdict === 'NEW' && (changed.walks === null || (changed.walks.taken ?? 0) === 0), `after lib.ts changed, no stored walk is taken (walks ${JSON.stringify(changed.walks)})`);
ok(changed.r && changedAlone.r && strip(changed.r) === strip(changedAlone.r), `and the result is the one with no store on the changed text (${strip(changed.r).length} and ${strip(changedAlone.r).length} characters)`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`walk-store: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`walk-store: ${checks} checks pass`);
