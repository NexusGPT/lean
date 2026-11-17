// (lane m-speed, design/readings-released.md) the pull request's readings keep their facts, not their programs: before
// the units start, each unit's key and lint advice are computed from the shared readings, and the readings are let go.
//   1. during the units the ledger worker holds no program of the shared readings (LEAN_MEM_TRACE: programs 0);
//      with LEAN_BREAK=readings-released it holds them (programs > 0)
//   2. the rows are the same with and without: file, unit, verdict, coverage, reason and advice of every row
//   3. the head readings are let go before the base reading builds (head-released-first): none is held at its start
// `node tests/readings-released.mjs` passes; `--break` must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const BREAK = process.argv.includes('--break');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'readings-released-')), dir = path.join(tmp, 'repo'); fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
const git = (args) => { const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr}`); return r.stdout.trim(); };
git(['init', '-q']); git(['config', 'user.email', 'm-speed@lean']); git(['config', 'user.name', 'm-speed']);
fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, target: 'ES2020', module: 'ESNext', moduleResolution: 'node' }, include: ['src'] }));
const a = (k) => `import { scale } from './b';\nexport function f(x: number): number { return scale(x) + ${k}; }\nexport function g(s: string): number { return s.length * ${k}; }\nexport function h(o: { n: number }): number { return (o as any).n + ${k}; }\n`;
const b = (k) => `export function scale(x: number): number { return x * ${k}; }\n`;
fs.writeFileSync(path.join(dir, 'src', 'a.ts'), a(1)); fs.writeFileSync(path.join(dir, 'src', 'b.ts'), b(2));
git(['add', '.']); git(['commit', '-q', '-m', 'base']); const base = git(['rev-parse', 'HEAD']);
fs.writeFileSync(path.join(dir, 'src', 'a.ts'), a(2)); fs.writeFileSync(path.join(dir, 'src', 'b.ts'), b(3));
git(['commit', '-q', '-am', 'head']); const head = git(['rev-parse', 'HEAD']);
const run = (name, off, more = []) => {
  const out = path.join(tmp, name); fs.mkdirSync(out);
  const env = { ...process.env, LEAN_MEM_TRACE: path.join(out, 'mem.jsonl'), LEAN_MEM_TRACE_EVERY: '1' }; env.LEAN_BREAK = [process.env.LEAN_BREAK, off ? 'readings-released' : null, ...more, ...(BREAK && name === 'on' ? ['head-released-first'] : [])].filter(Boolean).join(','); if (!env.LEAN_BREAK) delete env.LEAN_BREAK;
  spawnSync(process.execPath, [path.join(lean, 'pr.mjs'), '--repo', dir, '--base', base, '--head', head, '--n', '8', '--dafny-seconds', '5', '--fresh', '--unit-jobs', '1', '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json')], { env, encoding: 'utf8', timeout: 600000 });
  let rep = null; try { rep = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { rep = null; }
  let mem = []; try { mem = fs.readFileSync(path.join(out, 'mem.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((x) => x.saved !== undefined); } catch { mem = []; }
  return { rep, programs: Math.max(0, ...mem.map((x) => x.programs ?? 0)), saved: mem.length };
};
const on = run('on', BREAK), off = run('off', true);
const headAt = (name) => { try { return fs.readFileSync(path.join(tmp, name, 'mem.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((x) => x.phase === 'before-base-reading')?.headReadingsHeld ?? null; } catch { return null; } };
const late = run('late', false, ['head-released-first']);
ok(on.saved > 0 && on.programs === 0 && off.programs > 0, `during the units the ledger worker holds no shared reading's program (on: ${on.programs} over ${on.saved} saves; off: ${off.programs})`);
const view = (rep) => JSON.stringify((rep?.rows ?? []).map((r) => ({ file: r.file, unit: r.unit, verdict: r.verdict ?? null, coverage: r.coverage ?? null, reason: r.reason ?? null, advice: r.advice ?? null })));
ok(on.rep && view(on.rep) === view(off.rep) && (on.rep.rows ?? []).length > 0, `the rows are the same with and without (${(on.rep?.rows ?? []).length} rows; ${view(on.rep).length} and ${view(off.rep).length} bytes)`);
ok(headAt('on') === 0 && headAt('late') > 0, `the head readings are let go before the base reading builds (held at its start: ${headAt('on')}; with head-released-first off: ${headAt('late')})`);
ok(view(late.rep) === view(on.rep), 'the rows are the same with head-released-first off');
fs.rmSync(tmp, { recursive: true, force: true });
if (failed) { console.log(`readings-released: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`readings-released: ${checks} checks pass`);
