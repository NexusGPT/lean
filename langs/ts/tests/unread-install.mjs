// (helper h28-load, design/unread-install.md) A CHECKOUT WITH NO INSTALL: A DECLARED PACKAGE LEAN HELD IS MOCKED.
// tests/fixtures/unread-install/app, unit `Inserter.onChange`: the file imports a host module no install holds (`host-kit`,
// named under `engines`) and a declared package (`host-client/node`) that the cases never call. The package's load
// requires `host-kit` (install/host-client: lib/node/main.js -> ../parts -> require("host-kit")).
// - app alone (no node_modules on the way up): lean reads no install. Before the rule the written test mocked host-kit
//   only, and the runner, which runs the test where the checker installed the package, loads host-client through Node,
//   outside the test's mocks: `Cannot find module 'host-kit'` (part 3 shows Node's own load failing there).
// - app with install/ as its node_modules: lean reads the package (loadsLacking) and mocks it, with or without this rule.
// - the bare app with its host import taken out: no sign of a host module, the package is left to the install, as before
//   (most checkouts lean reads have no install while the runner has one: lane hs-newunit-world).
//   node tests/unread-install.mjs            green
//   node tests/unread-install.mjs --break    LEAN_BREAK=unread-install (red)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const env = { ...process.env, ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'unread-install'].filter(Boolean).join(',') } : {}) };
const here = path.dirname(fileURLToPath(import.meta.url)), fx = path.join(here, 'fixtures', 'unread-install');
let checks = 0; const failed = []; const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-unread-install-'));
const bare = path.join(tmp, 'bare'), installed = path.join(tmp, 'installed'), plain = path.join(tmp, 'plain');
for (const d of [bare, installed, plain]) fs.cpSync(path.join(fx, 'app'), d, { recursive: true });
fs.cpSync(path.join(fx, 'install'), path.join(installed, 'node_modules'), { recursive: true });
// `plain`: the same bare checkout whose file imports no host module (the host import taken out): the bound of the rule
{ const f = path.join(plain, 'limits.ts'); const t = fs.readFileSync(f, 'utf8'); const u = t.replace("import * as kit from 'host-kit';\n", '').replace('if (!kit.window.active) return', "if (!text) return"); if (u === t || u.includes('host-kit')) throw new Error('the plain variant was not made'); fs.writeFileSync(f, u); }
const mocks = (dir) => {
  const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'limits.ts'), '--unit', 'Inserter.onChange', '--n', '30', '--json'], { encoding: 'utf8', env, maxBuffer: 1 << 27 });
  let f = null; try { f = JSON.parse(r.stdout); } catch { f = null; }
  const t = (f?.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null;
  return { t, said: JSON.stringify({ verdict: f?.verdict ?? `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`, mocks: [...String(t?.text ?? '').matchAll(/vi\.mock\("([^"]+)"/g)].map((m) => m[1]), absent: t?.absent ?? null, check: t?.check ?? null }) };
};
try {
  const { installUp } = await import('../exec/new-test.mjs');
  ok(!installUp(path.join(bare, 'limits.ts')) && installUp(path.join(installed, 'limits.ts')), `the bare copy has no node_modules on the way up and the installed one has (${tmp})`);
  // part 1: the bare checkout
  const a = mocks(bare);
  ok(!!a.t && a.t.text.includes('vi.mock("host-kit", () => {'), `bare: the host module is mocked (${a.said})`);
  ok(!!a.t && a.t.text.includes('vi.mock("host-client/node", () => {'), `bare: the declared package lean held is mocked (${a.said})`);
  ok(!!a.t && a.t.check?.passed === a.t.cases && a.t.check?.failed === 0, `bare: the written test passes under lean's runner model (${a.said})`);
  // part 1b: the bound: a bare checkout whose file imports no host module leaves the declared package to the install
  const p = mocks(plain);
  ok(!!p.t && !p.t.text.includes('vi.mock("host-client/node"'), `plain: with no host module imported the declared package is not mocked, as before (${p.said})`);
  // part 2: the installed checkout (loadsLacking reads the package): the same mock, the rule or not
  const b = mocks(installed);
  ok(!!b.t && b.t.text.includes('vi.mock("host-client/node", () => {'), `installed: the package whose load requires host-kit is mocked (${b.said})`);
  // part 3: what the runner meets where the package is installed and not mocked: Node's own load fails
  const n = spawnSync(process.execPath, ['-e', "require('host-client/node')"], { cwd: installed, encoding: 'utf8' });
  ok(n.status !== 0 && /Cannot find module 'host-kit'/.test(n.stderr), `installed: Node's load of the package fails on host-kit (exit ${n.status}: ${String(n.stderr).split('\n').find((l) => /Error/.test(l)) ?? ''})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`unread-install: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break unread-install: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
