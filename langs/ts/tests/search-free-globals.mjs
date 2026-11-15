// p-reach-guards (design/search-free-globals.md): a name both versions read undeclared (a platform global the host
// lacks, `GPUFlags.INDEX`) behind a gate only a search change opens (a world answer of a class, `array.constructor !==
// Uint16Array`): the search's try that threw its ReferenceError sets the name as the environment's fake and runs again,
// as a draw does, so the change past the read shows.
// --break: LEAN_BREAK=search-free-globals: every try past the gate throws the ReferenceError, the change is never seen.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`search-free-globals: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (n) => `/**
 * @param {Source} source - where the data comes from.
 */
export function pick(source) {
  const array = source.read().array;
  if (array.constructor !== Uint16Array) return 0;
  const usage = GPUFlags.INDEX;
  return usage ? ${n} : ${n};
}
`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'search-free-'));
fs.writeFileSync(path.join(dir, 'parent.js'), unit(1));
fs.writeFileSync(path.join(dir, 'candidate.js'), unit(2));
const run = (extra) => {
  const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.js'), '--candidate', path.join(dir, 'candidate.js'), '--unit', 'pick', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const on = run(BREAK ? 'search-free-globals' : null);
ok(on && on.verdict === 'WITNESS', `the search's try sets the free name and runs again, the pair is told apart (verdict ${on?.verdict}: ${String(on?.reason ?? '').slice(0, 160)})`);
const off = run('search-free-globals');
ok(off && off.verdict !== 'WITNESS', `with the mechanism off the change past the read is not seen (verdict ${off?.verdict})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`search-free-globals: ${checks} checks pass`);
