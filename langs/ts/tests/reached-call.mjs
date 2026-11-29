// (helper h30-catch, design/arm-steps.md, design/answer-echo.md) A CLEANUP CALL DROPPED IN A CATCH IS REACHED AND SHOWN.
// tests/fixtures/reached-call/dispatch, unit `route`: an op dispatcher of 17 branches; the `open_link` branch (the
// fourth) reads its key through a coercion, throws when it is empty, and hands an async callback to a same-file helper.
// Inside the callback's catch the parent calls the same-file `closeSlot(h, key)` (line 109) and the candidate does
// not. `closeSlot` removes the slot `openSlot` stored under the key the world's `open(key)` answered. Three rules:
//   arm-steps    a try that left a target arm its entry ran (a meet of an earlier op's compare) is no step, so the
//                search stays in the open_link branch and sets the key (without it: PASS-bounded, line 109 unreached)
//   call-past    a reached changed statement that is a call alone opens past reach (without it: the search stops on reach)
//   answer-echo  past reach, a text leaf of a world call's answer takes the call's text argument, so the slot stored
//                under the answer's key is the one the callee looks up (without it: reached, no difference)
//   node tests/reached-call.mjs            green
//   node tests/reached-call.mjs --break    LEAN_BREAK=arm-steps,answer-echo,call-past (red)
//   node tests/reached-call.mjs --break=<one name>   that switch alone (red)
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const ONE = (process.argv.find((a) => a.startsWith('--break=')) ?? '').slice('--break='.length);
const BREAK = process.argv.includes('--break') || !!ONE;
const NAMES = ONE ? [ONE] : ['arm-steps', 'answer-echo', 'call-past'];
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, ...NAMES].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, 'fixtures', 'reached-call', 'dispatch');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
// part 1: the pair, lane B with its search, on seed 1 (the statement reached last: past reach) and seed 2 (two other
// targets of the hunk stay unreached: the echo comes from the reached call statement, past reach never opens)
for (const seed of ['1', '2']) {
  const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'candidate.ts'), '--parent', path.join(dir, 'parent.ts'), '--unit', 'route', '--n', '30', '--seed', seed, '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
  let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
  const b = f.certificate?.lanes?.B?.bound ?? {}, where = f.witness?.where ?? null, st = b.search?.statements ?? {};
  const said = JSON.stringify({seed, verdict: f.verdict, field: where?.field ?? null, hunk: b.hunks?.[0]?.verdict ?? null, stop: b.search?.stop ?? null, tried: b.search?.tried ?? null, completed: st.completed ?? null}).slice(0, 600);
  ok(f.verdict === 'WITNESS', `the pair is a WITNESS (${said})`);
  ok(b.hunks?.[0]?.verdict === 'witness', `the dropped call's hunk holds the witness (${said})`);
  ok((st.completed ?? []).some((x) => x.side === 'parent' && x.line === 109), `the search completes the dropped call, parent line 109 (${said})`);
  ok(where?.field === 'heap', `the two sides differ in what the cleanup removes (the holder's slots) (${said})`);
}
// part 2: the echo on a hand-made world (a typed answer's text member, an untyped member answered undefined)
{
  const prior = process.env.LEAN_BREAK; if (BREAK) process.env.LEAN_BREAK = [prior, ...NAMES].filter(Boolean).join(',');
  try {
    const { answerEchoes } = await import('../exec/run.mjs');
    const world = { trace: [{ op: 'call', path: 'svc.open', args: ['k1', 3] }, { op: 'call', path: 'svc.list', args: [] }], cache: new Map([['svc.open()#1', { site: { key: 'zz', n: 1 } }], ['svc.open()#1.tag', undefined], ['svc.list()#1', { a: 'x' }]]) };
    const got = answerEchoes(world), text = JSON.stringify(got.map((c) => [c.at, c.value]));
    ok(got.some((c) => JSON.stringify(c.at) === JSON.stringify(['world', 'svc.open()#1', 'site', 'key']) && c.value === 'k1'), `a text member of the answer takes the call's text argument (${text})`);
    ok(got.some((c) => JSON.stringify(c.at) === JSON.stringify(['world', 'svc.open()#1.tag']) && c.value === 'k1'), `a member the world answered undefined takes it too (${text})`);
    ok(!got.some((c) => String(c.at[1]).startsWith('svc.list')), `a call with no text argument gives no echo (${text})`);
    ok(got.every((c) => c.meet && c.echo), `an echo is a meet change marked echo (${text})`);
  } finally { if (BREAK) { if (prior === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = prior; } }
}
// part 3: a reached call alone opens past reach (guardChains `<tag>!`), on the fixture's own text
{
  const prior = process.env.LEAN_BREAK; if (BREAK) process.env.LEAN_BREAK = [prior, ...NAMES].filter(Boolean).join(',');
  try {
    const { ts } = await import('../common.mjs');
    const { guardChains } = await import('../exec/search.mjs');
    const src = fs.readFileSync(path.join(dir, 'parent.ts'), 'utf8'), text = 'await closeSlot(h, key);', start = src.indexOf(text);
    const sf = ts.createSourceFile('parent.ts', src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const out = guardChains(sf, 'route', [], [], [{ tag: 's0', start, end: start + text.length }]);
    ok(out.has('s0!'), `the dropped call statement opens past reach (${JSON.stringify([...out.keys()])})`);
  } finally { if (BREAK) { if (prior === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = prior; } }
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`reached-call: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
