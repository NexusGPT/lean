// (helper h30-catch, design/arm-steps.md) A TRY THAT LEFT A TARGET ARM IS NO STEP: THE SEARCH STAYS IN THE CHANGED BRANCH.
// tests/fixtures/arm-steps/dispatch, unit `route`: an op dispatcher of 17 branches; the `open_link` branch (the fourth)
// reads its key through a coercion, throws when it is empty, and hands an async callback to a same-file helper. Inside
// the callback's catch the parent calls `closeSlot(h, key)` (line 109) and the candidate does not. The drawn start
// that takes the open_link branch throws at its key guard; a meet of an earlier op's compare takes the run into that
// op's branch, where it runs longer. Kept as a step, it holds the search there and line 109 is never completed.
//   node tests/arm-steps.mjs            green
//   node tests/arm-steps.mjs --break    LEAN_BREAK=arm-steps (red)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, 'arm-steps'].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, 'fixtures', 'arm-steps', 'dispatch');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
for (const seed of ['1', '2']) {
  const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'candidate.ts'), '--parent', path.join(dir, 'parent.ts'), '--unit', 'route', '--n', '30', '--seed', seed, '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
  let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
  const b = f.certificate?.lanes?.B?.bound ?? {}, st = b.search?.statements ?? {};
  const said = JSON.stringify({seed, verdict: f.verdict, hunk: b.hunks?.[0]?.verdict ?? null, stop: b.search?.stop ?? null, tried: b.search?.tried ?? null, completed: st.completed ?? null}).slice(0, 600);
  ok((st.completed ?? []).some((x) => x.side === 'parent' && x.line === 109), `the search completes the dropped call, parent line 109 (${said})`);
  ok(!!b.hunks?.[0]?.verdict && b.hunks[0].verdict !== 'unreached', `the dropped call's hunk is reached (${said})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`arm-steps: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
