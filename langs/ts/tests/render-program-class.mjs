// (lane h28-ask, design/render-program-class.md) AN OBJECT OF A CLASS OF THE PROGRAM IS READ WHOLE, ITS TAG NAMED.
// tests/fixtures/render-program-class: writer.js holds a class whose prototype names its kind (Symbol.toStringTag) and
// whose state is a symbol-keyed own field; the unit `pipeAll` returns an object of it. Before the rule the render marked
// every object whose tag is not Object's and that is no box, view or weak collection as unreadable ({ $unreadable }),
// and lane B claimed no same: two versions written apart (a loop by index against a loop by value) read ASK.
//   1. parent.js against same.js (equal, written apart): lane B is no ASK and names no unreadable kind (PASS-bounded)
//   2. hidden.js against hidden2.js (a class with a private field `#written`): ASK naming HiddenWriter, as before
//   3. parent.js against candidate.js (the candidate drops a call that sets the state): WITNESS, as before
//   node tests/render-program-class.mjs            green
//   node tests/render-program-class.mjs --break    LEAN_BREAK=render-program-class (red: check 1)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, 'render-program-class'].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url)), F = path.join(here, 'fixtures', 'render-program-class');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const run = (parent, candidate) => {
  const r = spawnSync(process.execPath, ['--disallow-code-generation-from-strings', path.join(here, '..', 'check.mjs'), '--parent', path.join(F, parent), '--candidate', path.join(F, candidate), '--unit', 'pipeAll', '--n', '30', '--seed', '1', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
  let d = null; try { d = JSON.parse(r.stdout); } catch { d = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
  const B = d.certificate?.lanes?.B ?? {};
  return {verdict: d.verdict, b: B.verdict ?? null, reason: String(B.reason ?? d.reason ?? '')};
};
{ const x = run('parent.js', 'same.js'); ok(x.b !== 'ASK' && x.verdict === 'PASS-bounded' && !/cannot read/.test(x.reason), `1. equal versions written apart, an object of a class of the program returned: ${x.verdict}, lane B ${x.b}: ${x.reason.slice(0, 160)}`); }
{ const x = run('hidden.js', 'hidden2.js'); ok(x.verdict === 'ASK' && /holds HiddenWriter/.test(x.reason), `2. a class with a private field keeps the mark: ${x.verdict}, lane B ${x.b}: ${x.reason.slice(0, 160)}`); }
{ const x = run('parent.js', 'candidate.js'); ok(x.verdict === 'WITNESS', `3. the state set apart is a difference: ${x.verdict}, lane B ${x.b}`); }
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`render-program-class: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break render-program-class: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
