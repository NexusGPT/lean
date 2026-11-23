// What the certificate of `check.mjs` holds and what it never holds, and the run identity of `pr.mjs`, as
// docs/ASSURANCE.md states them. One small pair goes through both lanes once (lane B on 3 inputs, Dafny for lane A).
// LEAN_ASSURANCE_TS names another copy of langs/ts (the red runs point it at a copy with the guard removed).
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = process.env.LEAN_ASSURANCE_TS ? path.resolve(process.env.LEAN_ASSURANCE_TS) : path.resolve(here, '../..');
const sha16 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 16);
// the words a producer might attach to a change: given beside the files, they must reach nothing lean writes
const words = 'producer-says-' + crypto.randomBytes(8).toString('hex');

let dir, parent, candidate, out, res, text;
before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-assurance-cert-'));
  parent = path.join(dir, 'parent.ts'); candidate = path.join(dir, 'candidate.ts'); out = path.join(dir, 'verdict.json');
  fs.writeFileSync(parent, 'export function inc(x: number): number { return x + 1; }\n');
  fs.writeFileSync(candidate, 'export function inc(x: number): number { return 1 + x; }\n');
  const r = spawnSync(process.execPath, [path.join(lean, 'check.mjs'), '--parent', parent, '--candidate', candidate, '--unit', 'inc', '--n', '3', '--no-project', '--dafny-seconds', '30', '--out', out, '--message', words, '--description', words], { encoding: 'utf8', env: { ...process.env, LEAN_PRODUCER_NOTE: words } });
  text = (r.stdout ?? '') + (r.stderr ?? '');
  assert.equal(r.status, 0, text);
  res = JSON.parse(fs.readFileSync(out, 'utf8'));
});
after(() => { if (dir) fs.rmSync(dir, { recursive: true, force: true }); });

test('certificate: the input files by SHA-256, the bound with its seed, the theorem hash and the Dafny version', async () => {
  const c = res.certificate;
  assert.equal(c.parent.sha256, sha16(parent));
  assert.equal(c.candidate.sha256, sha16(candidate));
  assert.equal(c.lanes.B.bound.seed, 1);
  assert.equal(c.lanes.B.bound.n, 3);
  const dafny = spawnSync('dafny', ['--version'], { encoding: 'utf8' });
  assert.equal(dafny.status, 0, 'dafny --version');
  assert.ok(dafny.stdout.trim().length > 0);
  assert.equal(c.lanes.A.dafnyVersion, (dafny.stdout + dafny.stderr).trim());
  assert.match(c.lanes.A.theoremSha256 ?? '', /^[0-9a-f]{16}$/);
  const { DAFNY_RESOURCE_LIMIT, DAFNY_TIME_LIMIT_S } = await import(pathToFileURL(path.join(lean, 'exec/dafny-args.mjs')).href);
  assert.equal(c.lanes.A.resourceLimit, DAFNY_RESOURCE_LIMIT); // the proof's bound: resources, the same under any load
  assert.equal(c.lanes.A.timeLimitSeconds, DAFNY_TIME_LIMIT_S); // --dafny-seconds 30 never lowers the hung-solver bound
  assert.equal(res.verdict, 'PASS-proved', `${res.verdict}: ${res.reason ?? ''}`);
});

test('certificate: the tools record holds the Node version, the Dafny version text and the version Z3 reports', () => {
  const t = res.certificate.tools;
  assert.equal(t.node, process.version);
  const dafny = spawnSync('dafny', ['--version'], { encoding: 'utf8' });
  assert.equal(dafny.status, 0, 'dafny --version');
  assert.equal(t.dafny, (dafny.stdout + dafny.stderr).trim());
  assert.equal(t.dafny, res.certificate.lanes.A.dafnyVersion);
  // the Z3 the certificate names is one that answers --version with the text it recorded
  assert.equal(typeof t.z3, 'string', `z3 is null: ${t.z3Source}`);
  assert.match(t.z3, /^Z3 version \d+\.\d+/);
  assert.ok(['LEAN_Z3', 'bundled beside dafny', 'z3 on PATH'].includes(t.z3Source), t.z3Source);
  const z3 = spawnSync(t.z3Path, ['--version'], { encoding: 'utf8' }); // the executable recorded answers with the text recorded
  assert.equal(t.z3, (z3.stdout + z3.stderr).trim());
});

