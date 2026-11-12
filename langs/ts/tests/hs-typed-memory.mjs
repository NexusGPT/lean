// The typed reading's checkers bounded (lane hs-typed-memory, design/hs-typed-memory.md): on n8n#42224 the head's and the
// parent's checkers of packages/cli, each having emitted (so type-checked) the 1,906 files of a changed file's reach, held
// 6.4 GB on top of the head readings and the units' reverted heads more again, and the kernel killed the worker. A side
// of the reading now goes on with a fresh program over the same trees once its checker has checked TYPED_CHECK_CHARS of
// text, the parent is let go once the files are read, and the units read the head's hashes the file readings computed.
// On tests/fixtures/w9f-typed (a.ts imported by eight files; unit f changes what runs, unit g only gains a return
// annotation, so g's reverted head reads all nine files), each side run in a process of its own:
//   equal    the reading (every file's entry, the units f and g) is byte-equal with the bound at 1 character (a fresh
//            checker before every file) and under LEAN_BREAK=hs-typed-checker (one checker per side, as before)
//   bound    with the bound at 1 character the sides were renewed (the head, the parent and g's reverted head each read
//            more than one file); under the break no side is renewed
//   once     the head's emit of a file is computed once: the units read the file readings' hashes (fewer emits than the
//            break's, where each unit's head emits its files again)
//
//   node tests/hs-typed-memory.mjs              the checks, then the break (it must turn its checks red)
//   node tests/hs-typed-memory.mjs --break hs-typed-checker   the break alone: red, exit 1 (as it must be)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, 'fixtures', 'w9f-typed');

if (process.argv[2] === '--side') { // one side: the reading as JSON on stdout
  const { typedReading, typedReuse, typedRenewals } = await import('../typed.mjs');
  const parent = fs.readFileSync(path.join(root, 'a.parent.ts'), 'utf8'), head = fs.readFileSync(path.join(root, 'src', 'a.ts'), 'utf8');
  const t = typedReading({ root, project: true, changes: [{ rel: 'src/a.ts', parent, head, units: ['f', 'g'] }] });
  const entries = [...t].map(([rel, v]) => [rel, { ...v, ms: undefined }]);
  process.stdout.write(JSON.stringify({ entries, emits: typedReuse.emits, renewed: typedRenewals.renewed }));
  process.exit(0);
}

const side = (env) => {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--side'], { encoding: 'utf8', env: { ...process.env, LEAN_BREAK: 'typed-own-first', ...env } });
  if (r.status !== 0) throw new Error(r.stderr);
  return JSON.parse(r.stdout);
};
function checks(extraBreak) {
  const brk = (b) => ['typed-own-first', b].filter(Boolean).join(',');
  const on = side({ LEAN_TYPED_CHECK_CHARS: '1', LEAN_BREAK: brk(extraBreak) }), off = side({ LEAN_TYPED_CHECK_CHARS: '1', LEAN_BREAK: brk('hs-typed-checker') });
  const a = JSON.stringify(on.entries), b = JSON.stringify(off.entries);
  const units = on.entries[0]?.[1]?.units ?? {};
  return [
    { check: 'equal', ok: a === b && units.f?.equal === false && units.g?.equal === true, detail: a === b ? `byte-equal (${a.length} chars), f ${units.f?.equal} g ${units.g?.equal}` : `DIFFER\n on  ${a.slice(0, 400)}\n off ${b.slice(0, 400)}` },
    { check: 'bound', ok: on.renewed > 0 && off.renewed === 0, detail: `renewed ${on.renewed} with the bound at 1 character, ${off.renewed} under the break` },
    { check: 'once', ok: on.emits < off.emits, detail: `emits ${on.emits} vs ${off.emits} under the break` },
  ];
}
const only = process.argv.includes('--break') ? process.argv[process.argv.indexOf('--break') + 1] : null;
if (only) {
  if (only !== 'hs-typed-checker') throw new Error('--break: hs-typed-checker');
  const red = checks(only).filter((c) => !c.ok);
  console.log(`--break ${only}: ${red.map((c) => c.check).join(',') || 'none'} red`);
  process.exit(red.length ? 1 : 0);
}
const rs = checks(null);
for (const r of rs) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.check}: ${r.detail}`);
const red = checks('hs-typed-checker').filter((c) => !c.ok).map((c) => c.check);
const ok = rs.every((r) => r.ok) && red.length > 0;
console.log(`hs-typed-memory: ${rs.filter((r) => r.ok).length}/${rs.length}; --break hs-typed-checker ${red.join(',') || 'none'} red${ok ? '' : ' — FAILED'}`);
process.exit(ok ? 0 : 1);
