// (design/stated-collections.md) the test lean writes for a new unit states the content of a receiver's Set: its drawn
// elements are literals held below the read (`this.tracked{0}`, as a Map's values are), and an argument the Set holds is
// declared before the receiver's literal that holds it by name (`new Set([input_arg0])`).
// --break: LEAN_BREAK=stated-collections: the loop body over the Set and the code behind `this.live.has(item)` are no
// case of the written test.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`stated-collections: FAIL ${m}`); process.exit(1); } checks++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stated-'));
fs.writeFileSync(path.join(dir, 'pool.ts'), `export interface Item { size(): number; close(): void }
export class Pool {
  private tracked!: Set<Item>;
  private live!: Set<Item>;
  total(): number {
    let n = 0;
    for (const item of this.tracked) n += item.size();
    return n;
  }
  release(item: Item): number {
    if (!this.live.has(item)) throw new Error('not live');
    item.close();
    this.live.delete(item);
    return this.live.size;
  }
}
`);
const written = (unit, extra) => {
  const out = path.join(dir, `${unit}-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'pool.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')).records.find((r) => r.kind === 'new:proposed-test') ?? null; } catch { return null; }
};
const all = (t) => !!t && t.statements.reached === t.statements.listed;
const on = written('Pool.total', BREAK ? 'stated-collections' : null);
ok(all(on), `the Set's drawn elements are literals of the test, so a case runs the loop body (reached ${on?.statements?.reached} of ${on?.statements?.listed})`);
const off = written('Pool.total', 'stated-collections');
ok(off && !all(off), `with the mechanism off the loop body is no case (reached ${off?.statements?.reached} of ${off?.statements?.listed})`);
const on2 = written('Pool.release', BREAK ? 'stated-collections' : null);
ok(all(on2) && /new Set\(\[[^\]]*input_arg0/.test(on2.text ?? ''), `the receiver's Set holds the argument and the test states it (reached ${on2?.statements?.reached} of ${on2?.statements?.listed})`);
const off2 = written('Pool.release', 'stated-collections');
ok(off2 && !all(off2), `with the mechanism off the argument is used before its declaration and the case is dropped (reached ${off2?.statements?.reached} of ${off2?.statements?.listed})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`stated-collections: ${checks} checks pass`);
