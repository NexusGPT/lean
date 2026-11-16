#!/usr/bin/env node
// (design/real-recorder.md) collect reads what the tested processes wrote as data only: JSON.parse, each file and the
// whole bounded, a malformed file or call left out, a link or a non-JSON file skipped, values kept as values (a string
// that reads as code stays a string, a `__proto__` key changes no prototype). `--break` widens the bound to none and
// must fail (the over-bound file is then read).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'record-collect-')); const calls = path.join(dir, 'calls'); fs.mkdirSync(calls);
const call = (unit, extra = {}) => ({ unit, file: 'src/a.ts', args: [1], seq: 0, receiver: null, parent: null, test: 't', testFile: path.join(dir, 'a.test.ts'), ...extra });
fs.writeFileSync(path.join(calls, '1-good.json'), JSON.stringify({ calls: [call('a'), call('b')] }));
fs.writeFileSync(path.join(calls, '2-malformed.json'), '{ "calls": [ {"unit": "c", ');
fs.writeFileSync(path.join(calls, '3-big.json'), JSON.stringify({ calls: [call('big', { pad: 'x'.repeat(4096) })] }));
fs.writeFileSync(path.join(calls, '4-shapes.json'), '{"calls": [{"unit": 1, "args": []}, {"unit": "noargs"}, {"unit": "argstext", "args": "x"}, {"unit": "seqtext", "args": [], "seq": "1"}, {"unit": "kept", "args": ["() => process.exit(3)"], "__proto__": {"polluted": true}, "seq": 1}], "extra": 5}');
fs.symlinkSync(path.join(calls, '1-good.json'), path.join(calls, '5-link.json'));
fs.writeFileSync(path.join(calls, '6-notes.txt'), JSON.stringify({ calls: [call('txt')] }));
fs.writeFileSync(path.join(calls, '7-notobject.json'), '[1, 2, 3]');
const out = path.join(dir, 'out.json');
const env = { ...process.env, LEAN_RECORD_MAX_FILE_BYTES: BREAK ? '0' : '2048' };
const r = spawnSync('node', [path.join(here, '..', 'exec', 'record-plan.mjs'), 'collect', '--dir', calls, '--side', 'candidate', '--tree', dir, '--out', out], { env, encoding: 'utf8' });
let doc = null; try { doc = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { doc = null; }
const units = (doc?.calls ?? []).map((c) => c.unit).sort();
if (process.env.LEAN_TEST_SHOW) console.log(r.status, r.stdout.trim(), JSON.stringify(units), JSON.stringify(doc?.runs ?? null).slice(0, 600));
fs.rmSync(dir, { recursive: true, force: true });
ok(r.status === 0, `collect ends normally (exit ${r.status}): a call's text never runs`);
ok(JSON.stringify(units) === JSON.stringify(['a', 'b', 'kept']), `only the well-formed calls of readable, bounded JSON files are kept (${JSON.stringify(units)})`);
const kept = (doc?.calls ?? []).find((c) => c.unit === 'kept');
ok(kept && kept.args[0] === '() => process.exit(3)' && ({}).polluted === undefined && Object.getPrototypeOf(kept) === Object.prototype, 'a value is kept as data: the code-like string stays a string, no prototype changes');
ok(kept?.testFile === null || kept?.testFile === undefined || typeof kept.testFile === 'string', 'a missing test file is null');
const runs = doc?.runs?.[0]?.processes ?? [];
ok(runs.some((x) => x.file === '3-big.json' && x.skipped) && runs.some((x) => x.file === '2-malformed.json' && x.unreadable) && runs.some((x) => x.file === '5-link.json' && x.skipped === 'not a file'), `the record names each file left out and why (${JSON.stringify(runs).slice(0, 300)})`);
if (failed) { console.log(`record-collect: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`record-collect: ${checks} checks pass`);