test('certificate: words given beside the files never reach the verdict or the certificate', () => {
  assert.ok(!fs.readFileSync(out, 'utf8').includes(words), 'the words are in the verdict file');
  assert.ok(!text.includes(words), 'the words are on the output');
  // (22 Nov) the run says its settings (bef0d3a86d; check.mjs writes res.settings and res.settingsMark from
  // exec/run-settings.mjs): both fields are checked by kind below, any other key fails
  const top = ['verdict', 'reason', 'witness', 'certificate', 'settings', 'settingsMark'];
  for (const k of Object.keys(res)) assert.ok(top.includes(k), `unexpected verdict field ${k}`);
  const names = JSON.parse(fs.readFileSync(path.join(lean, 'exec/env-names.json'), 'utf8')).names;
  const ofClass = (cls, verdictOnly = false) => new Set(Object.keys(names).filter((k) => names[k].class === cls && (!verdictOnly || names[k].changesVerdict)));
  const CLASS = { switches: ofClass('switch'), testOnly: ofClass('testOnly'), operator: ofClass('operator', true) };
  if (res.settings !== undefined) {
    for (const [k, v] of Object.entries(res.settings)) {
      if (k === 'readAt') assert.equal(v, 'the process start (exec/run-settings.mjs loaded)', 'settings.readAt is its one text');
      else if (k === 'hostRealmClosed') assert.equal(typeof v, 'boolean', 'settings.hostRealmClosed is a boolean');
      else if (CLASS[k]) for (const [n, x] of Object.entries(v)) assert.ok(CLASS[k].has(n) && typeof x === 'string', `settings.${k}.${n}: not a name of its class with its value`);
      else assert.fail(`settings.${k}: a key the run's settings do not hold`);
    }
  }
  if (res.settingsMark !== undefined) for (const [k, v] of Object.entries(res.settingsMark)) {
    if (k === 'testOnly') assert.ok(Array.isArray(v) && v.every((n) => CLASS.testOnly.has(n)), 'settingsMark.testOnly: test-only names');
    else if (k === 'hostRealmOpen') assert.equal(v, true, 'settingsMark.hostRealmOpen is true when present');
    else assert.fail(`settingsMark.${k}: a key the mark does not hold`);
  }
  const fields = ['tool', 'tools', 'identity', 'unit', 'parent', 'candidate', 'lanes', 'unitTextEqual', 'observation', 'layers', 'library', 'adapter', 'timing'];
  for (const k of Object.keys(res.certificate)) assert.ok(fields.includes(k), `unexpected certificate field ${k}`);
  // (22 Nov) every timing value is a number of seconds, or a reading record (readingsB, readings: since b975efda85 the
  // worker's reading of the types by its counts) whose own fields are checked by kind: no free text reaches the certificate
  const COUNT = new Set(['programs', 'files', 'parsed', 'shared']), CHARGED = new Set(['lean', 'the unit']);
  for (const [k, v] of Object.entries(res.certificate.timing ?? {})) {
    if (typeof v === 'number') continue;
    assert.ok(['readingsB', 'readings'].includes(k) && v && typeof v === 'object' && !Array.isArray(v), `timing ${k} is not a number of seconds nor a reading record`);
    for (const [f, x] of Object.entries(v)) {
      if (COUNT.has(f)) assert.ok(x === null || (Number.isInteger(x) && x >= 0), `timing ${k}.${f} is not a count`);
      else if (f === 'cpuSeconds') assert.equal(typeof x, 'number', `timing ${k}.cpuSeconds is not a number of seconds`);
      else if (f === 'charged') assert.ok(CHARGED.has(x), `timing ${k}.charged is not one of its words: ${JSON.stringify(x)}`);
      else assert.fail(`timing ${k}.${f}: a field the reading record does not hold`);
    }
  }
});

test('run identity: lean\'s commit, its tables and the Dafny version each change the identity', async () => {
  const { runIdentity } = await import(pathToFileURL(path.join(lean, 'pr.mjs')).href);
  const base = { base: 'a', head: 'b', unitSet: [{ file: 'x.ts', unit: 'f' }], leanVersion: 'c1', libraryTableHash: 'l1', adviceTableHash: 'd1', dafnyVersion: '4.11.0' };
  for (const k of ['leanVersion', 'libraryTableHash', 'adviceTableHash', 'dafnyVersion', 'base', 'head']) assert.notEqual(runIdentity(base), runIdentity({ ...base, [k]: 'changed' }), k);
  assert.equal(runIdentity(base), runIdentity({ ...base }));
});

test('intake: a secret-named file is skipped by its name and its content is never read', async () => {
  const { secretPath, selectUnits } = await import(pathToFileURL(path.join(lean, 'pr.mjs')).href);
  for (const f of ['.env', 'config/.env.production', 'server.pem', 'tls.key', 'id_rsa', 'store.p12', 'store.pfx', 'store.jks']) assert.ok(secretPath(f), f);
  for (const f of ['environment.ts', 'keys.ts', 'src/env.ts']) assert.ok(!secretPath(f), f);
  let reads = 0;
  const change = { file: 'config/.env.local', get units() { reads++; return [{ name: 'x', start: 1, end: 1, findings: [] }]; }, get error() { reads++; return null; }, get binary() { reads++; return false; } };
  const rows = selectUnits([change]);
  assert.deepEqual(rows.map((r) => [r.decision, r.reason]), [['skipped', 'secret-path']]);
  assert.equal(reads, 0, 'the change was read past its name');
});
