// (the lead, design/held-refs.md) TWO PLACES THE SEARCH MADE ONE OBJECT ARE ONE OBJECT IN THE WRITTEN TEST.
// tests/fixtures/method-kinds/candidate.ts, unit `AutoInsert.onDidChangeTextDocument` (a new unit): it returns early
// unless the document of the host's active editor is the very document of its argument
// (`activeEditor?.document !== document`, line 20; the host is a package absent at the checkout, stubbed whole). The
// search makes the two one object (`module:editor-host.window.activeTextEditor.document := ref:arg0.document`); the test
// wrote the argument's document as an empty object of its own, so on the test's inputs the unit returned at line 21 and
// every case past it was dropped at re-observation (10 of 15), with the changes of line 24 not separated.
//   node tests/held-refs.mjs            green
//   node tests/held-refs.mjs --break    LEAN_BREAK=held-refs (red)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, 'held-refs'].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'method-kinds', 'candidate.ts'), '--unit', 'AutoInsert.onDidChangeTextDocument', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
const recs = f.certificate?.newUnit?.records ?? [], t = recs.find((x) => x.kind === 'new:proposed-test') ?? null, st = t?.statements ?? {}, re = t?.reobserved ?? {};
const said = JSON.stringify({verdict: f.verdict, cases: t?.cases ?? null, reached: st.reached ?? null, listed: st.listed ?? null, unseparated: st.unseparated ?? null, check: t?.check ?? null, mutants: {planted: t?.mutants?.planted ?? null, killed: t?.mutants?.killed ?? null}, reobserved: {tried: re.tried, dropped: re.dropped}}).slice(0, 600);
ok(!!t && /document: stub_editor_host\.window\.activeTextEditor\.document\b/.test(String(t.text)), `a case of the test hands the unit the stub's own document as its argument's document (${said})`);
ok(!!t && re.dropped === 0, `no case is dropped at re-observation (${said})`);
ok(!!t && (st.unseparated ?? []).length === 0 && !(st.survivors ?? []).some((s) => s.line === 24), `the statement past the identity guard is separated: no seeded change of line 24 survives (${said})`);
ok(!!t && t.check?.passed === t.cases && t.check?.world === 0, `the written test passes under lean's runner model, every case (${said})`);
// the naming itself: a place of a package the load stubs, as the test reads it
{
  const { stubMemberExpr } = await import('../exec/new-test.mjs');
  const of = (p, loads = new Set(['editor-host', 'kit/parts']), dialect = 'vitest') => JSON.stringify(stubMemberExpr(p, loads, dialect));
  ok(of('module:editor-host.window.activeTextEditor.document') === '{"spec":"editor-host","expr":"stub_editor_host.window.activeTextEditor.document"}', `a member below a stubbed package is the stub's member (${of('module:editor-host.window.activeTextEditor.document')})`);
  ok(of('module:kit/parts.default.table') === '{"spec":"kit/parts","expr":"stub_kit_parts.table"}', `a member of the default export is read on the stub (${of('module:kit/parts.default.table')})`);
  ok(of('module:editor-host.workspace.open()#1') === 'null' && of('module:editor-host') === 'null', `the answer of a call and the package itself have no such name (${of('module:editor-host.workspace.open()#1')}, ${of('module:editor-host')})`);
  ok(of('module:other.window') === 'null' && of('arg0.document') === 'null', `a package the load does not stub and a place of an input have no such name (${of('module:other.window')}, ${of('arg0.document')})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`held-refs: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break held-refs: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
