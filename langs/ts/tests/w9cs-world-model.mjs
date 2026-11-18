#!/usr/bin/env node
// The checks of lane w9cs (design/w9cs-world-model.md): one model of a value from the outside world. Each row names the
// mechanism it rests on and runs green here and red under `--break` (LEAN_BREAK=<mechanism>):
//   w9cs-world-loader  exec/world.mjs lackingAnswered/freeNameAnswered/wrapperPrelude + exec/new-unit.mjs loadCandidate: a
//                      module the checkout lacks (a build's output, an undeclared package, an asset), a free name at load the
//                      host sets, and the ESM loader's __dirname are answered, never a load failure (pairs world_lacking,
//                      world_free_global, world_wrapper)
//   w9cs-world-trap    exec/world.mjs trapAnswered + exec/new-unit.mjs platformTrap: a host global named only through a trap
//                      is no stop of the reach (pair world_host_trap shellFor)
//   w9cs-world-member  exec/world.mjs memberStub + exec/new-test.mjs: a member of a host global read or called is restated by
//                      the test as a member stub (pair world_host_trap relativeToCwd)
//   w9cs-world-record  exec/world.mjs noteWorld: a NEW row carries new:world, the provenance kinds its inputs met
// Plain checks: world.mjs globalKind reads kinds off declarations (lib.dom, Node, the sandbox) and lackingKind off the
// resolution; a module constant made from a bridge global at load is a bridge global binding, no test (world_free_global key).
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { globalKind, lackingKind, moduleKind, wrapperPrelude, memberStub, pathKind } from '../exec/world.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const brk = process.argv.includes('--break');
const pair = (name, file = 'candidate.ts') => path.join(here, 'pairs', name, file);
function lean(args, mechanism) {
  const env = { ...process.env, ...(mechanism ? { LEAN_BREAK: mechanism } : {}) };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), ...args, '--json'], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  try { return JSON.parse(r.stdout); } catch { return { verdict: `unparsed (exit ${r.status})`, certificate: { newUnit: { records: [] } }, stderr: String(r.stderr).slice(-300) }; }
}
const cache = new Map();
const run = (name, unit, m = null) => { const k = `${name}|${unit}|${m}`; if (!cache.has(k)) cache.set(k, lean(['--candidate', pair(name), '--unit', unit, '--n', '24'], m)); return cache.get(k); };
const records = (r) => r.certificate?.newUnit?.records ?? [];
const proposed = (r) => records(r).find((x) => x.kind === 'new:proposed-test') ?? null;
const reason = (r) => r.reason ?? records(r).find((x) => x.kind === 'new:coverage' && x.phase === 'test')?.reason ?? '';
const worldRows = (r) => records(r).find((x) => x.kind === 'new:world')?.rows ?? [];

