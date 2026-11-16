#!/usr/bin/env node
// (lane m-speed, design/load-binding-readers.md) a read of the world at load-time code that only sets a module binding (a
// top-level declaration whose initialiser only reads: `export const STAGE = typeof self !== 'undefined' && self.GPUStage ?
// … : …`, three.js's GPUShaderStage) reaches a case only through that binding: on a walk read whole, the entry is
// answered per case by the places reading it (new-test.mjs neverRan), and the record names the binding. Both directions:
//   total         constructs a class one member of which calls a reader, runs another member only: admitted, named
//   staged        calls the reader in the binding's own module: refused
//   importedRead  reads the binding through an import in another module: refused
//   viaNs         reads it as a namespace member (`S.STAGE`): refused
//   opaqueTotal   as total, but the reach hands the namespace on as a value (no reference says who reads it): refused
// `node tests/load-binding-readers.mjs` passes and checks each switch turns total red; `--break` (the mechanism's side run
// with LEAN_BREAK=load-binding-readers) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'load-binding-readers-'));
fs.mkdirSync(path.join(dir, 'src'));
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'lean-load-binding-readers', private: true, devDependencies: { vitest: '^2.0.0' } }));
fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true, skipLibCheck: true } }));
fs.writeFileSync(path.join(dir, 'src', 'stage.ts'), [
  "export const STAGE: { VERTEX: number } = (typeof self !== 'undefined' && (self as any).GPUStage) ? (self as any).GPUStage : { VERTEX: 1 };",
  'export const DEFAULT_COUNT = 3;',
  "export function stageOf(name: string): number { return name === 'vertex' ? STAGE.VERTEX : 0; }",
].join('\n') + '\n');
fs.writeFileSync(path.join(dir, 'src', 'holder.ts'), [
  "import { DEFAULT_COUNT } from './stage';",
  "import * as S from './stage';",
  'const held: unknown[] = [];',
  'let hits = 0;',
  "const MODE: string = process.env.LBR_FIXTURE_MODE ?? 'plain';",
  'export class Holder {',
  "  count(): number { hits++; return MODE === 'none' ? 0 : DEFAULT_COUNT; }",
  '  keep(): number { held.push(S); return held.length; }',
  '}',
].join('\n') + '\n');
fs.writeFileSync(path.join(dir, 'src', 'volume.ts'), [
  "import { DEFAULT_COUNT, stageOf, STAGE } from './stage';",
  "import * as S from './stage';",
  "import { Holder } from './holder';",
  'let calls = 0;',
  "const MODE: string = process.env.LBR_FIXTURE_MODE ?? 'plain';",
  'export class Volume {',
  "  count(): number { calls++; return MODE === 'none' ? 0 : DEFAULT_COUNT; }",
  "  stage(): number { return stageOf('vertex'); }",
  '}',
  'export function total(n: number): number { const v = new Volume(); return v.count() + n; }',
  "export function staged(n: number): number { return stageOf('vertex') + n; }",
  'export function importedRead(n: number): number { calls++; return STAGE.VERTEX + n + (MODE === \'none\' ? 1 : 0); }',
  'export function viaNs(n: number): number { calls++; return S.STAGE.VERTEX + n + (MODE === \'none\' ? 1 : 0); }',
  'export function opaqueTotal(n: number): number { const h = new Holder(); return h.count() + n; }',
].join('\n') + '\n');
const run = (unit, off) => {
  const out = path.join(dir, `r-${unit}-${off.join('+') || 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, ...off].filter(Boolean).join(',') };
  const p = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'src', 'volume.ts'), '--unit', unit, '--n', '8', '--seed', '1', '--dafny-seconds', '10', '--out', out], { encoding: 'utf8', env, cwd: dir });
  let r = null; try { r = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { r = null; }
  const t = (r?.records ?? []).find((x) => x.kind === 'new:proposed-test');
  return { status: p.status, verdict: r?.verdict, usable: t?.usable ?? null, cases: t?.cases ?? null, named: t?.unreadBindings ?? null };
};
const mech = BREAK ? ['load-binding-readers'] : [];
const total = run('total', mech);
ok(total.verdict === 'NEW' && total.usable === 8 && total.cases >= 1, `total: every one of its 8 inputs is admitted and the test is written from its cases (usable ${total.usable}, cases ${total.cases})`);
ok(!!total.named?.some((b) => b.bindings.includes('STAGE') && b.at === 'stage.ts:1' && b.ran === 0 && b.readers >= 1), `total's record names the binding its admission rests on, none of whose readers ran: ${JSON.stringify(total.named)}`);
for (const [unit, what] of [['staged', 'calls the reader in the binding\'s own module'], ['importedRead', 'reads the binding through an import in another module'], ['viaNs', 'reads it as a namespace member'], ['opaqueTotal', 'hands the namespace on as a value in its reach']]) {
  const r = run(unit, mech);
  ok(r.verdict === 'NEW' && r.usable === 0, `${unit}, which ${what}, keeps the stop (usable ${r.usable})`);
}
if (!BREAK) {
  const offA = run('total', ['load-binding-readers']), offB = run('total', ['case-run-record']), offAll = run('total', ['reach-steps-once']);
  ok(offA.usable !== 8, `LEAN_BREAK=load-binding-readers turns total red: usable ${offA.usable}`);
  ok(offB.usable !== 8, `LEAN_BREAK=case-run-record turns total red: usable ${offB.usable}`);
  ok(offAll.usable !== 8, `LEAN_BREAK=reach-steps-once turns both off: usable ${offAll.usable}`);
}
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`load-binding-readers: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`load-binding-readers: ${checks} checks pass`);
