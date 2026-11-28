// (helper h29-typed, design/typed-member-places.md) A MEMBER OF A WORLD ANSWER HAS A PLACE.
// tests/fixtures/typed-member-places/pick, unit `planView`: the unit unpacks `chosenId` from the answer of an imported
// function's call (`const { chosenId, limit, busy } = useChooser(plan)`); the world answers it with one typed record
// whose `chosenId` is truthy on every draw, and the changed compare sits in the callback the unit returns only when
// `chosenId` is falsy. The search's world change at the member's place (`useChooser()#1`, key `chosenId`) to null
// turns the gate.
//   node tests/typed-member-places.mjs            green
//   node tests/typed-member-places.mjs --break    LEAN_BREAK=typed-member-places (red: the pair is PASS-bounded)
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const NAMES = ['typed-member-places'];
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, ...NAMES].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, 'fixtures', 'typed-member-places', 'pick');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
// part 1: the pair, lane B with its search, typed by the fixture's own project
const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'candidate.ts'), '--parent', path.join(dir, 'parent.ts'), '--unit', 'planView', '--n', '30', '--project', path.join(dir, 'tsconfig.json'), '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 28, timeout: 240000});
let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
const input = f.witness?.input ?? null, changes = Array.isArray(input?.changes) ? input.changes : [];
const said = JSON.stringify({verdict: f.verdict, input, reason: f.certificate?.lanes?.B?.reason ?? null}).slice(0, 600);
ok(f.verdict === 'WITNESS', `the pair is a WITNESS (${said})`);
ok(changes.some((c) => /^world module:\.\/hooks\/useChooser\.js\.useChooser\(\)#1\.chosenId = null$/.test(String(c))), `the witness is the search's change of the member at the answer's place (${said})`);
// part 2: the chains themselves, on the fixture's own text and on a local function of the same shape
{
  const prior = process.env.LEAN_BREAK; if (BREAK) process.env.LEAN_BREAK = [prior, ...NAMES].filter(Boolean).join(',');
  try {
    const { ts } = await import('../common.mjs');
    const { guardChains } = await import('../exec/search.mjs');
    const chainsOf = (name, src, text) => { const start = src.indexOf(text); const sf = ts.createSourceFile(name, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS); return guardChains(sf, 'planView', [], [], [{ tag: 's0', start, end: start + text.length }]).get('s0') ?? []; };
    const src = fs.readFileSync(path.join(dir, 'parent.ts'), 'utf8');
    const chains = chainsOf('parent.ts', src, '`+${s.added}`');
    const member = chains.find((x) => x.join('.') === 'useChooser().chosenId');
    ok(!!member, `the gate on the member is a container of the statement (${JSON.stringify(chains)})`);
    ok(member?.world === 'module:./hooks/useChooser.js.useChooser()#1', `the member's chain carries the answer's world place (${JSON.stringify(member?.world ?? null)})`);
    // a function of the file's own (no import) answers no world: its chain carries no place
    const local = src.replace(/^import .*$/m, 'function useChooser(plan: any) { return { chosenId: plan.title, limit: 1, busy: false }; }');
    const lc = chainsOf('local.ts', local, '`+${s.added}`').find((x) => x.join('.') === 'useChooser().chosenId');
    ok(!!lc && lc.world === undefined, `a local function's answer has no world place (${JSON.stringify(lc ?? null)}, ${JSON.stringify(lc?.world ?? null)})`);
  } finally { if (BREAK) { if (prior === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = prior; } }
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`typed-member-places: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
