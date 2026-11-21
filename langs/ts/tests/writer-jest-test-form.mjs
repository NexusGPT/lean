// The module form of a written jest test (lane m-hard-survivors-writer-faults, design/jest-test-form.md). Three stand-in
// CommonJS packages (tests/pairs/jest_form_<case>), each with one new unit, read as pull requests (tests/pr-pair.mjs):
//   plain      no transform configured, no babel configuration, no own test: the test is written as CommonJS (require),
//              and with LEAN_BREAK=jest-test-form in the new syntax, as before (which jest cannot load: shown by the real
//              pinned runner in the sandbox, out of this file: scripts/jest_form_sandbox.py reads LEAN_FORM_DUMP)
//   transform  the config's transform takes .js files: the text is byte for byte the text with the rule removed
//   witness    a transform, and the package's own test uses require: the test follows it (require)
// LEAN_FORM_DUMP=<file>: every written test (pair, now and with the rule removed: file and text) as JSON, for that run.
//   node tests/writer-jest-test-form.mjs      exit 0 when every check holds
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-writer-jest-test-form-'));
const checks = [], dump = {};
const check = (name, ok, detail) => { checks.push({ name, ok: !!ok }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
async function written(pair, env = {}) {
  const pairChecks = await prPair(path.join(here, 'pairs', pair), { tmp, env: { ...env, LEAN_W1F_KEEP: '1' } });
  const work = path.join(tmp, `pr_${pair}${env.LEAN_BREAK ? '_break_' + env.LEAN_BREAK : ''}`);
  let report = null; try { report = JSON.parse(fs.readFileSync(path.join(work, 'report.json'), 'utf8')); } catch { report = null; }
  const tests = (report?.rows ?? []).filter((r) => r.file === 'src/sample.js').map((r) => ({ unit: r.unit, rec: (r.records ?? []).find((x) => x?.kind === 'new:proposed-test') ?? null, why: (r.records ?? []).map((x) => x?.reason).filter(Boolean)[0] ?? null }));
  return { pairChecks, tests: tests.filter((t) => t.rec).map((t) => ({ unit: t.unit, file: t.rec.file, text: t.rec.text })), none: tests.filter((t) => !t.rec).map((t) => `${t.unit}: ${t.why}`) };
}
const hasImport = (t) => /^[ \t]*import[ \t]+[\w$*{'"]/m.test(t);
const hasRequire = (t) => /(?<![\w$.])require\(/.test(t);
try {
  for (const pair of ['jest_form_plain', 'jest_form_transform', 'jest_form_witness']) {
    const now = await written(pair), old = await written(pair, { LEAN_BREAK: 'jest-test-form' });
    dump[pair] = { now: now.tests, old: old.tests };
    check(`${pair}: the pair reads`, now.pairChecks.every((c) => c.ok), now.pairChecks.filter((c) => !c.ok).map((c) => c.detail).join('; '));
    check(`${pair}: tests are written (the unit's and the module's)`, now.tests.length >= 1 && old.tests.length === now.tests.length, `${now.tests.length} now, ${old.tests.length} with the rule removed; none: ${now.none.join(' | ').slice(0, 300)}`);
    if (pair === 'jest_form_transform') {
      check(`${pair}: every text is byte for byte the text with the rule removed`, now.tests.every((t, i) => old.tests[i] && t.text === old.tests[i].text && t.file === old.tests[i].file));
      check(`${pair}: the texts keep the import form`, now.tests.every((t) => hasImport(t.text)));
    } else {
      check(`${pair}: every text is CommonJS (require, no import statement)`, now.tests.every((t) => hasRequire(t.text) && !hasImport(t.text)), now.tests.map((t) => t.file).join(', '));
      check(`${pair}: with the rule removed, the texts are in the import form`, old.tests.every((t) => hasImport(t.text)));
    }
  }
} finally {
  if (process.env.LEAN_FORM_DUMP) fs.writeFileSync(process.env.LEAN_FORM_DUMP, JSON.stringify(dump, null, 1));
  fs.rmSync(tmp, { recursive: true, force: true });
}
const bad = checks.filter((c) => !c.ok);
console.log(`writer-jest-test-form: ${checks.length - bad.length} of ${checks.length} checks hold${bad.length ? ' — FAILED' : ''}`);
process.exit(bad.length ? 1 : 0);
