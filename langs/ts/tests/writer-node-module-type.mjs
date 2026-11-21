// The written test of a new unit, loaded by node's own loader (the node:test row's `loader`), under the package's module
// type (lane m-hard-survivors-writer-faults, design/node-module-type.md). Three stand-in packages, each with one new unit
// (tests/pairs/node_type_<type>): "type": "commonjs", "type": "module", and no type field. Each pair is read as a pull
// request (tests/pr-pair.mjs, work kept); the written test's text is then put at its place in the pair's checkout and run
// by node's own test runner (`node --test <file>`, this process's node, offline), so what node says is the evidence.
//   commonjs: node reads a .ts file of an explicit commonjs package as CommonJS, and the unit is written in module syntax:
//             no test form loads (an ES test cannot import its named exports, a CommonJS test cannot require it). After the
//             rule: no test, the reason names the package's type. With LEAN_BREAK=node-module-type: the test as before,
//             and node fails to load it ("Failed to load the ES module").
//   module, none (controls): a test is written, it imports the unit by its whole name, node runs it and it passes; its text
//             is the same with the rule removed.
//   node tests/writer-node-module-type.mjs      exit 0 when every check holds
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-writer-node-module-type-'));
const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };

// one pair: the row of calc.ts add, its proposed test (or none), and node's own run of that test in the pair's checkout
async function readPair(pair, env = {}) {
  const dir = path.join(here, 'pairs', pair);
  const pairChecks = await prPair(dir, { tmp, env: { ...env, LEAN_W1F_KEEP: '1' } });
  const work = path.join(tmp, `pr_${pair}${env.LEAN_BREAK ? '_break_' + env.LEAN_BREAK : ''}`);
  let report = null; try { report = JSON.parse(fs.readFileSync(path.join(work, 'report.json'), 'utf8')); } catch { report = null; }
  const row = (report?.rows ?? []).find((r) => r.file === 'calc.ts' && r.unit === 'add') ?? null;
  const records = row?.records ?? [];
  const proposed = records.find((x) => x?.kind === 'new:proposed-test') ?? null;
  let run = null;
  if (proposed?.text && proposed.file) {
    const repo = path.join(work, 'repo'), at = path.join(repo, proposed.file);
    fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, proposed.text);
    const r = spawnSync(process.execPath, ['--test', at], { cwd: repo, encoding: 'utf8', timeout: 60000, env: { ...process.env, NODE_OPTIONS: '' } });
    run = { exit: r.status, signal: r.signal, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
  }
  return { pairChecks, row, records, proposed, run };
}
const said = (x) => JSON.stringify(x.records.map((r) => r.reason ?? null).filter(Boolean)).slice(0, 400);
const firstError = (out) => (String(out ?? '').split('\n').find((l) => /Error|Warning: Failed|not ok/.test(l)) ?? '').trim().slice(0, 200);

try {
  const cjs = await readPair('node_type_commonjs');
  check('commonjs: the pair reads (calc.ts add NEW)', cjs.pairChecks.every((c) => c.ok), cjs.pairChecks.filter((c) => !c.ok).map((c) => c.detail).join('; '));
  check('commonjs: no test is written', !cjs.proposed, cjs.proposed ? `a test at ${cjs.proposed.file}` : '');
  check('commonjs: the record says the package declares commonjs', cjs.records.some((r) => /"type": "commonjs"/.test(String(r.reason ?? ''))), said(cjs));
  const cjsOld = await readPair('node_type_commonjs', { LEAN_BREAK: 'node-module-type' });
  check('commonjs, rule removed: a test is written', !!cjsOld.proposed, said(cjsOld));
  check('commonjs, rule removed: node fails to load it', cjsOld.run && cjsOld.run.exit !== 0 && /Failed to load the ES module/.test(cjsOld.run.out), cjsOld.run ? `exit ${cjsOld.run.exit}: ${firstError(cjsOld.run.out)}` : 'no run');
  for (const t of ['module', 'none']) {
    const now = await readPair(`node_type_${t}`), old = await readPair(`node_type_${t}`, { LEAN_BREAK: 'node-module-type' });
    check(`${t}: the pair reads (calc.ts add NEW)`, now.pairChecks.every((c) => c.ok), now.pairChecks.filter((c) => !c.ok).map((c) => c.detail).join('; '));
    check(`${t}: a test is written, importing the unit by its whole name`, now.proposed && /from '\.\/calc\.ts'/.test(now.proposed.text), now.proposed ? now.proposed.file : said(now));
    check(`${t}: node runs the written test and it passes`, now.run && now.run.exit === 0 && /(?:#|ℹ) pass [1-9]/.test(now.run.out) && /(?:#|ℹ) fail 0/.test(now.run.out), now.run ? `exit ${now.run.exit}: ${firstError(now.run.out)}` : 'no run');
    check(`${t}: the text is the same with the rule removed`, now.proposed && old.proposed && now.proposed.text === old.proposed.text, old.proposed ? '' : 'no test with the rule removed');
  }
  // the extensionless fault of the 20 Nov records (their lean predates node-import-form, 9840bc8e66): with that rule
  // removed the bare name comes back and node fails to resolve it; with it, the whole name above loads
  const bare = await readPair('node_type_module', { LEAN_BREAK: 'node-import-form' });
  // (first run of this check: lean's own self-check, which loads the test as node does since that commit, refuses the
  // bare name before it is proposed; so with the rule removed no test is proposed and the record names node's error)
  check('module, node-import-form removed: no test is proposed', !bare.proposed, bare.proposed ? bare.proposed.file : '');
  check('module, node-import-form removed: the self-check names node\'s resolution error', bare.records.some((r) => /ERR_MODULE_NOT_FOUND/.test(String(r.reason ?? ''))), said(bare));
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
const bad = checks.filter((c) => !c.ok);
console.log(`writer-node-module-type: ${checks.length - bad.length} of ${checks.length} checks hold${bad.length ? ' — FAILED' : ''}`);
process.exit(bad.length ? 1 : 0);
