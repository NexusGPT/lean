#!/usr/bin/env node
// (design/operand-boundary-draws.md) a changed `||` against `??` on a member read through a local bound from a loop's
// element (`const p = item.pairedItem ...; p.input || 0`): the two sides differ only on a present falsy member that is
// not 0 (NaN for a number, against the default 0). The hunk proposal names NaN at the read; the search now sets it at
// the member of the plain object the input holds whose declared record names it. `node tests/operand-boundary-draws.mjs`
// passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'operand-boundary-draws-'));
const unit = (op) => `export interface Paired { item: number; input?: number }
export interface Item { index: number; pairedItem?: Paired | Paired[] | number }
export function pick(items: Item[], sources: string[]): string {
  let out = '';
  for (const item of items) {
    if (item.index !== 3) continue;
    const p = item.pairedItem && typeof item.pairedItem === 'object' ? (Array.isArray(item.pairedItem) ? item.pairedItem[0] : item.pairedItem) : undefined;
    if (p === undefined) { out += '-'; continue; }
    const idx = p.input ${op} 0;
    out += String(idx) + ':' + String(sources[idx]);
  }
  return out;
}
`;
fs.writeFileSync(path.join(dir, 'parent.ts'), unit('||'));
fs.writeFileSync(path.join(dir, 'candidate.ts'), unit('??'));
fs.writeFileSync(path.join(dir, 'package.json'), '{ "name": "lean-operand-boundary-draws", "private": true }\n');
fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true, skipLibCheck: true } }));
const out = path.join(dir, 'out.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'operand-boundary-draws' : null].filter(Boolean).join(',') };
const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'pick', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--out', out], { cwd: dir, env, encoding: 'utf8', timeout: 280000 });
if (process.env.LEAN_TEST_KEEP) fs.writeFileSync(process.env.LEAN_TEST_KEEP, `${r.stdout}\n----\n${r.stderr}`);
let c = null; try { c = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { c = null; }
const s = c?.certificate?.lanes?.B?.bound?.search ?? {};
ok(c?.verdict === 'WITNESS', `the changed default is witnessed (verdict ${c?.verdict})`);
ok((s.proposals?.tried ?? 0) > 0, `the search tries a hunk proposal (tried ${s.proposals?.tried})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`operand-boundary-draws: ${failed} check(s) failed`); process.exit(1); }
console.log('operand-boundary-draws: 2 checks pass');
