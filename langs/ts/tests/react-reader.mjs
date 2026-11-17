#!/usr/bin/env node
// (lane r3-react-reader, design/react-element-form.md) Two ways a written test met React in the runner and lean's world
// did not (the cp11-a pass, react and Checkmate):
//   1. an element held inside a returned record (`{ title, body: <p/> }`) was asserted in lean's form ({ $el, props,
//      children }) where the runner's React returns its own element: the reader (ELEMENT_FORM) now walks plain records,
//      in the vitest and the jest dialect;
//   2. a unit whose own body calls a React hook was called plainly in a stated case, which throws outside a render in the
//      runner ("Cannot read properties of null (reading 'useMemo')"): no stated case is written, and the refusal says so
//      (with no react-dom installed on the way up, no observed test either).
//   node langs/ts/tests/react-reader.mjs            green
//   node langs/ts/tests/react-reader.mjs --break    red (LEAN_BREAK=element-in-record,hooks-stated: as before)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'element-in-record', 'hooks-stated'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
const { ELEMENT_FORM, elementForm } = await import('../exec/new-test.mjs');
let bad = 0, checks = 0;
const say = (c, m) => { checks++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); };
const el = (type, key, props) => ({ $$typeof: Symbol.for('react.transitional.element'), type, key: key === null ? null : String(key), ref: null, props });
// the reading itself: a record holding React's element reads as the record holding lean's tree
{
  const read = new Function(`return ${ELEMENT_FORM};`)()({ title: 'a', body: el('p', null, { children: 'a' }), n: 1 });
  const lean = elementForm({ title: 'a', body: { $el: 'p', props: {}, children: ['a'] }, n: 1 });
  say(lean !== null && JSON.stringify(read) === JSON.stringify(lean), `a record holding React's element is read into lean's form field by field (${JSON.stringify(read)} | ${JSON.stringify(lean)})`);
}
for (const dialect of ['vitest', 'jest']) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `react-reader-${dialect}-`));
  const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
  const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); };
  try {
    git('init', '-q');
    write('package.json', JSON.stringify({ name: `react-reader-${dialect}`, private: true, type: 'module', scripts: { test: dialect === 'jest' ? 'jest' : 'vitest run' }, dependencies: { react: '^19.0.0' }, devDependencies: dialect === 'jest' ? { jest: '^29.0.0' } : { vitest: '^4.0.0' } }));
    write('src/other.js', 'export const two = 2;\n');
    git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
    write('src/card.jsx', "import { useMemo } from 'react';\nexport function card(title) {\n  return { title, body: <p>{title}</p> };\n}\nexport function useDouble(x) {\n  return useMemo(() => x * 2, [x]);\n}\n");
    git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
    const rows = await prReport({ repo: tmp, base, head, n: 10, dafnySeconds: 5, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
    const recs = (unit) => rows.find((r) => r.file === 'src/card.jsx' && r.unit === unit)?.records ?? [];
    const t = recs('card').find((r) => r.kind === 'new:proposed-test');
    const line = (t?.text ?? '').split('\n').find((l) => /expect\(.*card\(/.test(l)) ?? '';
    say(!!t && t.dialect === dialect, `${dialect}: a test of card is written (${t ? t.dialect : JSON.stringify(recs('card').map((r) => [r.kind, r.reason ?? '']))})`);
    say(line.includes('(function leanElement(v)'), `${dialect}: card's record that holds an element is read into lean's form (${line.slice(0, 160)})`);
    say(!!t && t.check && t.check.failed === 0 && t.check.passed > 0, `${dialect}: the written test passes in lean's runner model (${JSON.stringify(t?.check)})`);
    const h = recs('useDouble'), ht = h.find((r) => r.kind === 'new:proposed-test'), hc = h.find((r) => r.kind === 'new:coverage' && r.phase === 'test');
    const plain = !!ht && /useDouble\(/.test(ht.text ?? '') && !ht.observed;
    say(!plain && /calls a React hook/.test(hc?.reason ?? ''), `${dialect}: useDouble, which calls useMemo, gets no plain stated call and the refusal says why (${ht ? (ht.observed ? 'observed test' : 'stated test') : 'no test'}; ${String(hc?.reason ?? '').slice(0, 220)})`);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`react-reader: ${checks} checks, ${bad ? bad + ' FAILED' : 'all pass'}`);
process.exit(bad ? 1 : 0);
