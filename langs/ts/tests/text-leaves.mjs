// (design/text-leaves.md) A MEMBER THE UNIT, OR A CALLEE IT IS HANDED TO, READS AS A TEXT TAKES THE UNIT'S OWN TEXTS.
// Pairs (tests/fixtures/text-leaves, unit `readTag`, a world receiver of a declared class): the unit hands the
// receiver's text to a function of another file that scans it for a closing delimiter and throws when there is none;
// the changed statement (a dropped call on the receiver) lies past that scan.
//   callee_only        the text is handed only to the callee: no gate and no method of the unit reads it;
//   method_and_callee  the same, and the unit calls a text method on it in a fallback branch;
//   list_control       the member is a LIST of strings the callee indexes and slices: no text leaf, so the rule sets
//                      nothing there (the same verdict with and without it, and no try sets the list to a text).
// With the rule the search sets the text to one of the unit's own texts (the closing delimiter), the scan finds it and
// the dropped call is a trace difference: WITNESS. Without it every run leaves at the callee's throw: PASS-bounded.
//   node tests/text-leaves.mjs            green
//   node tests/text-leaves.mjs --break    LEAN_BREAK=text-leaves (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
import {worldMeetChanges} from '../exec/search.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'text-leaves'].filter(Boolean).join(',');
process.env.LEAN_MEASURE_SEARCH = '1';
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/text-leaves/', import.meta.url));
const pair = async (name) => {
  const f = await check({unit: 'readTag', parent: path.join(here, name, 'parent.ts'), candidate: path.join(here, name, 'candidate.ts'), n: 30, seed: 1, project: false});
  const s = f.certificate?.lanes?.B?.bound?.search ?? {};
  const w = f.witness ?? null;
  return {verdict: f.verdict, reason: String(f.reason ?? '').slice(0, 160), changes: w?.input?.changes ?? null, source: w?.input?.source ?? null,
    tries: (s.trace ?? []).map((t) => String(t[6] ?? '')), ends: (s.trace ?? []).map((t) => String(t[7] ?? ''))};
};
const said = (r) => JSON.stringify({...r, tries: r.tries.slice(0, 6), ends: r.ends.slice(0, 3)}).slice(0, 420);
for (const name of ['callee_only', 'method_and_callee']) {
  const r = await pair(name);
  ok(r.verdict === 'WITNESS', `${name}: the dropped call past the callee's scan is reached and differs (${said(r)})`);
  ok(r.source === 'search' && (r.changes ?? []).some((c) => c.startsWith('world arg0.text = ')), `${name}: the recipe sets the text to one of the unit's texts (${said(r)})`);
  ok(r.tries.some((c, i) => c === 'world arg0.text = ")"' && /differs: trace@/.test(r.ends[i])), `${name}: the try that sets the closing delimiter differs in the trace (${said(r)})`);
}
{ const on = await pair('list_control');
  ok(!on.tries.some((c) => /^world arg0\.parts = "/.test(c)), `list_control: a list of strings is no text leaf (${said(on)})`);
  if (!BREAK) { process.env.LEAN_BREAK = 'text-leaves'; const off = await pair('list_control'); delete process.env.LEAN_BREAK;
    ok(on.verdict === off.verdict, `list_control: the same verdict with and without the rule (on ${on.verdict}, off ${off.verdict})`); } }
// the change itself (search.mjs worldMeetRead)
const texts = {keys: ['text'], params: [], strings: [')', '', 'wide)']};
const leaves = [{path: 'arg0.text', keys: [], value: 'tok'}, {path: 'arg0.pos', keys: [], value: 3}, {path: 'arg0.label', keys: [], value: 'tok'}, {path: 'arg1', keys: ['text'], value: 'tok'}];
const got = worldMeetChanges(leaves, [], new Set(), null, texts).map((c) => `${c.at.join('.')}=${JSON.stringify(c.value)}`);
if (!BREAK) {
  ok(JSON.stringify(got) === JSON.stringify(['world.arg0.text=")"', 'world.arg0.text=""', 'world.arg0.text="wide)"', 'world.arg1.text=")"', 'world.arg1.text=""', 'world.arg1.text="wide)"']), `a string leaf under a text key takes each text, by its path's last member or its last key; a number or another key takes none (${JSON.stringify(got)})`);
  ok(worldMeetChanges([{path: 'arg0.text', keys: [], value: ')'}], [], new Set(), null, texts).every((c) => c.value !== ')'), 'a leaf already holding a text does not take it again');
  ok(worldMeetChanges(leaves, [], new Set(), null, null).length === 0, 'no text leaves: no change');
} else ok(got.length === 0, 'with the rule off no leaf takes a text');
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`text-leaves: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break text-leaves: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
