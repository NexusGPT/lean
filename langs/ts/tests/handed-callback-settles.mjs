// Lane q-world-tests (design/handed-callback-settles.md): a call of a package the run lacks that ran a callback it was
// handed (a lock's `acquire(key, async () => { config = await build(); })`) is awaited after the callback's promise, so the
// unit reads what its callback wrote and its change after the call shows.
// --break: LEAN_BREAK=handed-callback-settles: the answer settles at once, `config` is still null on every input.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`handed-callback-settles: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (k) => `import AsyncLock from 'async-lock';
const lock = new AsyncLock();
let config: { on: boolean } | null = null;
export async function read(x: number): Promise<number> {
  config = null;
  await lock.acquire('config', async () => {
    await Promise.resolve();
    config = { on: x > 0 };
  });
  return config!.on ? ${k} : 0;
}
`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'handed-settles-'));
fs.writeFileSync(path.join(dir, 'parent.ts'), unit(1));
fs.writeFileSync(path.join(dir, 'candidate.ts'), unit(2));
const run = (extra) => {
  const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'read', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const on = run(BREAK ? 'handed-callback-settles' : null);
ok(on && on.verdict === 'WITNESS', `the lock's answer settles after the callback, the unit reads what it wrote and the pair is told apart (verdict ${on?.verdict}: ${String(on?.reason ?? '').slice(0, 160)})`);
const off = run('handed-callback-settles');
ok(off && off.verdict !== 'WITNESS', `with the mechanism off the config is null after the await on every input (verdict ${off?.verdict})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`handed-callback-settles: ${checks} checks pass`);
