#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md, why a package stays a stand-in) a unit's second attempt with the real graph
// can still answer a package with lean's handle; the row that stands says, per such package, why (a record, it decides
// nothing). Fixture: an installed package whose own file throws while it loads (the install refuses it), read at the
// load of the unit's module, whose evaluation checks the package's answer. The first attempt stops there (a fake
// answering at module evaluation), the second attempt
// asks the install, which refuses it, so the package stays lean's handle and the first row stands. That row must carry
// in its realAttempt `held` the package and the install's refusal, and apart from that field equal the row with the
// switch off (LEAN_BREAK=real-held-why). `node tests/real-held-why.mjs` passes; `--break` (the record off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { prRows, rowOf, strip } from './real-on-demand.mjs';
const BREAK = process.argv.includes('--break');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'real-held-why-'));
const repo = path.join(root, 'repo');
const put = (rel, text) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
put('package.json', JSON.stringify({ name: 'app', dependencies: { stampmaker: '1' } }));
put('.gitignore', 'node_modules\n');
put('src/keep.ts', 'export const keep = 1;\n');
git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
const base = git('rev-parse', 'HEAD').stdout.trim();
put('node_modules/stampmaker/package.json', JSON.stringify({ name: 'stampmaker', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/stampmaker/index.js', "throw new Error('stampmaker needs its native build');\n");
put('node_modules/stampmaker/index.d.ts', 'export declare function makeStamp(prefix: string): { prefix: string; next(): number };\n');
put('src/ids.ts', "import { makeStamp } from 'stampmaker';\nconst stamp = makeStamp('id');\nif (stamp.next() !== 1) throw new Error('the stamp does not start at 1');\nexport function label(n: number): string {\n  return stamp.prefix + ':' + n;\n}\n");
git('add', 'src', 'package.json'); git('commit', '-q', '-m', 'head');
const fx = { repo, base, head: git('rev-parse', 'HEAD').stdout.trim() };
const on = prRows(root, fx, 'on', BREAK ? { LEAN_BREAK: 'real-held-why' } : {}), off = prRows(root, fx, 'off', { LEAN_BREAK: 'real-held-why' });
const a = rowOf(on, 'ids.ts', 'label'), b = rowOf(off, 'ids.ts', 'label');
const rec = a?.realAttempt ?? null;
console.log(`row: ${JSON.stringify({ verdict: a?.verdict ?? null, realAttempt: rec })}`);
ok(!!a?.realAttempt && !a.realAttempt.replaced, `the unit had a second attempt and its first row stands (${JSON.stringify(a?.realAttempt ?? null)})`);
const held = (rec?.held ?? []).find((h) => h.module === 'stampmaker');
ok(!!held && /the install refused it/.test(held.reason) && /stampmaker needs its native build/.test(held.reason), `the standing row names stampmaker and the install's refusal (${JSON.stringify(rec)})`);
ok(!!rec && rec.verdict === 'ASK' && /the stamp does not start at 1/.test(String(rec.stop)), `the attempt keeps its verdict and stop beside held (${JSON.stringify(rec)})`);
const noRec = (r) => { const x = strip(r) ?? {}; if (x.realAttempt) { const { held, moreHeld, ...rest } = x.realAttempt; x.realAttempt = rest; } return x; };
ok(!!b && JSON.stringify(noRec(a)) === JSON.stringify(noRec(b)), `apart from held, the row equals the row with the switch off (differs at: ${Object.keys({ ...noRec(a), ...noRec(b) }).filter((k) => JSON.stringify(noRec(a)[k]) !== JSON.stringify(noRec(b)[k])).join(', ')})`);
ok(!!b?.realAttempt && !('held' in b.realAttempt), `with the switch off, the attempt names no held package (${JSON.stringify(b?.realAttempt ?? null)})`);
if (process.env.REAL_KEEP) console.log(`kept ${root}`); else fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`real-held-why: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`real-held-why: ${checks} checks pass`);
