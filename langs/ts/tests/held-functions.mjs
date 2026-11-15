// (design/held-functions.md) a function lean drew inside a receiver's collection (a Set of listeners, `this.listeners{0}#fn`)
// that the unit calls is a mock of the written test, answering each call as lean's fake did, its calls asserted.
// --break: LEAN_BREAK=held-functions: the call of a held function is refused, so the loop body is no case of the test.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`held-functions: FAIL ${m}`); process.exit(1); } checks++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heldfn-'));
fs.writeFileSync(path.join(dir, 'emitter.ts'), `export class Emitter {
  private listeners!: Set<(e: number) => void>;
  emit(x: number): number {
    let n = 0;
    for (const l of this.listeners) { l(x + 1); n++; }
    return n;
  }
}
`);
const written = (extra) => {
  const out = path.join(dir, `${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'emitter.ts'), '--unit', 'Emitter.emit', '--n', '30', '--seed', '1', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')).records.find((r) => r.kind === 'new:proposed-test') ?? null; } catch { return null; }
};
const all = (t) => !!t && t.statements.reached === t.statements.listed;
const on = written(BREAK ? 'held-functions' : null);
ok(all(on) && /const input_this_listeners_0_fn = vi\.fn\(\)/.test(on.text ?? '') && /expect\(input_this_listeners_0_fn\)\.toHaveBeenNthCalledWith\(1, /.test(on.text ?? ''), `the Set's function is a mock of the test, the loop body a case, its call asserted (reached ${on?.statements?.reached} of ${on?.statements?.listed})`);
const off = written('held-functions');
ok(off && !all(off), `with the mechanism off the loop body is no case (reached ${off?.statements?.reached} of ${off?.statements?.listed})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`held-functions: ${checks} checks pass`);
