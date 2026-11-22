// (lane m-hard-survivors-read-parity, design/read-parity.md, the realm) lane B through check.mjs on three pairs: the call
// of a non-function in the unit's own file (parent, a marked call) moved into a helper of another module (candidate, not
// marked). The program's own code decides: A, a member call inside a try whose catch returns four facts of the error
// (instanceof TypeError, its constructor, its prototype, Object.prototype.toString) and its text; B, the same for the
// identifier form; C, a member call not caught (the two sides' thrown values compared). With the rule the error is the
// program's realm's, as the engine's, on both sides: no WITNESS on any pair. Counts and verdicts only, no time.
// --break: LEAN_BREAK=not-callable-realm (the host's TypeError): B is a WITNESS again (exit 0 when it is).
//   node tests/read-parity-realm.mjs      exit 0 when every check holds
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-read-parity-realm-'));
const FACTS = 'function facts(e: any): string { return JSON.stringify([e instanceof TypeError, e?.constructor === TypeError, Object.getPrototypeOf(e) === TypeError.prototype, Object.prototype.toString.call(e), String(e?.message)]); }';
const write = (name, files) => { const d = path.join(dir, name); fs.mkdirSync(d, { recursive: true }); for (const [f, t] of Object.entries(files)) fs.writeFileSync(path.join(d, f), t + '\n'); return d; };
const A = write('A', {
  'helper.ts': 'export function callIt(h: any): unknown { return h.go(1); }',
  'parent.ts': `${FACTS}\nexport function unit(host: { go: number }): unknown { const h: any = host; try { return h.go(1); } catch (e) { return facts(e); } }`,
  'candidate.ts': `import { callIt } from './helper';\n${FACTS}\nexport function unit(host: { go: number }): unknown { try { return callIt(host); } catch (e) { return facts(e); } }`,
});
const B = write('B', {
  'helper.ts': 'const notFn: any = 3;\nexport function callIt(): unknown { return notFn(1); }',
  'parent.ts': `${FACTS}\nconst notFn: any = 3;\nexport function unit(n: number): unknown { try { return notFn(n); } catch (e) { return facts(e); } }`,
  'candidate.ts': `import { callIt } from './helper';\n${FACTS}\nexport function unit(n: number): unknown { try { return callIt(); } catch (e) { return facts(e); } }`,
});
const C = write('C', {
  'helper.ts': 'export function callIt(h: any): unknown { return h.go(1); }',
  'parent.ts': 'export function unit(host: { go: number }): unknown { const h: any = host; return h.go(1); }',
  'candidate.ts': "import { callIt } from './helper';\nexport function unit(host: { go: number }): unknown { return callIt(host); }",
});
const run = (d, brk) => {
  const out = path.join(d, `verdict${brk ? '-off' : ''}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, brk].filter(Boolean).join(',') };
  const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'unit', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 600000 });
  try { const v = JSON.parse(fs.readFileSync(out, 'utf8')); const w = v.witness ?? {}; return { verdict: v.certificate.lanes.B.verdict, parent: w.parent?.outcome ?? null, candidate: w.candidate?.outcome ?? null }; } catch { return { verdict: `no verdict: exit ${r.status} ${String(r.stderr).slice(-200)}` }; }
};
const j = (x) => JSON.stringify(x);
if (process.argv.includes('--break')) {
  const b = run(B, 'not-callable-realm');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`read-parity-realm --break: B with the host's TypeError: ${j(b)}`);
  process.exit(b.verdict === 'WITNESS' ? 0 : 1);
}
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const a = run(A), b = run(B), c = run(C);
check('A: a member call caught in the unit\'s file and in a helper: the same error facts, no WITNESS', a.verdict !== 'WITNESS' && !/no verdict/.test(a.verdict), j(a));
check('B: the identifier form: no WITNESS', b.verdict !== 'WITNESS' && !/no verdict/.test(b.verdict), j(b));
check('C: a call not caught: the two sides\' thrown values agree, no WITNESS', c.verdict !== 'WITNESS' && !/no verdict/.test(c.verdict), j(c));
fs.rmSync(dir, { recursive: true, force: true });
console.log(`read-parity-realm: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
