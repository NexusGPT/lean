// The lead (EXPERIMENT design/assumed-guard.md): a guard no input takes; with LEAN_ASSUME=1 both versions run with it
// forced and the difference behind it is a witness that names the guard; without the switch the verdict is as before.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'assumed-'));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`assumed-guard: FAIL ${m}`); process.exit(1); } checks++; };
const body = (n) => ['export function f(): number {', '  if (process.platform === "win32") {', `    return ${n};`, '  }', '  return 0;', '}', ''].join('\n');
fs.writeFileSync(path.join(tmp, 'parent.ts'), body(1)); fs.writeFileSync(path.join(tmp, 'candidate.ts'), body(2));
const run = (env) => {
  const out = path.join(tmp, `out-${env.LEAN_ASSUME ?? 'off'}.json`);
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(tmp, 'parent.ts'), '--candidate', path.join(tmp, 'candidate.ts'), '--unit', 'f', '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`run.mjs: exit ${r.status}: ${(r.stderr || '').slice(-400)}`);
  return JSON.parse(fs.readFileSync(out, 'utf8'));
};
const off = run({ LEAN_ASSUME: '0' }), on = run({ LEAN_ASSUME: '1' });
ok(off.verdict === 'PASS-bounded' && !off.assumed, `without the switch: as before (${off.verdict})`);
ok(on.verdict === 'WITNESS' && on.witnesses?.[0]?.where?.assumed?.some((g) => g.line === 2 && g.branch === 'true'), `with it: a witness that names the guard at line 2 and its branch (${on.verdict}, ${JSON.stringify(on.witnesses?.[0]?.where?.assumed)})`);
ok(JSON.stringify(on.witnesses[0].parent?.outcome) !== JSON.stringify(on.witnesses[0].candidate?.outcome), 'the two versions differ behind the guard');
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`assumed-guard: ${checks} checks pass`);
