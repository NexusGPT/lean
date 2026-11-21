// tests/target-reach.mjs (m-merge-lean, design/target-reach.md): lane B on each pair of tests/target-reach/<name>/
// (parent and candidate differ only in behaviour-equal ways at the target statement, so the reach record is the signal),
// seed 1, 30 draws, no project. A row passes when the target's changed lines are reached as the table says: `reached`
// (no changed statement left in bound.search.statements.notReached on either side) or `unreached` (every changed
// statement not reached, the row's own gap words naming why). The input search's own count of tries is printed for each,
// never a time. Red on a1879e05ac: the two coercion rows (a world answer made a string before a built-in parser).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, 'target-reach');
// name -> [unit, want, the gate it stands for, the changed statements a control leaves not reached (default: all)]
const TABLE = {
  input_nested: ['visit', 'reached', 'a branch on a value computed from the input\'s nested node'],
  input_nested_control: ['visit', 'unreached', 'identity with an object only the module holds'],
  input_member: ['total', 'reached', 'a member the input lacks and the unit reads'],
  input_member_control: ['total', 'unreached', 'a lookup in a module map no input fills'],
  world_branch: ['label', 'reached', 'a world-valued condition\'s other branch'],
  world_branch_control: ['label', 'unreached', 'a world answer equal to an object only the module holds'],
  world_fault: ['translate', 'reached', 'seeded faults on the world calls before the target'],
  world_fault_control: ['translate', 'unreached', 'a world answer equal to an object only the module holds, else a throw'],
  rendered_world: ['Banner', 'reached', 'a world-valued condition on a rendered unit'],
  rendered_world_control: ['Banner', 'unreached', 'the same against an object only the module holds'],
  world_after_reached: ['label', 'reached', 'a world-valued condition after another changed statement completed'],
  world_after_reached_control: ['label', 'unreached', 'the same against an object only the module holds', 2],
  url_coerced_string: ['endpoint', 'reached', 'a world answer made a string (String) before a built-in parser'],
  url_coerced_template: ['endpoint', 'reached', 'a world answer made a string (a template) before a built-in parser'],
  url_coerced_control: ['endpoint', 'unreached', 'the parsed URL equal to the module\'s own URL object'],
};
// --break: every row under LEAN_BREAK=parser-coerced (design/parser-coerced.md); the two coerced rows then fail, so the run
// exits 1: the suite's break row asks for that
const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP ?? os.tmpdir(), 'target-reach-'));
let failed = 0;
for (const [name, [unit, want, gate, miss = null]] of Object.entries(TABLE)) {
  const d = path.join(root, name), ext = fs.existsSync(path.join(d, 'parent.tsx')) ? 'tsx' : 'ts', out = path.join(tmp, `${name}.json`);
  const r = spawnSync(process.execPath, [path.join(here, '../exec/run.mjs'), '--parent', path.join(d, `parent.${ext}`), '--candidate', path.join(d, `candidate.${ext}`), '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'parser-coerced'].filter(Boolean).join(',') } : {}) } });
  let got = null; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* no result */ }
  const st = got?.bound?.search?.statements, s = got?.bound?.search;
  const missing = st?.notReached ?? null;
  let ok, said;
  if (!st) { ok = false; said = `no reach record (exit ${r.status}, verdict ${got?.verdict ?? 'none'})`; }
  else if (want === 'reached') { ok = missing.length === 0 && st.targets > 0; said = `${st.reached} of ${st.targets} reached`; }
  else { ok = missing.length === (miss ?? st.targets) && st.targets > 0 && /no input completes line/.test(String(got.reason ?? '')); said = `${missing.length} of ${st.targets} not reached; ${String(got.reason ?? '').slice(0, 120)}`; }
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name} | ${gate} | want ${want} | ${said} | search tries ${s?.tried ?? 'none'}, stop ${s?.stop ?? 'none'}`);
}
console.log(`${Object.keys(TABLE).length - failed} of ${Object.keys(TABLE).length} rows pass`);
process.exit(failed ? 1 : 0);
