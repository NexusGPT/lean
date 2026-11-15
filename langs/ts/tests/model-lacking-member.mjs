// q-unreached (design/model-lacking-member.md): a package lean answers by a model row (uuid: its vendored 9.0.1 under a
// seeded crypto) may be imported at a later version whose member the model's copy lacks (`v7` of uuid 10+): the member
// is the recording proxy's, so its call is a world ask and the changed code past it runs; before, it was undefined and
// every input threw `(0, uuid_1.v7) is not a function` before the change.
// --break: LEAN_BREAK=model-lacking-member: every input throws before the change.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`model-lacking-member: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (body) => `import { v4, v7 } from 'uuid';
export function label(name: string, size: number): string {
  const id = v7();
  const other = v4();
  if (size > 3) {
${body}
  }
  return name + other.length;
}
`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'model-lacking-member-'));
fs.writeFileSync(path.join(dir, 'parent.ts'), unit('    return name + ":" + size;'));
fs.writeFileSync(path.join(dir, 'candidate.ts'), unit('    return name + "/" + size;'));
const run = (extra) => {
  const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'label', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const on = run(BREAK ? 'model-lacking-member' : null);
ok(on && on.verdict === 'WITNESS', `the lacking member is a world ask, the change runs and the pair is told apart (verdict ${on?.verdict}: ${String(on?.reason ?? '').slice(0, 200)})`);
const off = run('model-lacking-member');
ok(off && off.verdict !== 'WITNESS', `with the mechanism off every input throws before the change (verdict ${off?.verdict}: ${String(off?.reason ?? '').slice(0, 160)})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`model-lacking-member: ${checks} checks pass`);
