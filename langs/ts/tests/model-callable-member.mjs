// Lane q-world-tests (design/model-callable-member.md): a model row's module (uuid) answers a member the version lean
// carries lacks (uuid 10+'s `v7`) by the recording proxy, as a vendored row does: the call is a world ask, the unit runs
// past it and its change shows. --break: LEAN_BREAK=model-callable-member: `v7 is not a function` on every input.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`model-callable-member: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (tag) => `import { v4, v7 } from 'uuid';
export function tag(x: number): string {
  const id = v7();
  const other = v4();
  return x > 0 ? \`${tag}:\${typeof id}:\${other.length}\` : 'neg';
}
`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'model-member-'));
fs.writeFileSync(path.join(dir, 'parent.ts'), unit('pos'));
fs.writeFileSync(path.join(dir, 'candidate.ts'), unit('POS'));
const run = (extra) => {
  const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'tag', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const on = run(BREAK ? 'model-callable-member' : null);
ok(on && on.verdict === 'WITNESS', `uuid's v7, which the vendored uuid lacks, is the world's handle: the unit returns and the pair is told apart (verdict ${on?.verdict}: ${String(on?.reason ?? '').slice(0, 160)})`);
const off = run('model-callable-member');
ok(off && off.verdict !== 'WITNESS', `with the mechanism off every input throws at v7() (verdict ${off?.verdict})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`model-callable-member: ${checks} checks pass`);
