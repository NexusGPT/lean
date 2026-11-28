// (the lead, design/reply-places.md) THE RE-DRAW'S TYPE GUARD READS THE PLACE OF A REPLY.
// tests/fixtures/reply-places/candidate.js, unit `sampleAxes` (a new unit of a plain script): each parameter is declared by
// a type name the file does not import (lean reads it as opaque: its value is lean's handle); the unit calls members of
// them, hands the replies to the module's own functions, loops three times and returns an object of the module's class.
// A method of that class marks its object when it is handed a function: lean's handle is callable, the test's literal is
// not, so the unit returns one value on the handle and another on the literal, and the case is re-drawn to the value the
// test's own run gives. The literal of a reply (`arg1.sample()#1.level()#1.mul()#1`) was a place the guard had not read:
// no re-draw, every returning case dropped, the `return` never reached.
//   node tests/reply-places.mjs            green
//   node tests/reply-places.mjs --break    LEAN_BREAK=reply-places (red)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, 'reply-places'].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'reply-places', 'candidate.js'), '--unit', 'sampleAxes', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
const recs = f.certificate?.newUnit?.records ?? [], t = recs.find((x) => x.kind === 'new:proposed-test') ?? null, st = t?.statements ?? {}, re = t?.reobserved ?? {};
const said = JSON.stringify({verdict: f.verdict, cases: t?.cases ?? null, reached: st.reached ?? null, listed: st.listed ?? null, missed: st.missed ?? null, check: t?.check ?? null, reobserved: {tried: re.tried, dropped: re.dropped, untyped: re.untyped ?? 0, redrawn: re.redrawn ?? 0, untypedFirst: re.untypedFirst ?? null}}).slice(0, 700);
const loopLost = (st.survivors ?? []).flatMap((s) => s.mutants ?? []).filter((m) => /^(operator \(<\)|loop-bound)/.test(m));
ok(!!t && st.listed > 0 && st.reached === st.listed, `the written test reaches every statement, the return past the loop too (${said})`);
ok(!!t && (re.redrawn ?? 0) >= 1 && !(re.untyped > 0), `the case that returns is re-drawn to the value its own run gives; no re-draw is refused for a place not read (${said})`);
ok(!!t && loopLost.length === 0, `a changed bound of the loop does not survive the written test (survivors of the loop's bound: ${JSON.stringify(loopLost)})`);
ok(!!t && t.check?.passed === t.cases && t.check?.world === 0, `the written test passes under lean's runner model, every case (${said})`);
// the guard itself, on hand-made places: a restated object (or list) literal at <place>, the parameter's type given
{
  const { literalPlaceRefused } = await import('../exec/new-test.mjs');
  const at = (p, spec, shape = 'object') => {
    const prior = process.env.LEAN_BREAK; if (BREAK) process.env.LEAN_BREAK = [prior, 'reply-places'].filter(Boolean).join(',');
    try { return literalPlaceRefused({ restatedObjects: new Map([[p, shape]]) }, { params: [{ spec }], defs: { held: { kind: 'service', members: { read: { kind: 'method', returns: { kind: 'record', fields: {} } } } } } }); }
    finally { if (BREAK) { if (prior === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = prior; } }
  };
  const svc = (returns) => ({ kind: 'service', members: { read: { kind: 'method', returns }, size: { kind: 'field', spec: { kind: 'number' } } } });
  const rec = { kind: 'record', fields: { rows: { spec: { kind: 'array', of: { kind: 'opaque' } } } } };
  ok(at('arg0.read()#1', svc(rec)) === null, `the reply of a method declared to return an object admits an object (${at('arg0.read()#1', svc(rec))})`);
  ok(at('arg0.read()#2', svc({ kind: 'promise', of: rec })) === null, `the reply of a method declared to return a promise of an object admits an object (${at('arg0.read()#2', svc({ kind: 'promise', of: rec }))})`);
  ok(at('arg0.read()#1.rows', svc(rec), 'list') === null, `a member of a reply is read below the declared return (${at('arg0.read()#1.rows', svc(rec), 'list')})`);
  ok(at('arg0.read()#1', { kind: 'ref', key: 'held' }) === null, `a named type's method is read through its definition (${at('arg0.read()#1', { kind: 'ref', key: 'held' })})`);
  ok(at('arg0.a.b()#1.c()#3', { kind: 'opaque' }) === null, `a reply below a type lean cannot resolve is any, at every depth (${at('arg0.a.b()#1.c()#3', { kind: 'opaque' })})`);
  ok(/admits none$/.test(String(at('arg0.read()#1', svc({ kind: 'number' })))), `the reply of a method declared to return a number admits no object (${at('arg0.read()#1', svc({ kind: 'number' }))})`);
  ok(/the writer has not read/.test(String(at('arg0.size()#1', svc(rec)))), `the reply of a member declared a number is a place not read (${at('arg0.size()#1', svc(rec))})`);
  ok(/the writer has not read/.test(String(at('arg0()#1', { kind: 'function' }))), `the reply of a function with no declared return is a place not read (${at('arg0()#1', { kind: 'function' })})`);
  ok(/the writer has not read$/.test(String(at('module:kit.Store#1', rec))), `a handle the load made stays a place not read (${at('module:kit.Store#1', rec)})`);
  // part 2: below the reply of a function of a module the unit's file imports (the unit's type record, `imports`)
  const mods = { 'kit/errors': { kind: 'service', name: 'kit/errors', members: { ensure: { kind: 'method', returns: { kind: 'record', fields: { cause: { spec: { kind: 'opaque' } } } } }, count: { kind: 'method', returns: { kind: 'number' } }, table: { kind: 'field', spec: rec } } }, kit: { kind: 'service', name: 'kit', members: {} } };
  const im = (p, shape = 'object') => {
    const prior = process.env.LEAN_BREAK; if (BREAK) process.env.LEAN_BREAK = [prior, 'reply-places'].filter(Boolean).join(',');
    try { return literalPlaceRefused({ restatedObjects: new Map([[p, shape]]) }, { params: [], defs: {} }, mods); }
    finally { if (BREAK) { if (prior === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = prior; } }
  };
  ok(im('module:kit/errors.ensure()#1') === null, `the reply of an imported function declared to return an object admits an object (${im('module:kit/errors.ensure()#1')})`);
  ok(im('module:kit/errors.ensure()#1.cause') === null, `a member of that reply is read below the declared return (${im('module:kit/errors.ensure()#1.cause')})`);
  ok(/admits none$/.test(String(im('module:kit/errors.count()#1'))), `the reply of an imported function declared to return a number admits no object (${im('module:kit/errors.count()#1')})`);
  ok(/the writer has not read$/.test(String(im('module:kit/errors.table'))), `a member of the module itself, no reply on the way, stays a place not read (${im('module:kit/errors.table')})`);
  ok(/the writer has not read$/.test(String(im('module:other.make()#1'))), `the reply of a module the file does not import stays a place not read (${im('module:other.make()#1')})`);
  ok(/the writer has not read$/.test(String(im('new module:kit/errors.Store#1.update()#1.raw'))), `an object the load built stays a place not read, its replies too (${im('new module:kit/errors.Store#1.update()#1.raw')})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`reply-places: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break reply-places: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
