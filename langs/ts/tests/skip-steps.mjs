// (lane h28-ask, design/skip-steps.md) A TRY SKIPPED FOR ITS OUTCOME IS STILL A STEP.
// tests/fixtures/skip-steps: `relay(src, dst)` (untyped) refuses what holds no symbol-keyed brand, then waits forever
// unless the sink's own state says closing; the candidate answers otherwise once closing. The search passes both brands
// in one try (world changes on the symbol keys) whose run never settles (an unsettled await: status skip); that try was
// dropped, so the state test past the brands was never met: ASK "no input reached the body".
//   1. WITNESS, its changes the two brands and the sink state `closing`
//   2. under LEAN_BREAK=skip-steps (the --break run) no witness: check 1 fails
//   node tests/skip-steps.mjs            green
//   node tests/skip-steps.mjs --break    LEAN_BREAK=skip-steps (red: check 1)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, 'skip-steps'].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url)), F = path.join(here, 'fixtures', 'skip-steps');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const r = spawnSync(process.execPath, ['--disallow-code-generation-from-strings', path.join(here, '..', 'check.mjs'), '--parent', path.join(F, 'parent.js'), '--candidate', path.join(F, 'candidate.js'), '--unit', 'relay', '--n', '30', '--seed', '1', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
let d = null; try { d = JSON.parse(r.stdout); } catch { d = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
const w = (d.certificate?.lanes?.B?.witnesses ?? [])[0] ?? null, ch = (w?.input?.changes ?? []).map(String);
ok(d.verdict === 'WITNESS' && ch.some((c) => /kInner\)\]\.mode = "closing"/.test(c)), `1. the state test past the brands is met on the skipped step: ${d.verdict}, changes ${JSON.stringify(ch).slice(0, 240)}`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`skip-steps: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break skip-steps: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
