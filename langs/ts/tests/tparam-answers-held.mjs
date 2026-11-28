// (the lead, design/tparam-answers-held.md) A CALL'S PLACE NAMES THE ANSWER OF A GENERIC METHOD OF A VALUE THE UNIT HOLDS.
// tests/fixtures/tparam-answers-held (a package that runs node's own runner), unit `Api.runWith` (a new unit): the method
// asks its receiver's client `this.client.request<Resp>('update', ...)`, whose declared answer is a promise of the method's
// type parameter, builds an object of the file's own class from the reply, keeps the reply's id in a list of the receiver
// and hands the object to the callback. Without the rule the reply is lean's handle, the list then holds a handle no test
// restates, and the written test reaches 3 of 8 statements (7 of 15 mutants).
//   node tests/tparam-answers-held.mjs            green
//   node tests/tparam-answers-held.mjs --break    LEAN_BREAK=tparam-answers-held (red)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, 'tparam-answers-held'].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'tparam-answers-held', 'candidate.ts'), '--unit', 'Api.runWith', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
const recs = f.certificate?.newUnit?.records ?? [], t = recs.find((x) => x.kind === 'new:proposed-test') ?? null, st = t?.statements ?? {};
const said = JSON.stringify({verdict: f.verdict, dialect: t?.dialect ?? null, cases: t?.cases ?? null, reached: st.reached ?? null, listed: st.listed ?? null, missed: st.missed ?? null, check: t?.check ?? null, mutants: t?.mutants ? {planted: t.mutants.planted, killed: t.mutants.killed} : null}).slice(0, 500);
ok(!!t && st.listed > 0 && st.reached === st.listed, `the written test reaches every statement of the unit (${said})`);
ok(!!t && /Promise\.resolve\(\{ id: -?\d+, projects: \[/.test(String(t.text)), `the reply is restated by the type the call names: a record with a number and a list (${said})`);
ok(!!t && t.check?.passed === t.cases && t.check?.world === 0, `the written test passes under lean's runner model, every case (${said})`);
// (sites-own-budget, design/tparam-answers-held.md "The budget") the same unit in a class whose types pass lean's shape
// budget of 20000 nodes: 330 more fields, each typed by a record of 70 numbers, written to a temporary folder. The walk
// takes the holder lean already read and reads the site's return type in a budget of its own.
// LEAN_BREAK=sites-own-budget: the reply is lean's handle again (3 of 8 statements)
{
  const big = fs.mkdtempSync(path.join(os.tmpdir(), 'tparam-big-')), N = 330, M = 70;
  const src = fs.readFileSync(path.join(here, 'fixtures', 'tparam-answers-held', 'candidate.ts'), 'utf8'), marker = '  constructor(private readonly client: Client) {}\n';
  ok(src.includes(marker), 'the fixture holds the constructor line the large class is made after');
  fs.writeFileSync(path.join(big, 'package.json'), '{ "name": "lean-tparam-answers-held-big", "scripts": { "test": "node --test" } }\n');
  fs.writeFileSync(path.join(big, 'wide.ts'), Array.from({length: N}, (_, i) => `export interface Wide${i} { ${Array.from({length: M}, (_x, j) => `w${i}_${j}: number;`).join(' ')} }`).join('\n') + '\n');
  fs.writeFileSync(path.join(big, 'candidate.ts'), `import type { ${Array.from({length: N}, (_, i) => `Wide${i}`).join(', ')} } from "./wide.ts";\n` + src.replace(marker, marker + Array.from({length: N}, (_, i) => `  private wide${i}: Wide${i} | undefined;\n`).join('')));
  const statementsOf = (extra) => {
    const e = {...env, ...(extra ? {LEAN_BREAK: [env.LEAN_BREAK, extra].filter(Boolean).join(',')} : {})};
    const rr = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(big, 'candidate.ts'), '--unit', 'Api.runWith', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env: e, maxBuffer: 1 << 27});
    let g = null; try { g = JSON.parse(rr.stdout); } catch { g = {}; }
    return ((g.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null)?.statements ?? {};
  };
  const on = statementsOf(null), off = statementsOf('sites-own-budget');
  ok(on.listed > 0 && on.reached === on.listed, `a class whose types pass the shape budget: the written test still reaches every statement (reached ${on.reached} of ${on.listed})`);
  ok(BREAK || (off.listed > 0 && off.reached < off.listed), `the same class with the sites' own budget off: the reply is lean's handle again (reached ${off.reached} of ${off.listed})`);
  fs.rmSync(big, { recursive: true, force: true });
}
// (sites-declared-answer, design/tparam-answers-held.md "The declared answer") fixtures/tparam-answers-held/deep: the same
// unit, where lean first meets the client's type deep in another field's type (the receiver's set holds objects that
// hold the same client through two more records). The client's spec is read there, and the depth bound cuts the answer
// of its generic method to an opaque leaf: by the spec alone no call is a site (3 of 8 statements).
{
  const statementsOf = (extra) => {
    const e = {...env, ...(extra ? {LEAN_BREAK: [env.LEAN_BREAK, extra].filter(Boolean).join(',')} : {})};
    const rr = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'tparam-answers-held', 'deep', 'candidate.ts'), '--unit', 'Api.runWith', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env: e, maxBuffer: 1 << 27});
    let g = null; try { g = JSON.parse(rr.stdout); } catch { g = {}; }
    return ((g.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null)?.statements ?? {};
  };
  const on = statementsOf(null), off = statementsOf('sites-declared-answer');
  ok(on.listed > 0 && on.reached === on.listed, `a client first met deep in another field's type: the written test still reaches every statement (reached ${on.reached} of ${on.listed})`);
  ok(BREAK || (off.listed > 0 && off.reached < off.listed), `the same with the declared answer off: the cut spec names no type parameter and the reply is lean's handle (reached ${off.reached} of ${off.listed})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`tparam-answers-held: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break tparam-answers-held: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
