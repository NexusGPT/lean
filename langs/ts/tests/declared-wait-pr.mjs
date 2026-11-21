#!/usr/bin/env node
// Lane m-hard-ask-declared-wait, end to end (design/built-handover.md): a whole pr.mjs run on a stand-in repository of its
// own whose new unit's load asks a workspace member (`w`, its built entry absent), so its first attempt is held for a second
// attempt that waits for the checker's built output (--built-parent, --built-candidate). Under LEAN_BUDGET_CLOCK=cpu, in a
// session of its own, the stall window scaled to 4 s (LEAN_STALL_SECONDS, a test-only option of pr.mjs):
//   late:  the test writes built.done 4 s after the worker declares the wait (progress.json), past the stall window, before
//          the wait's bound (LEAN_BUILT_WAIT_SECONDS 90): the worker is not ended, the second attempt runs with the built
//          output (rows.stop.realAttempts.built.arrived), and the held unit's row is no "worker ended" row
//   never: no built.done, the bound 14 s: the attempt runs without it, with the words "was not ready after 14 s"
//   under LEAN_BREAK=declared-wait (the lean before): the late case's worker is ended as stalled, and the held row says
//          it waited for the built output
//   node tests/declared-wait-pr.mjs            green
//   node tests/declared-wait-pr.mjs --break    the late case run under the switch must be red
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'declared-wait-pr-')));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const put = (root, rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const repoOf = (name) => {
  const repo = path.join(top, name);
  const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
  put(repo, 'package.json', JSON.stringify({ name: 'app', private: true, workspaces: ['packages/*'] }));
  put(repo, 'packages/w/package.json', JSON.stringify({ name: 'w', main: 'dist/index.js' }));
  put(repo, 'packages/w/src/index.ts', 'export const object = (shape: Record<string, string>) => ({ shape, parse: () => ({ ok: true }) });\n');
  put(repo, '.gitignore', 'node_modules\ndist\n');
  put(repo, 'src/keep.ts', 'export const keep = 1;\n');
  git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
  const base = git('rev-parse', 'HEAD').stdout.trim();
  // the load checks the member's schema and throws under a stand-in, naming the member ('w'): the first attempt asks
  put(repo, 'src/guard.ts', "import { object } from 'w';\nif (object({}).parse({}).ok !== true) throw new Error(\"the member 'w' gave no schema\");\nexport function guardOk(n: number): number {\n  return n * 3;\n}\n");
  git('add', '-A'); git('commit', '-q', '-m', 'head');
  return { repo, base, head: git('rev-parse', 'HEAD').stdout.trim() };
};
// a side's built folder: the member's built entry, its manifest; built.done written by the caller (or never)
const builtOf = (dir) => { put(dir, 'packages/w/dist/index.js', "exports.object = (shape) => ({ shape, parse: () => ({ ok: true }) });\n"); fs.writeFileSync(path.join(dir, 'built.json'), JSON.stringify({ members: [{ name: 'w', folder: 'packages/w', wrote: ['packages/w/dist'], command: 'build', exit: 0 }] })); return dir; };
const run = (tag, fx, { waitS, doneAfterWaitMs, breaks = [] }) => new Promise((resolve) => {
  const parent = builtOf(path.join(top, `${tag}-built-parent`)), candidate = builtOf(path.join(top, `${tag}-built-candidate`)), runs = path.join(top, `runs-${tag}`), out = path.join(top, `${tag}.json`);
  const env = { ...process.env, LEAN_BUDGET_CLOCK: 'cpu', LEAN_STALL_SECONDS: '4', LEAN_BUILT_WAIT_SECONDS: String(waitS), LEAN_BREAK: [process.env.LEAN_BREAK, ...breaks].filter(Boolean).join(',') };
  const c = spawn(process.execPath, [path.join(here, '..', 'pr.mjs'), '--repo', fx.repo, '--base', fx.base, '--head', fx.head, '--json', out, '--out', path.join(top, `${tag}.md`), '--runs-dir', runs, '--fresh', '--n', '10', '--built-parent', parent, '--built-candidate', candidate], { cwd: fx.repo, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let err = ''; c.stderr.on('data', (d) => { err += d; }); c.stdout.on('data', () => {});
  let declaredAt = null, wrote = false;
  const watch = setInterval(() => { // the worker's declaration of the wait, read from its run folder's progress.json
    if (wrote || doneAfterWaitMs === null) return;
    let p = null; try { for (const d of fs.readdirSync(runs)) { const f = path.join(runs, d, 'progress.json'); if (fs.existsSync(f)) p = JSON.parse(fs.readFileSync(f, 'utf8')); } } catch { p = null; }
    if (!declaredAt && p?.phase === 'waiting for the built output') declaredAt = Date.now();
    if (declaredAt && Date.now() - declaredAt >= doneAfterWaitMs) { fs.writeFileSync(path.join(parent, 'built.done'), ''); fs.writeFileSync(path.join(candidate, 'built.done'), ''); wrote = true; }
  }, 200);
  c.on('close', () => { clearInterval(watch); let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; } resolve({ report: d, err, declaredAt, wrote }); });
});
const rowOf = (rep) => (rep?.rows ?? []).find((r) => r && String(r.file).endsWith('guard.ts') && r.unit === 'guardOk') ?? null;
const builtOfReport = (rep) => rep?.stop?.realAttempts?.built ?? null;
const lateTag = BREAK ? 'late-break' : 'late';
{
  const r = await run(lateTag, repoOf(lateTag), { waitS: 90, doneAfterWaitMs: 4000, breaks: BREAK ? ['declared-wait'] : [] });
  const row = rowOf(r.report), b = builtOfReport(r.report);
  console.log(`late: declared ${!!r.declaredAt}, built.done written ${r.wrote}; stop ${JSON.stringify(r.report?.stop?.reason ?? r.report?.stop ?? null).slice(0, 200)}; built ${JSON.stringify(b)}; held row ${JSON.stringify(row?.realAttempt ?? null).slice(0, 300)}; the unit's row ${JSON.stringify({ verdict: row?.verdict, coverage: row?.coverage, reason: String(row?.reason ?? '').slice(0, 300) })}`);
  ok(!!r.declaredAt && r.wrote, 'the worker declared the wait and the test wrote built.done after the stall window');
  ok(b?.arrived === true && (b.waitedS ?? 0) >= 4, `the second attempts ran with the built output, after a wait longer than the stall window (built ${JSON.stringify(b)})`);
  ok(!!row?.realAttempt && !/worker ended before the second attempt/.test(String(row.realAttempt.stop ?? '')), `the held unit's second attempt ran: no "worker ended" row (${JSON.stringify(row?.realAttempt ?? null).slice(0, 200)})`);
}
if (!BREAK) {
  const r = await run('never', repoOf('never'), { waitS: 14, doneAfterWaitMs: null });
  const b = builtOfReport(r.report), row = rowOf(r.report);
  console.log(`never: built ${JSON.stringify(b)}; held row ${JSON.stringify(row?.realAttempt ?? null).slice(0, 300)}`);
  ok(b?.arrived === false && /was not ready after 14 s: the attempt ran without it/.test(JSON.stringify(r.report?.stop ?? {}) + JSON.stringify(row ?? {})), `no built.done: the attempt runs without it at the bound, with the existing words (built ${JSON.stringify(b)})`);
  ok(!!row?.realAttempt && !/worker ended before the second attempt/.test(String(row.realAttempt.stop ?? '')), `no built.done: the second attempt still ran (${JSON.stringify(row?.realAttempt ?? null).slice(0, 200)})`);
}
fs.rmSync(top, { recursive: true, force: true });
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`declared-wait-pr: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break declared-wait: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
