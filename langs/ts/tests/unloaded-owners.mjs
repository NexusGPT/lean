// lane q-bindings (design/unloaded-owners.md): the writer's resumed walk does not read the owners of a file no load of the
// unit evaluates (a service reached through a constructor's parameter type), so the test stubs no package that only such a
// file reads, and its proposed test still passes under the runner model.
// --break: LEAN_BREAK=unloaded-owners: the walk reads the service's helper and the test stubs its package too (tag-kit).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'unloaded-owners-'));
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'unloaded-owners' : null].filter(Boolean).join(',') };
const testOf = (unit) => {
  const out = path.join(dir, `${unit}.json`);
  spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'unloaded-owners', 'src', 'hosts.controller.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--out', out], { env, encoding: 'utf8', timeout: 300000 });
  let got = null; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { got = null; }
  return (got?.certificate?.newUnit?.records ?? []).find((r) => r.kind === 'new:proposed-test') ?? null;
};
const test = testOf('HostsController.check'), late = testOf('HostsController.late');
fs.rmSync(dir, { recursive: true, force: true });
const loads = test?.world?.loads ?? null;
let checks = 0, failed = 0;
const ok = (c, m) => { checks++; if (!c) { failed++; console.error(`unloaded-owners: FAIL ${m}`); } };
ok(test && test.check?.passed > 0 && test.check.failed === 0 && test.check.world === 0, `a proposed test passes under the runner model (${JSON.stringify(test?.check ?? null)})`);
ok(Array.isArray(loads) && loads.includes('route-kit'), `the unit's own package is stubbed at load (${JSON.stringify(loads)})`);
ok(Array.isArray(loads) && !loads.includes('tag-kit'), `no package only a file no load evaluates reads is stubbed (${JSON.stringify(loads)})`);
// soundness, on and off alike: a file a dynamic import of an evaluated file links is read, and its package stubbed
const lateOk = !late || (late.world?.loads ?? []).includes('tag-kit');
if (!lateOk) console.error(`unloaded-owners: FAIL the helper a dynamic import links is read (${JSON.stringify(late?.world?.loads ?? null)})`);
console.log(`unloaded-owners: ${checks} checks, ${failed} failed${BREAK ? ' (--break)' : ''}; late: ${late ? `test, loads ${JSON.stringify(late.world?.loads ?? null)}` : 'no test'}`);
process.exit(!lateOk ? 1 : BREAK ? (failed ? 0 : 1) : (failed ? 1 : 0));
