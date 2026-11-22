// (lane m-hard-survivors-read-parity, design/read-parity.md) lane B on two pairs, through check.mjs: the verdict is a
// count of a difference, never a time.
//   moved    the call `host.readAll(id)` in the unit's own file (parent) moves into a helper of another module (candidate):
//            the program reads the member once on both sides. Before the rule lean's call mark read it twice on the parent
//            when the world made it no function, a WITNESS of a read alone; with it the two sides agree (not WITNESS).
//   control  the candidate really reads the member twice (`const f = host.readAll; ... host.readAll(id)`): a WITNESS,
//            with the rule and without it.
// --break: LEAN_BREAK=read-parity, the moved pair is a WITNESS again (exit 0 when it is).
//   node tests/read-parity-pair.mjs      exit 0 when every check holds
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-read-parity-pair-'));
const HOST = 'export interface Host { readLive?: (id: string) => Promise<string[]>; readAll: (id: string) => Promise<string[]> }';
const write = (name, files) => { const d = path.join(dir, name); fs.mkdirSync(d, { recursive: true }); for (const [f, t] of Object.entries(files)) fs.writeFileSync(path.join(d, f), t); return d; };
const moved = write('moved', {
  'helper.ts': `${HOST}\nexport function readCurrent(host: Host, id: string): Promise<string[]> { return host.readAll(id); }\n`,
  'parent.ts': "import type { Host } from './helper';\nexport class Loader {\n  async load(host: Host, id: string): Promise<string[] | undefined> { return host.readAll(id); }\n}\n",
  'candidate.ts': "import { readCurrent, type Host } from './helper';\nexport class Loader {\n  async load(host: Host, id: string): Promise<string[] | undefined> { return readCurrent(host, id); }\n}\n",
});
const control = write('control', {
  'helper.ts': `${HOST}\n`,
  'parent.ts': "import type { Host } from './helper';\nexport class Loader {\n  async load(host: Host, id: string): Promise<string[] | undefined> { return host.readAll(id); }\n}\n",
  'candidate.ts': "import type { Host } from './helper';\nexport class Loader {\n  async load(host: Host, id: string): Promise<string[] | undefined> { const f = host.readAll; return host.readAll(id); }\n}\n",
});
const run = (d, brk) => {
  const out = path.join(d, `verdict${brk ? '-off' : ''}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, brk].filter(Boolean).join(',') };
  const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'Loader.load', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 600000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')).certificate.lanes.B.verdict; } catch { return `no verdict: exit ${r.status} ${String(r.stderr).slice(-200)}`; }
};
if (process.argv.includes('--break')) {
  const v = run(moved, 'read-parity');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`read-parity-pair --break: the moved pair is ${v} with the rule off`);
  process.exit(v === 'WITNESS' ? 0 : 1);
}
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const m = run(moved), mOff = run(moved, 'read-parity'), c = run(control), cOff = run(control, 'read-parity');
check('moved, rule off: a WITNESS (lean\'s second read)', mOff === 'WITNESS', mOff);
check('moved: with the rule the two sides agree (not a WITNESS)', m !== 'WITNESS' && !/no verdict/.test(m), m);
check('control: a program that really reads twice stays a WITNESS, with the rule', c === 'WITNESS', c);
check('control: and with the rule off', cOff === 'WITNESS', cOff);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`read-parity-pair: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
