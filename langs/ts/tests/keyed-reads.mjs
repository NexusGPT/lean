// q-unreached (design/keyed-reads.md): a gate on a table read by a drawn key (`const f = FORMATS[c.format]; if (f ===
// undefined) throw ...`) opens when the search gives the key's leaf one of the table's own keys; the change behind the
// gate shows. The table's keys are written outside the unit, so no literal of the unit and no drawn number holds one.
// --break: LEAN_BREAK=keyed-reads: every input throws before the change.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`keyed-reads: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (body) => `const FORMATS = { 1037: 'rgba8', 1043: 'rgba16', 1052: 'bc1' };
const KINDS = { workflows: 'workflow', credentials: 'credential' };
/**
 * @param {{ format: number, depth: number }} container - the container.
 * @param {string} folder - the folder's name.
 */
export function describe(container, folder) {
  const format = FORMATS[container.format];
  if (format === undefined) throw new Error('unsupported format ' + container.format);
  const kind = KINDS[folder];
  if (kind === undefined) return format;
${body}
}
`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyed-reads-'));
fs.writeFileSync(path.join(dir, 'parent.js'), unit('  return format + ":" + kind;'));
fs.writeFileSync(path.join(dir, 'candidate.js'), unit('  return format + "/" + kind;'));
const run = (extra) => {
  const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.js'), '--candidate', path.join(dir, 'candidate.js'), '--unit', 'describe', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const on = run(BREAK ? 'keyed-reads' : null);
ok(on && on.verdict === 'WITNESS', `the number key and the string key take a key of their tables and the pair is told apart (verdict ${on?.verdict}: ${String(on?.reason ?? '').slice(0, 200)})`);
const off = run('keyed-reads');
ok(off && off.verdict !== 'WITNESS', `with the mechanism off the change is not reached (verdict ${off?.verdict})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`keyed-reads: ${checks} checks pass`);
