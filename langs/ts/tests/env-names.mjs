#!/usr/bin/env node
// tests/env-names.mjs (m-hard-ask, design/run-settings.md): exec/env-names.json names every environment name lean's code reads,
// each with a class, and no name that no code reads. Counted, by a search of langs/ts (tests, conformance, fixtures,
// vendor, design and node_modules left out; comment lines left out): process.env.NAME, process.env['NAME'],
// process.env[CONST] or env[CONST] (an environment object lean hands on) with CONST a string constant of the same file, and
// env.LEAN_NAME.
//   1. every name the code reads is in the file;  2. every name in the file is read by the code;  3. every class is one of
//   switch, testOnly, operator, and changesVerdict a boolean;  4. exec/run-settings.mjs's three lists come from the file.
// `node tests/env-names.mjs` passes; `--break` reads the file without its last name (a name missing): red.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const BREAK = process.argv.includes('--break');
const file = JSON.parse(fs.readFileSync(path.join(ts, 'exec', 'env-names.json'), 'utf8')).names;
if (BREAK) delete file[Object.keys(file).sort().at(-1)];
if (process.argv.includes('--break-key')) delete file.PATH.notKeyed; // (lane m-merge-lean-key-names) check 5's red: a changesVerdict name in no key and with no reason
const SKIP = new Set(['tests', 'conformance', 'fixtures', 'vendor', 'design', 'node_modules', '.git']);
const DOT = /process\.env\.([A-Z][A-Z0-9_]+)/g, BR = /process\.env\[\s*['"]([A-Z][A-Z0-9_]+)['"]\s*\]/g, IDX = /\b(?:process\.)?env\[\s*([A-Za-z_][A-Za-z0-9_]*)\s*\]/g, ENVOBJ = /\benv\.(LEAN_[A-Z0-9_]+)/g;
const CONST = /(?:export\s+)?const\s+([A-Z_][A-Z0-9_]*)\s*=\s*['"]([A-Z][A-Z0-9_]+)['"]/g;
const read = new Map();
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (SKIP.has(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.mjs') && !e.name.endsWith('.test.mjs')) scan(p); } };
const scan = (p) => {
  const src = fs.readFileSync(p, 'utf8'), consts = new Map([...src.matchAll(CONST)].map((m) => [m[1], m[2]]));
  src.split('\n').forEach((l, i) => { if (/^\s*(\/\/|\*)/.test(l)) return; const at = `${path.relative(ts, p)}:${i + 1}`;
    for (const rx of [DOT, BR, ENVOBJ]) for (const m of l.matchAll(rx)) if (!read.has(m[1])) read.set(m[1], at);
    for (const m of l.matchAll(IDX)) { const v = consts.get(m[1]); if (v && !read.has(v)) read.set(v, at); } });
};
walk(ts);
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const missing = [...read.keys()].filter((k) => !file[k]).sort(), unread = Object.keys(file).filter((k) => !read.has(k)).sort();
check(missing.length === 0, `1. names the code reads: ${read.size}; not in the file: ${missing.length}${missing.length ? ' (' + missing.map((k) => `${k} at ${read.get(k)}`).join(', ') + ')' : ''}`);
check(unread.length === 0, `2. names in the file: ${Object.keys(file).length}; read by no code: ${unread.length}${unread.length ? ' (' + unread.join(', ') + ')' : ''}`);
const badClass = Object.entries(file).filter(([, v]) => !['switch', 'testOnly', 'operator'].includes(v.class) || typeof v.changesVerdict !== 'boolean').map(([k]) => k);
check(badClass.length === 0, `3. a class and changesVerdict on each: ${badClass.length} without`);
const rs = await import('../exec/run-settings.mjs');
const want = (cls, vo) => Object.keys(file).filter((k) => file[k].class === cls && (!vo || file[k].changesVerdict)).sort().join(',');
check(rs.SWITCH_NAMES.join(',') === want('switch') && rs.TEST_ONLY_NAMES.join(',') === want('testOnly') && rs.OPERATOR_NAMES.join(',') === want('operator', true), `4. run-settings lists from the file: switch ${rs.SWITCH_NAMES.length}, testOnly ${rs.TEST_ONLY_NAMES.length}, operator ${rs.OPERATOR_NAMES.length}`);
// 5. (lane m-merge-lean-key-names, the lead's ruling of 23 Nov) every changesVerdict name is keyed by both caches (the
// step cache's KEYED_SETTINGS and pr.mjs unitKey's settings, both from VERDICT_KEY_NAMES) or the file says why not
{ const sc = await import('./stepcache.mjs'), keyed = new Set(sc.KEYED_SETTINGS()), prText = fs.readFileSync(path.join(ts, 'pr.mjs'), 'utf8');
  const cv = Object.keys(file).filter((k) => file[k].changesVerdict).sort();
  const out = cv.filter((k) => !(typeof file[k].notKeyed === 'string' && file[k].notKeyed.length > 10) && !(rs.VERDICT_KEY_NAMES.includes(k) && keyed.has(k)));
  const prKeys = /flags: \{ \.\.\.\(\(vs\) => \(vs \? \{ settings: vs \} : \{\}\)\)\(verdictSettings\(\)\), unitSeconds: unitSecondsValue\(\), timeBudget/.test(prText);
  check(out.length === 0 && prKeys, `5. changesVerdict names: ${cv.length}; keyed by neither cache and with no reason: ${out.length}${out.length ? ' (' + out.join(', ') + ')' : ''}; pr.mjs unitKey holds them: ${prKeys}`); }
console.log(bad ? `env-names: ${bad} of ${n} check(s) failed` : `env-names: ${n} checks pass`);
process.exit(bad ? 1 : 0);
