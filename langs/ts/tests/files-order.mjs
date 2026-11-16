// (lane m-speed, the lead's step 1 of the order of units, 2026-11-16) the order pr.mjs gives a pull request's changed
// units (wholeFilesFirst, design/whole-files-first.md): a file finished before the next, the files with the fewest changed
// units first, changed units before callers, with a pool of two workers.
//   1. files of 8, 3 and 1 changed units (the 8-unit file first in the ledger), a budget of 4 units: the 1- and 3-unit files
//      are fully reached; with LEAN_BREAK=whole-files-first (the ledger's order) no file is
//   2. a budget that holds every unit: each row's verdict fields (file, unit, lines, verdict, coverage, decision, reason,
//      caller, the witness's input, arguments and replay) are byte-equal with and without the switch (the order changes which units
//      a budget reaches, never a verdict)
//   node tests/files-order.mjs           the checks (exit 0)
//   node tests/files-order.mjs --break   the order removed: check 1 fails (exit 1)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'files-order-'));
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const dir = path.join(tmp, 'repo'); fs.mkdirSync(dir);
const git = (args) => { const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr}`); return r.stdout.trim(); };
git(['init', '-q']); git(['config', 'user.email', 'm-speed@lean']); git(['config', 'user.name', 'm-speed']);
const fns = (prefix, n, k) => Array.from({ length: n }, (_, i) => `export function ${prefix}${i}(x: number): number { return x * ${i + 2} + ${k}; }\n`).join('');
const write = (k) => { fs.writeFileSync(path.join(dir, 'a.ts'), fns('a', 8, k)); fs.writeFileSync(path.join(dir, 'b.ts'), fns('b', 3, k)); fs.writeFileSync(path.join(dir, 'c.ts'), fns('c', 1, k)); };
write(1); git(['add', '.']); git(['commit', '-q', '-m', 'base']); const base = git(['rev-parse', 'HEAD']);
write(2); git(['commit', '-q', '-am', 'head']); const head = git(['rev-parse', 'HEAD']);
const run = (name, off, budget) => {
  const out = path.join(tmp, name); fs.mkdirSync(out);
  const env = { ...process.env }; env.LEAN_BREAK = [process.env.LEAN_BREAK, off ? 'whole-files-first' : null].filter(Boolean).join(','); if (!env.LEAN_BREAK) delete env.LEAN_BREAK;
  const p = spawnSync(process.execPath, [path.join(lean, 'pr.mjs'), '--repo', dir, '--base', base, '--head', head, '--n', '8', '--dafny-seconds', '5', '--no-project', '--fresh', '--unit-jobs', '2', ...(budget ? ['--unit-budget', String(budget)] : []),
    '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json')], { env, encoding: 'utf8', timeout: 900000 });
  let rep = null; try { rep = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { rep = null; }
  if (!rep) console.log(`no report from ${name}: pr.mjs exit ${p.status} ${(p.stderr ?? '').trim().split('\n').slice(-3).join(' | ').slice(0, 400)}`);
  return rep;
};
const full = (rep) => { const by = new Map(); for (const r of rep?.rows ?? []) if (/^[abc]\d$/.test(r.unit)) { const f = by.get(r.file) ?? []; f.push(r); by.set(r.file, f); } return [...by].filter(([, v]) => v.every((r) => r.coverage !== 'skipped:budget')).map(([f]) => f).sort().join(' '); };
const on4 = run('on4', BREAK, 4), off4 = BREAK ? null : run('off4', true, 4);
ok(full(on4) === 'b.ts c.ts', `a budget of 4 units, files of 8, 3 and 1 units, two workers: the 1- and 3-unit files are fully reached (${full(on4) || 'none'})`);
if (!BREAK) {
  ok(full(off4) === '', `the same with the ledger's order (LEAN_BREAK=whole-files-first): no file fully reached (${full(off4) || 'none'})`);
  const onAll = run('onAll', false, null), offAll = run('offAll', true, null);
  // the verdict of each row, as the checker keeps it (instruments_lean.py's kept fields, the witness's input and arguments):
  // the certificate's run folder paths and its timings differ between any two runs, so they are not compared
  const rowsOf = (rep) => JSON.stringify((rep?.rows ?? []).map((r) => ({ file: r.file, unit: r.unit, lines: r.lines, verdict: r.verdict, coverage: r.coverage, decision: r.decision ?? null, reason: r.reason ?? null, caller: r.caller ?? null, witness: r.witness ? { input: r.witness.input ?? null, args: r.witness.args ?? null, replayed: r.witness.replayed ?? null } : null })));
  const diffs = []; const walk = (a, b, at) => { if (JSON.stringify(a) === JSON.stringify(b)) return; if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], `${at}.${k}`); return; } if (diffs.length < 12) diffs.push(`${at}: ${JSON.stringify(a)?.slice(0, 80)} | ${JSON.stringify(b)?.slice(0, 80)}`); };
  walk(JSON.parse(rowsOf(onAll)), JSON.parse(rowsOf(offAll)), 'rows'); for (const d of diffs) console.log(`  differs ${d}`);
  if (process.env.FILES_ORDER_KEEP) { fs.writeFileSync(path.join(process.env.FILES_ORDER_KEEP, 'onAll.json'), JSON.stringify(onAll, null, 1)); fs.writeFileSync(path.join(process.env.FILES_ORDER_KEEP, 'offAll.json'), JSON.stringify(offAll, null, 1)); }
  ok(onAll && offAll && rowsOf(onAll) === rowsOf(offAll) && full(onAll) === 'a.ts b.ts c.ts', `a budget that holds every unit: each row's verdict fields are byte-equal with and without the switch (${rowsOf(onAll).length} and ${rowsOf(offAll).length} bytes; ${(onAll?.rows ?? []).length} rows)`);
}
fs.rmSync(tmp, { recursive: true, force: true });
if (failed) { console.log(`files-order: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`files-order: ${checks} checks pass`);
