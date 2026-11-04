#!/usr/bin/env node
// The cold-load check (design/lead-cold-load.md): a side's import graph is compiled once, in a throwaway environment with
// no bound, before input 0's timed load of a module unit (exec/run.mjs warmCompile), so the first input is charged its
// evaluation alone. The module unit's record names what each side's warm load paid (bound.coldLoad.{parent,candidate}).
//   node tests/lead-cold-load.mjs           the check green (exit 0)
//   node tests/lead-cold-load.mjs --break   LEAN_BREAK=cold-load: the record names no warm load, the check is red as it must be (exit 0; exit 1 when it stays green)
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const brk = process.argv.includes('--break');
const dir = path.join(here, 'pairs', 'module_unit');
const env = { ...process.env };
if (brk) env.LEAN_BREAK = 'cold-load'; else delete env.LEAN_BREAK;
const r = spawnSync('node', [path.join(root, 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', '(module)', '--n', '5', '--no-project'],
  { cwd: root, encoding: 'utf8', env, maxBuffer: 1 << 26 });
let j = null; try { j = JSON.parse(r.stdout); } catch { /* no JSON */ }
const find = (o, k) => { if (!o || typeof o !== 'object') return undefined; if (Object.hasOwn(o, k)) return o[k]; for (const v of Object.values(o)) { const f = find(v, k); if (f !== undefined) return f; } return undefined; };
const cl = find(j, 'coldLoad');
const ok = !!cl && typeof cl.candidate?.ms === 'number' && typeof cl.parent?.ms === 'number';
const verdict = j?.verdict ?? `no JSON (exit ${r.status})`;
console.log(`| cold-load | the module unit's record names the warm load of each side (ms, files) | ${brk ? 'LEAN_BREAK=cold-load: ' : ''}coldLoad=${JSON.stringify(cl ?? null)} verdict=${verdict} | ${ok ? (brk ? 'STILL GREEN (the break guards nothing)' : 'PASS') : (brk ? 'RED as it must be' : 'FAIL')} |`);
if (!ok && !brk) console.error(r.stderr.slice(-800));
console.log(`lead-cold-load: 1 check, ${brk ? (ok ? 1 : 0) : (ok ? 0 : 1)} failed`);
process.exit(brk ? (ok ? 1 : 0) : (ok ? 0 : 1));