const rows = [
  ['w9cs-world-loader', 'a build output, an undeclared package and an asset the checkout lacks are handles: width (world_lacking) is NEW with a test under the package mock', (m) => {
    const r = run('world_lacking', 'width', m); const t = proposed(r);
    const ok = r.verdict === 'NEW' && !!t && t.check?.failed === 0 && t.check?.world === 0 && /vi\.mock\("measure-kit"/.test(t.text ?? '');
    return { ok, detail: `${r.verdict}: ${t ? `test ${t.cases} cases, check ${JSON.stringify(t.check)}` : reason(r).slice(0, 160)}` };
  }],
  ['w9cs-world-loader', 'a free name at load the host sets (`chrome`) is answered and the module evaluated again: host (world_free_global) is NEW with a test', (m) => {
    const r = run('world_free_global', 'host', m); const t = proposed(r);
    const ok = r.verdict === 'NEW' && !!t && t.check?.failed === 0 && worldRows(r).some((x) => x.kind === 'bridge' && x.name === 'chrome' && x.at === 'load');
    return { ok, detail: `${r.verdict}: ${t ? `test, rows ${JSON.stringify(worldRows(r)).slice(0, 120)}` : reason(r).slice(0, 160)}` };
  }],
  // (m-merge-lean, 18 Nov) since 42f43a21bd (design/observed-in-runner.md, LEAN_BREAK=observed-in-runner) a unit no case of
  // which the writer can restate is observed in the repository's runner on its drawn plain inputs: the value read from the
  // runner's own __dirname is the runner's fact, so the refusal by kind (`names __filename`) is no longer needed (the lead's
  // check, 18 Nov); before that rule this row expected the refusal
  ['w9cs-world-loader', 'the ESM loader\'s __dirname is bound (the loader\'s own): sameFolder (world_wrapper) is NEW with a test observed in the runner, never ASK(CommonJS wrapper)', (m) => {
    const r = run('world_wrapper', 'sameFolder', m); const t = proposed(r);
    const ok = r.verdict === 'NEW' && !!t && !/names __filename/.test(reason(r)) && worldRows(r).some((x) => x.kind === 'loader' && x.answer === 'repository');
    return { ok, detail: `${r.verdict}: ${reason(r).slice(0, 160)}` };
  }],
  ['w9cs-world-trap', 'a host global named only through a trap (`process.platform`) is no reach stop: shellFor (world_host_trap) gets a test', (m) => {
    const r = run('world_host_trap', 'shellFor', m); const t = proposed(r);
    const ok = !!t && t.check?.failed === 0 && t.check?.world === 0 && !/names process/.test(reason(r));
    return { ok, detail: t ? `test ${t.cases} cases, check ${JSON.stringify(t.check)}` : reason(r).slice(0, 160) };
  }],
  ['w9cs-world-member', 'a member of a host global called (`process.cwd()`) is restated by a member stub: relativeToCwd (world_host_trap) gets a test asserting the spy', (m) => {
    const r = run('world_host_trap', 'relativeToCwd', m); const t = proposed(r);
    const ok = !!t && t.check?.failed === 0 && t.check?.world === 0 && /Object\.defineProperty\(process, "cwd", \{ value: process_cwdStub/.test(t.text ?? '') && /toHaveBeenCalledTimes/.test(t.text ?? '');
    return { ok, detail: t ? `test ${t.cases} cases, check ${JSON.stringify(t.check)}` : reason(r).slice(0, 160) };
  }],
  ['w9cs-world-record', 'a NEW row carries new:world: the kinds its inputs met, by name, when and answer (shellFor: host process at run, builtin node:path at load)', (m) => {
    const r = run('world_host_trap', 'shellFor', m); const rows = worldRows(r);
    const ok = rows.some((x) => x.kind === 'host' && x.name === 'process' && x.at === 'run' && x.answer === 'model') && rows.some((x) => x.kind === 'builtin' && x.name === 'node:path' && x.at === 'load');
    return { ok, detail: JSON.stringify(rows).slice(0, 200) || 'no new:world record' };
  }],
];
const plain = [
  ['globalKind reads kinds off declarations', () => {
    const got = { process: globalKind('process'), document: globalKind('document'), HTMLElement: globalKind('HTMLElement'), window: globalKind('window'), chrome: globalKind('chrome'), __DEV__: globalKind('__DEV__'), __dirname: globalKind('__dirname'), describe: globalKind('describe'), Object: globalKind('Object'), Buffer: globalKind('Buffer') };
    const want = { process: 'host', document: 'platform', HTMLElement: 'intrinsic', window: 'host', chrome: 'bridge', __DEV__: 'bridge', __dirname: 'loader', describe: 'test-runner', Object: 'intrinsic', Buffer: 'intrinsic' };
    return { ok: JSON.stringify(got) === JSON.stringify(want), detail: JSON.stringify(got) };
  }],
  ['lackingKind and moduleKind read kinds off the resolution', () => {
    const got = [lackingKind('../../generated/git-commit.js'), lackingKind('./missing'), lackingKind('bun'), lackingKind('_packages/native-preview/dist/enums/checker'), lackingKind('./x.svg'), lackingKind('@scope/lib', { local: true }), moduleKind('node:fs'), moduleKind('zod', { declared: true }), moduleKind('#client', { mapped: true })];
    const want = ['generated', 'missing', 'undeclared', 'generated', 'asset', 'missing', 'builtin', 'package', 'mapped'];
    return { ok: JSON.stringify(got) === JSON.stringify(want), detail: JSON.stringify(got) };
  }],
  ['wrapperPrelude binds only the names a module reads free', () => {
    const a = wrapperPrelude('const r = path.resolve(__dirname, "x");', '/w/a/b.ts'), b = wrapperPrelude('const __dirname = "/x"; f(__dirname);', '/w/a/b.ts'), c = wrapperPrelude('f(x.__dirname)', '/w/a/b.ts');
    return { ok: a === 'const __dirname = "/w/a";' && b === '' && c === '', detail: JSON.stringify([a, b, c]) };
  }],
  ['memberStub names a host global\'s member read or called, never process.env or a member of a member', () => {
    const got = [memberStub({ op: 'get', path: 'module:process.platform' }), memberStub({ op: 'call', path: 'module:process.cwd' }), memberStub({ op: 'get', path: 'module:process.env' }), memberStub({ op: 'call', path: 'module:process.stdout.write' }), memberStub({ op: 'call', path: 'module:zod.z' })];
    const ok = got[0]?.kind === 'member' && got[0].global === 'process' && got[0].op === 'get' && got[1]?.op === 'call' && got[2] === null && got[3] === null && got[4] === null;
    return { ok, detail: JSON.stringify(got) };
  }],
  ['pathKind reads a recorded path\'s provenance', () => {
    const got = [pathKind('module:process.platform'), pathKind('module:node:fs.readFileSync'), pathKind('module:zod.z.object'), pathKind('global:fetch'), pathKind('arg0.user.id'), pathKind('Date.now')].map((x) => x && `${x.kind}:${x.name}:${x.answer}`);
    const want = ['host:process:model', 'builtin:node:fs:model', 'package:zod:handle', 'host:fetch:model', 'input:arg0:handle', 'host:Date:model'];
    return { ok: JSON.stringify(got) === JSON.stringify(want), detail: JSON.stringify(got) };
  }],
];

let failed = 0;
if (!brk) for (const [what, check] of plain) { const r = check(); if (!r.ok) failed++; console.log(`| plain | ${what} | ${r.ok ? 'PASS' : 'FAIL'} | ${r.detail} |`); }
for (const [mechanism, what, check] of rows) {
  const r = check(brk ? mechanism : null);
  const ok = brk ? !r.ok : r.ok;
  if (!ok) failed++;
  console.log(`| ${mechanism} | ${what} | ${brk ? `LEAN_BREAK=${mechanism}: ${r.ok ? 'still green' : 'red'}` : 'green'} | ${ok ? 'PASS' : 'FAIL'} | ${r.detail} |`);
}
console.log(`w9cs: ${rows.length + (brk ? 0 : plain.length)} checks${brk ? ' under their breaks' : ''}, ${failed} failed`);
process.exit(failed ? 1 : 0);
