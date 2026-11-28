// (design/held-spies.md) a callback the test spies that an answer holds (the receiver's Set holds the `listener` the unit
// added, read again by the unsubscribe function it hands out) is that spy in the answer, declared before the literals.
// --break: LEAN_BREAK=held-spies: the answer is a value no test restates, so the unit gets no test.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`held-spies: FAIL ${m}`); process.exit(1); } checks++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heldspy-'));
fs.writeFileSync(path.join(dir, 'hub.ts'), `export class Hub {
  private listeners!: Set<(x: number) => void>;
  subscribe(listener: (x: number) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
`);
const written = (extra) => {
  const out = path.join(dir, `${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'hub.ts'), '--unit', 'Hub.subscribe', '--n', '30', '--seed', '1', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')).records.find((r) => r.kind === 'new:proposed-test') ?? null; } catch { return null; }
};
const on = written(BREAK ? 'held-spies' : null);
ok(on && on.statements.reached === on.statements.listed && /const input_arg0_fn = vi\.fn\(\);/.test(on.text ?? '') && /self\.subscribe\(input_arg0_fn\)/.test(on.text ?? ''), `the spied listener the Set holds is the spy, declared first, and the test reaches every statement (reached ${on?.statements?.reached} of ${on?.statements?.listed})`);
const off = written('held-spies');
ok(!off || off.statements.reached < off.statements.listed, `with the mechanism off the unit gets no test that reaches every statement (${off ? `reached ${off.statements.reached} of ${off.statements.listed}` : 'no test'})`);
// (the recorder dialects, the lead, 28 Nov, design/held-spies.md) the same unit in a package that runs node's own runner:
// the spy is a recorder written by hand, declared before the literals with its record and its answers.
// LEAN_BREAK=held-spies-recorder: the answer is a value no test restates there, as before
const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'heldspy-node-'));
fs.copyFileSync(path.join(dir, 'hub.ts'), path.join(dir2, 'hub.ts'));
fs.writeFileSync(path.join(dir2, 'package.json'), '{ "name": "lean-held-spies-node-runner", "scripts": { "test": "node --test" } }\n');
const written2 = (extra) => {
  const out = path.join(dir2, `${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir2, 'hub.ts'), '--unit', 'Hub.subscribe', '--n', '30', '--seed', '1', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')).records.find((r) => r.kind === 'new:proposed-test') ?? null; } catch { return null; }
};
const rec = written2(BREAK ? 'held-spies' : null);
ok(rec && rec.dialect === 'node:test' && rec.statements.reached === rec.statements.listed && /const input_arg0_fnCalls(?:: unknown\[\]\[\])? = \[\];/.test(rec.text ?? '') && /self\.subscribe\(input_arg0_fn\)/.test(rec.text ?? '') && rec.check?.passed === rec.cases, `node's runner: the listener the Set holds is the recorder, declared first, the test reaches every statement and passes under lean's runner model (${rec ? `${rec.dialect}, reached ${rec.statements?.reached} of ${rec.statements?.listed}, check ${JSON.stringify(rec.check)}` : 'no test'})`);
const recOff = written2('held-spies-recorder');
ok(!recOff || recOff.statements.reached < recOff.statements.listed, `node's runner, the recorder rule off: no test that reaches every statement (${recOff ? `reached ${recOff.statements.reached} of ${recOff.statements.listed}` : 'no test'})`);
fs.rmSync(dir2, { recursive: true, force: true });
fs.rmSync(dir, { recursive: true, force: true });
console.log(`held-spies: ${checks} checks pass`);
