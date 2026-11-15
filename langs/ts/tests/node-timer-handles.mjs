// Lane q-world-tests (design/node-timer-handles.md): under a node test environment the sandbox's timers answer Node's
// Timeout (ref, unref, hasRef, refresh, close, the id as its primitive), so `setInterval(f, ms).unref()` runs and the
// change after it shows; under jsdom the browser's number stays (its `unref` is absent there too).
// --break: LEAN_BREAK=node-timer-handles: the number, `h.unref is not a function` on every input.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`node-timer-handles: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (k) => `export function beat(ms: number): number {
  const h = setInterval(() => {}, ms);
  h.unref();
  clearInterval(h);
  return ms > 5 ? ${k} : 0;
}
`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'node-timers-'));
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'timers-fixture', type: 'module', devDependencies: { vitest: '^3.0.0' } }));
const config = (kind) => fs.writeFileSync(path.join(dir, 'vitest.config.ts'), `import { defineConfig } from 'vitest/config';\nexport default defineConfig({ test: { environment: '${kind}' } });\n`);
fs.writeFileSync(path.join(dir, 'parent.ts'), unit(1));
fs.writeFileSync(path.join(dir, 'candidate.ts'), unit(2));
const run = (extra, tag) => {
  const out = path.join(dir, `verdict-${tag}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'beat', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--out', out], { cwd: dir, env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
config('node');
const on = run(BREAK ? 'node-timer-handles' : null, 'on');
ok(on && on.verdict === 'WITNESS', `node environment: the interval's handle is a Timeout, unref() runs, the pair is told apart (verdict ${on?.verdict}: ${String(on?.reason ?? '').slice(0, 160)})`);
const off = run('node-timer-handles', 'off');
ok(off && off.verdict !== 'WITNESS', `with the mechanism off every input throws at unref() (verdict ${off?.verdict})`);
config('jsdom');
const dom = run(null, 'dom');
ok(dom && dom.verdict !== 'WITNESS', `jsdom environment: the browser's number stays, unref() throws there as in a browser (verdict ${dom?.verdict})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`node-timer-handles: ${checks} checks pass`);
