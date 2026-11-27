// (the lead, design/call-memory.md) One call is bounded in memory. The unit walks a list and pushes what does not parse
// onto a second list; lane B also draws the SAME array for both parameters, and then the loop never ends. The parent
// pushes the string it read (nothing new is built: its call ends at its CPU bound); the head pushes a longer string
// each turn, and the strings fill the worker's heap before the CPU bound. With the rule the head's call is stopped at
// lean's memory bound (a clock cut named `call, memory`), the worker lives, and the draws go on to an input that shows
// the difference: WITNESS.
// (the lead, 27 Nov) THE WORKER HEAP OF THIS TEST IS 384 MB. With 1536 MB the off control met the call's time bound before the
// heap was full whenever the machine was loaded (the whole suite at 31 jobs: 1 red; 24 copies of this file at once: 21
// red of 24): the worker lived and the control did not show the rule. A smaller heap fills sooner (24 copies at once: 0 red of
// 24, and again at 40 copies); lean's own bound is a share of the heap's limit and moves with it.
//   node tests/call-memory.mjs            green
//   node tests/call-memory.mjs --break    LEAN_BREAK=call-memory: the worker dies on the heap, lane B is ASK (red)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const unit = (pushed) => `export function parseAll(items: string[], errors: string[]): number {
  let ok = 0;
  for (const s of items) {
    try {
      JSON.parse(s);
      ok++;
    } catch {
      errors.push(${pushed});
    }
  }
  return ok;
}
`;
const dir = fs.mkdtempSync(path.join(here, '..', '.call-memory-')); // beside the suite, as tests/allocation-bound.mjs
const run = (extra) => {
  const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(','), LEAN_WORKER_HEAP_MB: '384' };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'parseAll', '--n', '30', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 26 });
  try { const d = JSON.parse(fs.readFileSync(out, 'utf8')); return { verdict: d.verdict, B: d.certificate?.lanes?.B ?? {}, text: JSON.stringify(d) }; } catch { return { verdict: null, B: { reason: `no verdict: exit ${r.status} ${String(r.stderr).slice(-300)}` }, text: '' }; }
};
let on, off;
try {
  fs.writeFileSync(path.join(dir, 'parent.ts'), unit('s'));
  fs.writeFileSync(path.join(dir, 'candidate.ts'), unit('(s) + "x"'));
  on = run(BREAK ? 'call-memory' : null);
  off = BREAK ? null : run('call-memory');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
const said = (r) => `verdict ${r.verdict}; lane B ${r.B.verdict}: ${String(r.B.reason ?? '').slice(0, 220)}`;
ok(on.verdict === 'WITNESS', `the call that fills the heap is stopped at lean's memory bound and the draws go on to the difference (${said(on)})`);
ok(!/stopped on memory|heap out of memory|worker exited/.test(String(on.B.reason ?? '')), `the lane B worker is alive at the end (${said(on)})`);
if (off) ok(off.verdict !== 'WITNESS' && /stopped on memory: the lane B worker passed its heap limit/.test(String(off.B.reason ?? '')), `with the switch off the worker dies on the heap, so this pair does exercise the rule (${said(off)})`);
// The number of open guarded calls is put back by a call's end, never counted down: the engine's stop of a call runs no
// `finally` of a guarded call made inside it, so that inner call never ends in lean's code and the outer call's end is
// the end of both. The module's own functions, in a process of its own: an outer call opens, a call inside it opens
// and is stopped with it (no end), the outer call ends; no guarded call is open then.
const openAfter = (extra) => {
  const mod = pathToFileURL(path.join(here, '..', 'exec', 'call-memory.mjs')).href;
  const code = `import { callMemoryEnter, callMemoryLeave, callMemoryStateForTests } from ${JSON.stringify(mod)}; const outer = callMemoryEnter(); callMemoryEnter(); callMemoryLeave(outer); process.stdout.write(String(callMemoryStateForTests().depth));`;
  const r = spawnSync('node', ['--input-type=module', '-e', code], { env: { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') }, encoding: 'utf8', timeout: 60000 });
  return r.status === 0 ? r.stdout.trim() : `exit ${r.status} ${String(r.stderr).slice(-200)}`;
};
{ const got = openAfter(BREAK ? 'call-memory-count' : null); ok(got === '0', `a guarded call that was stopped inside a stopped call leaves no call open when the outer one ends (open after: ${got})`); }
if (!BREAK) { const got = openAfter('call-memory-count'); ok(got === '1', `counted down, one call stays open for good, so this case does exercise the rule (open after: ${got})`); }
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`call-memory: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break call-memory: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
