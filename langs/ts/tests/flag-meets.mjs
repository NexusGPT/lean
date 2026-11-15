// p-reach-guards (design/flag-meets.md): a gate on flag tests (`const isIndex = usage & INDEX; if (isIndex && !isStorage)`)
// opens when the search gives the flag-holding operand the bits that turn a test (`v | F`, `v & ~F`; every flag or none
// when the flag is a handle of the world); the change behind the gate shows. Drawn numbers hold both high bits (a
// negative) or neither (a small or boundary value), so no draw opens it.
// --break: LEAN_BREAK=flag-meets: the body is never reached.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`flag-meets: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (body) => `export const Usage = { INDEX: 1 << 22, STORAGE: 1 << 23 };
/**
 * @param {{ size: number }} attr - the attribute.
 * @param {number} usage - the usage flags.
 */
export function widen(attr, usage) {
  let data = attr.size;
  const isIndex = (usage & Usage.INDEX);
  const isStorage = (usage & Usage.STORAGE);
  if (isIndex && !isStorage) {
${body}
  }
  return data;
}
`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flag-meets-'));
fs.writeFileSync(path.join(dir, 'parent.js'), unit('    data = data + 1;'));
fs.writeFileSync(path.join(dir, 'candidate.js'), unit('    data = data + 2;'));
const run = (extra) => {
  const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.js'), '--candidate', path.join(dir, 'candidate.js'), '--unit', 'widen', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const on = run(BREAK ? 'flag-meets' : null);
ok(on && on.verdict === 'WITNESS', `the operand takes the INDEX bit, the gate opens and the pair is told apart (verdict ${on?.verdict}: ${String(on?.reason ?? '').slice(0, 160)})`);
const off = run('flag-meets');
ok(off && off.verdict !== 'WITNESS', `with the mechanism off the body is not reached (verdict ${off?.verdict})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`flag-meets: ${checks} checks pass`);
