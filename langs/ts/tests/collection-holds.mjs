// The lead (design/collection-holds.md): a guard that asks a collection of the receiver for the call's own object
// (`this.live.has(item)`) opens when the search lets the collection hold that object; the change behind the guard shows.
// A guard that compares two objects by identity (`this.editor.document !== doc`) opens when the world's answer may be
// the input's very object (handle-identity-meets).
// --break: LEAN_BREAK=collection-holds, then handle-identity-meets: the bodies are never reached.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`collection-holds: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (body) => `export interface Item { dispose(): void; isLive(): boolean }
export class Pool {
  private live = new Set<Item>();
  release(item: Item): number {
    if (!this.live.has(item)) throw new Error('not live');
${body}
    return this.live.size;
  }
}
`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'holds-'));
fs.writeFileSync(path.join(dir, 'parent.ts'), unit('    this.live.delete(item);'));
fs.writeFileSync(path.join(dir, 'candidate.ts'), unit('    // the release no longer forgets the item'));
const run = (extra) => {
  const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'Pool.release', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const on = run(BREAK ? 'collection-holds' : null);
ok(on && on.verdict === 'WITNESS', `the collection holds the argument, the guard opens and the pair is told apart (verdict ${on?.verdict}: ${String(on?.reason ?? '').slice(0, 160)})`);
const off = run('collection-holds');
ok(off && off.verdict !== 'WITNESS', `with the mechanism off the body is not reached (verdict ${off?.verdict})`);
// two objects compared by identity: the world's answer may be the input's very object (handle-identity-meets)
const unit2 = (body) => `export interface Doc { text(): string }
export interface Editor { document: Doc }
export class Watch {
  constructor(private readonly editor: Editor) {}
  changed(doc: Doc): number {
    if (this.editor.document !== doc) return 0;
${body}
  }
}
`;
fs.writeFileSync(path.join(dir, 'parent.ts'), unit2('    return 1;'));
fs.writeFileSync(path.join(dir, 'candidate.ts'), unit2('    return 2;'));
const run2 = (extra) => {
  const out = path.join(dir, `verdict2-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'Watch.changed', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const on2 = run2(BREAK ? 'handle-identity-meets' : null);
ok(on2 && on2.verdict === 'WITNESS', `the world's answer is the input's object, the guard opens and the pair is told apart (verdict ${on2?.verdict}: ${String(on2?.reason ?? '').slice(0, 160)})`);
// a primitive looked up in the receiver's own empty Set
const unit3 = (body) => `export class Keys {
  private readonly allowed = new Set<string>();
  check(key: string): number {
    if (!this.allowed.has(key)) return 0;
${body}
  }
}
`;
fs.writeFileSync(path.join(dir, 'parent.ts'), unit3('    return key.length + 1;'));
fs.writeFileSync(path.join(dir, 'candidate.ts'), unit3('    return key.length + 2;'));
const run3 = (extra) => {
  const out = path.join(dir, `verdict3-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'Keys.check', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const on3 = run3(BREAK ? 'collection-holds' : null);
ok(on3 && on3.verdict === 'WITNESS', `the empty Set holds the looked-up text, the guard opens and the pair is told apart (verdict ${on3?.verdict}: ${String(on3?.reason ?? '').slice(0, 160)})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`collection-holds: ${checks} checks pass`);
