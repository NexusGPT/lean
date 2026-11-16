#!/usr/bin/env node
// (lane m-hard-ask, design/new-unit-installed.md) a property of the global object that the program's own code assigns is
// program state: it reads undefined until the program writes it, on both paths. A new unit returning it gets a written
// test that its runner model passes (undefined, not lean's bridge handle); a pair whose sides read it records no request
// of the world for it. `node tests/global-program-state.mjs` passes; `--break` (global-program-state off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'global-program-state-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'app' }));
const holder = "function holder(): any {\n  return globalThis;\n}\nexport function setIdentity(v: string): void {\n  holder().__appIdentity = v;\n}\n";
put('src/none.ts', 'export const other = 1;\n');
put('src/identity.ts', holder + "export function getIdentity(): string | undefined {\n  return holder().__appIdentity;\n}\n");
put('src/identity.parent.ts', holder + "export function label(): string {\n  return holder().__appIdentity ?? 'none';\n}\n");
put('src/identity.candidate.ts', holder + "export function label(): string {\n  return holder().__appIdentity ?? 'anonymous';\n}\n");
spawnSync('git', ['init', '-q'], { cwd: root, encoding: 'utf8' });
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'global-program-state' : null].filter(Boolean).join(',') };
const run = (parent, candidate, unit, outName) => { const o = path.join(root, outName); spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, parent), '--candidate', path.join(root, candidate), '--unit', unit, '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', o], { env, cwd: root, encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 26 }); try { return { v: JSON.parse(fs.readFileSync(o, 'utf8')), text: fs.readFileSync(o, 'utf8') }; } catch { return { v: null, text: '' }; } };
const a = run('src/none.ts', 'src/identity.ts', 'getIdentity', 'v1.json');
const recs = a.v?.certificate?.newUnit?.records ?? [];
const pt = recs.find((x) => x.kind === 'new:proposed-test') ?? {};
const saidA = JSON.stringify({ verdict: a.v?.verdict ?? null, check: pt.check ?? null, test: String(pt.text ?? '').slice(0, 300) });
console.log(`new unit: ${saidA}`);
ok(pt.check?.passed > 0 && pt.check.failed === 0 && /toStrictEqual\(undefined\)|toBeUndefined\(\)|toBe\(undefined\)/.test(String(pt.text ?? '')), `the program's own global slot reads undefined: the written test asserts it and its runner model passes (${saidA})`);
const b = run('src/identity.parent.ts', 'src/identity.candidate.ts', 'label', 'v2.json');
const wit = b.v?.certificate?.lanes?.B?.witnesses ?? [];
const saidB = JSON.stringify({ verdict: b.v?.verdict ?? null, firstWitness: wit[0]?.input ?? null });
console.log(`pair: ${saidB}`);
// the slot reads undefined on every input, so the sides differ from the first draw on; as a bridge name it was present
// on about three draws in four (the same bridge value on both sides), and the first witness came later
ok(b.v?.verdict === 'WITNESS' && wit[0]?.input === 0, `on the pair path the slot reads undefined on every input: the first draw is a witness (${saidB})`);
if (process.env.KEEP_GPS) console.log('ROOT ' + root); else fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`global-program-state: ${failed} check(s) failed`); process.exit(1); }
console.log('global-program-state: 2 checks pass');
