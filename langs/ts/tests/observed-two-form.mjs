#!/usr/bin/env node
// (lane r3-observed-two-form) The pair entries marked `orObserved` (tests/records-match.mjs) take the refusal or the
// observed-in-runner test that replaced it (the lead's 42f43a21bd), and only when that test names the same surface.
// Each marked entry of tests/pairs is run as the suite runs it (check.mjs --candidate ... --n 30), then read three ways:
//   as written                  the observed form matches (form "observed")
//   its surface mutated         one name of each wanted reason changed (mutateSurface): no match, so the check can fail
//   strict                      as under LEAN_BREAK=observed-in-runner: the observed form is not taken
// and once more on a run under LEAN_BREAK=observed-in-runner: the refusal itself matches, strict.
//   node langs/ts/tests/observed-two-form.mjs
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { recordsMatch, mutateSurface } from './records-match.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), pairs = path.join(here, 'pairs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-two-form-'));
const run = (d, want, brk) => {
  const out = path.join(tmp, `${path.basename(d)}_${want.unit}_${brk ? 'b' : 'n'}.json`);
  spawnSync('node', [path.join(root, 'check.mjs'), '--candidate', path.join(d, want.file), '--unit', want.unit, '--n', '30', ...(want.project ? [] : ['--no-project']), '--out', out], { cwd: root, encoding: 'utf8', env: { ...process.env, LEAN_SEARCH: '1', LEAN_BREAK: brk ? 'observed-in-runner' : '' }, maxBuffer: 1 << 26 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')).certificate?.newUnit?.records ?? []; } catch { return []; }
};
const mutated = (want) => ({ ...want, records: (want.records ?? []).map((w) => (w.kind === 'new:coverage' && typeof w.reason === 'string' ? { ...w, reason: mutateSurface(w.reason) } : w)), ...(typeof want.orObserved === 'string' ? { orObserved: mutateSurface(want.orObserved) } : {}) });
let bad = 0, entries = 0;
const say = (ok, what) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`); };
for (const name of fs.readdirSync(pairs).sort()) {
  const f = path.join(pairs, name, 'expect.json'); if (!fs.existsSync(f)) continue;
  for (const want of JSON.parse(fs.readFileSync(f, 'utf8')).candidateOnly ?? []) {
    if (!want.orObserved) continue;
    entries++;
    const id = `${name} ${want.file} ${want.unit}`, recs = run(path.join(pairs, name), want, false);
    const a = recordsMatch(want, recs), m = recordsMatch(mutated(want), recs), s = recordsMatch(want, recs, { strict: true });
    say(a.ok && a.form === 'observed', `${id}: the observed test names the wanted surface (${a.form ?? 'no match'})`);
    say(!m.ok, `${id}: with its surface mutated (${JSON.stringify((mutated(want).records ?? []).filter((w) => w.reason).map((w) => w.reason).concat(typeof want.orObserved === 'string' ? [mutateSurface(want.orObserved)] : [])).slice(0, 120)}) the check fails`);
    say(!s.ok, `${id}: strict, the observed form is not taken`);
    const rb = run(path.join(pairs, name), want, true), b = recordsMatch(want, rb, { strict: true });
    say(b.ok && b.form === 'refusal', `${id}: under LEAN_BREAK=observed-in-runner the refusal itself matches (${b.ok ? b.form : JSON.stringify({ missing: b.missing, present: b.present }).slice(0, 160)})`);
  }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`observed-two-form: ${entries} entries, ${bad ? bad + ' FAILED' : 'all checks pass'}`);
process.exit(bad || !entries ? 1 : 0);
