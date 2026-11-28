// (helper h28-notcause, design/creation-gates.md) THE GATES ON THE WAY TO A CALLBACK LEAD THE SEARCH INTO IT.
// tests/fixtures/creation-gates/dispatch, unit `handle`: a command dispatcher with 24 command branches; the connect
// command reads its id through a coercion (`String(args?.id ?? '').trim()`), throws when it is empty, and hands an async
// callback to a local helper. Inside the callback's catch the parent calls the world (`detachRuntime(ctx, id)`, line
// 126) and the candidate does not. The statement is reached only past the gates that make the callback (the command,
// the id), and the id lives on an optional parameter the drawn inputs leave out.
//   node tests/creation-gates.mjs            green
//   node tests/creation-gates.mjs --break    LEAN_BREAK=creation-gates,coerced-chains,chain-absent-keys (red)
//   node tests/creation-gates.mjs --break=<one name>   that switch alone (the pair turns PASS-bounded under each)
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const ONE = (process.argv.find((a) => a.startsWith('--break=')) ?? '').slice('--break='.length);
const BREAK = process.argv.includes('--break') || !!ONE;
const NAMES = ONE ? [ONE] : ['creation-gates', 'coerced-chains', 'chain-absent-keys'];
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, ...NAMES].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, 'fixtures', 'creation-gates', 'dispatch');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
// part 1: the pair, lane B with its search
const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'candidate.ts'), '--parent', path.join(dir, 'parent.ts'), '--unit', 'handle', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
const where = f.witness?.where ?? null, st = f.certificate?.lanes?.B?.bound?.search?.statements ?? {};
const said = JSON.stringify({verdict: f.verdict, field: where?.field ?? null, parentLine: where?.lines?.parent?.start ?? null, completed: st.completed ?? null, notReached: st.notReached ?? null, reason: f.certificate?.lanes?.B?.reason ?? null}).slice(0, 600);
ok(f.verdict === 'WITNESS', `the pair is a WITNESS (${said})`);
ok(where?.lines?.parent?.start === 126 && /detachRuntime/.test(String(where?.lines?.parent?.text ?? '')), `the witness stands at the dropped call, parent line 126 (${said})`);
ok((st.completed ?? []).some((x) => x.side === 'parent' && x.line === 126), `the search completes the statement inside the callback (${said})`);
// part 2: the chains themselves, on the fixture's own text
{
  const prior = process.env.LEAN_BREAK; if (BREAK) process.env.LEAN_BREAK = [prior, ...NAMES].filter(Boolean).join(',');
  try {
    const { ts } = await import('../common.mjs');
    const { guardChains, placeSteps } = await import('../exec/search.mjs');
    const src = fs.readFileSync(path.join(dir, 'parent.ts'), 'utf8'), text = 'await detachRuntime(ctx, id);', start = src.indexOf(text);
    const sf = ts.createSourceFile('parent.ts', src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const chains = guardChains(sf, 'handle', [], [], [{ tag: 's0', start, end: start + text.length }]).get('s0') ?? [];
    const has = (c) => chains.some((x) => x.join('.') === c);
    ok(has('param:1'), `a gate on the way to the callback (the command compare) is a container of the statement (${JSON.stringify(chains)})`);
    ok(has('param:2.id'), `a coerced read (String(args?.id ?? '').trim()) is read at args.id (${JSON.stringify(chains)})`);
    const absent = chains.filter((x) => x[0] === 'param:2');
    ok(absent.length === 1 && absent[0].join('.') === 'param:2.id', `the optional parameter's chain is the one key the gate reads (${JSON.stringify(chains)})`);
  } finally { if (BREAK) { if (prior === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = prior; } }
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`creation-gates: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
