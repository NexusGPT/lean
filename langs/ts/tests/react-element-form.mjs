// (lane m-tail-proof, design/react-element-form.md) A unit that returns a React element: the written test reads the runner's
// element into lean's form (ELEMENT_FORM) and asserts it against lean's tree, the key as React holds it (a string).
// --break: LEAN_BREAK=react-element-form, lean's form asserted on the runner's element as before: red.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'react-element-form'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
const { ELEMENT_FORM, elementForm } = await import('../exec/new-test.mjs');
let checks = 0;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'elform-'));
const ok = (c, m) => { if (!c) { console.error(`react-element-form: FAIL ${m}`); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(1); } checks++; };
const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); };
// React's element, as react/jsx-runtime makes it (React 19: the transitional symbol; a key is a string; children in props)
const el = (type, key, props) => ({ $$typeof: Symbol.for('react.transitional.element'), type, key: key === null ? null : String(key), ref: null, props });
try {
  // the reading itself, on React's element shape: host tag, function component, fragment, key, children rules
  function Cell() { return null; }
  const real = el('tr', null, { className: 'row', children: [el(Cell, 0, { row: 1, col: 0 }), el(Cell, 1, { row: 1, col: 1 }), null, false, 7, el(Symbol.for('react.fragment'), null, { children: 'x' })] });
  const read = new Function(`return ${ELEMENT_FORM};`)()(real);
  const lean = { $el: 'tr', props: { className: 'row' }, children: [{ $el: { $component: 'Cell' }, props: { row: 1, col: 0, key: 0 }, children: [] }, { $el: { $component: 'Cell' }, props: { row: 1, col: 1, key: 1 }, children: [] }, '7', { $el: '', props: {}, children: ['x'] }] };
  ok(JSON.stringify(read) === JSON.stringify(elementForm(lean)), `React's element read into lean's form equals lean's tree with React's key (${JSON.stringify(read)} | ${JSON.stringify(elementForm(lean))})`);
  // (m-hard-ask) children are read as kidsOf reads them (patch.mjs): one child that is no list is a one-element list, on
  // lean's tree (elementForm), on lean's form read in the runner (ELEMENT_FORM: lean's runner model returns that form) and
  // on React's element
  const reading = new Function(`return ${ELEMENT_FORM};`)();
  const oneLean = { $el: 'p', props: {}, children: { $el: 'b', props: {}, children: 'x' } };
  const oneWant = JSON.stringify({ $el: 'p', props: {}, children: [{ $el: 'b', props: {}, children: ['x'] }] });
  ok(JSON.stringify(elementForm(oneLean)) === oneWant, `one child read as a list by elementForm (${JSON.stringify(elementForm(oneLean))})`);
  ok(JSON.stringify(reading(oneLean)) === oneWant, `one child of lean's form read as a list by ELEMENT_FORM (${JSON.stringify(reading(oneLean))})`);
  ok(JSON.stringify(reading(el('p', null, { children: el('b', null, { children: 'x' }) }))) === oneWant, 'one child of React\'s element read as a list');
  ok(elementForm({ $el: { $provider: 'Ctx' }, props: {}, children: [] }) === null, 'a tag of lean\'s world (a provider) has no reading');
  // the writer, on a pull request
  git('init', '-q');
  write('package.json', JSON.stringify({ name: 'element-form-fixture', private: true, type: 'module', scripts: { test: 'vitest run' }, dependencies: { react: '^19.0.0' }, devDependencies: { vitest: '^4.0.0' } }));
  write('src/other.js', 'export const two = 2;\n');
  git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
  write('src/cells.jsx', "export function Cell({ row, col }) {\n  return <td>{`r${row}c${col}`}</td>;\n}\nexport function Row({ row }) {\n  return <tr>{[0, 1].map((c) => <Cell key={c} row={row} col={c} />)}</tr>;\n}\n");
  git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
  const rows = await prReport({ repo: tmp, base, head, n: 10, dafnySeconds: 5, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
  const rec = (unit) => (rows.find((r) => r.file === 'src/cells.jsx' && r.unit === unit)?.records ?? []).find((r) => r.kind === 'new:proposed-test');
  const row = rec('Row');
  ok(row && typeof row.text === 'string', `a test of Row is written (${JSON.stringify(rows.filter((r) => r.file === 'src/cells.jsx').map((r) => [r.unit, r.verdict, (r.records ?? []).map((x) => [x.kind, x.reason ?? x.phase ?? ''])]))})`);
  const line = row.text.split('\n').find((l) => /expect\(.*Row\(/.test(l)) ?? '';
  ok(line.includes('(function leanElement(v)'), `the outcome is read into lean's form (${line.slice(0, 200)})`);
  ok(/key: "0"/.test(line) && /key: "1"/.test(line) && !/key: 0\b/.test(line), `the key as React holds it, a string (${line.slice(-260)})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`react-element-form: ${checks} checks pass`);
process.exit(0);
