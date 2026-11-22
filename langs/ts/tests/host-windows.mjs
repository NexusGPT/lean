// (lane m-hard-survivors-guard-restore, design/guard-host-state.md) every place lean's own code sets host state is in one of
// the two tables of exec/host-state.mjs: HOST_HELD (a window a guard's stop can leave open: the guards put it back) or
// HOST_NOT_HELD (set for good, or only outside a guarded call, each with its reason). The search: every assignment or
// delete whose target's root is a host object of lean's process (Error, globalThis, global, process, console, Date, Math,
// and a defineProperty, defineProperties or setPrototypeOf, by Object or Reflect, whose first argument is one), (
// Symbol, Object, Array, Function, Reflect, Promise), in lean's own code under exec/ and in common.mjs, check.mjs and
// typed.mjs, test files and exec/host-state.mjs (the table itself) left out, the text inside quotes and template strings
// left out (code lean writes for a program or a test is not its own process's state). Red when a target is in neither
// table, and when a table names a target the search no longer finds (a stale row).
//   node tests/host-windows.mjs [<langs/ts dir>]      exit 0 when every check holds
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] ?? path.join(here, '..'));
const { HOST_HELD, HOST_NOT_HELD } = await import(pathToFileURL(path.join(root, 'exec', 'host-state.mjs')).href);
const own = (d) => fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs')).map((f) => path.join(d, f));
const files = [...own('exec'), ...own(path.join('exec', 'fakes')), ...['common.mjs', 'check.mjs', 'typed.mjs'].filter((f) => fs.existsSync(path.join(root, f)))].filter((f) => f !== path.join('exec', 'host-state.mjs')).sort();
// the code of a file with every quoted and template text blanked and every comment removed (a rough reader: a regular
// expression literal holding a quote can mislead it), the line numbers kept
function codeOnly(text) {
  let out = '', q = null, i = 0, depth = [];
  while (i < text.length) {
    const c = text[i], d = text[i + 1];
    if (q) {
      if (c === '\\') { out += '  '; i += 2; continue; }
      if (q === '`' && c === '$' && d === '{') { depth.push(q); q = null; out += '${'; i += 2; continue; }
      if (c === q) { q = null; out += c; i++; continue; }
      out += c === '\n' ? '\n' : ' '; i++; continue;
    }
    if (c === '/' && d === '/') { while (i < text.length && text[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { const e = text.indexOf('*/', i + 2); const chunk = text.slice(i, e < 0 ? text.length : e + 2); out += chunk.replace(/[^\n]/g, ' '); i += chunk.length; continue; }
    if (c === '}' && depth.length) { q = depth.pop(); out += c; i++; continue; }
    if (c === '{' && depth.length) depth.push(null);
    if (c === '"' || c === "'" || c === '`') { q = c; out += c; i++; continue; }
    out += c; i++;
  }
  return out;
}
const RX = /(?<![\w$.])(delete\s+)?((?:Error|globalThis|global|process|console|Date|Math|Symbol|Object|Array|Function|Reflect|Promise)(?:\s*\.\s*[A-Za-z_$][\w$]*)+)\s*(?:=(?![=>])|\+\+|--|\+=)/g;
const found = new Map();
// (lane m-hard-survivors-class-identity) a write by defineProperty, defineProperties or setPrototypeOf on a host object
const RX_DEF = /(?<![\w$.])(?:Object|Reflect)\s*\.\s*(defineProperty|defineProperties|setPrototypeOf)\s*\(\s*((?:Error|globalThis|global|process|console|Date|Math|Symbol|Object|Array|Function|Reflect|Promise|String|Number|Boolean|RegExp|Map|Set)(?:\s*\.\s*[A-Za-z_$][\w$]*)*)(?=\s*[,)])\s*(?:,\s*([^,)]+))?/g;
for (const rel of files) {
  const lines = codeOnly(fs.readFileSync(path.join(root, rel), 'utf8')).split('\n');
  lines.forEach((l, k) => { for (const m of l.matchAll(RX)) { const name = m[2].replace(/\s+/g, ''); (found.get(name) ?? found.set(name, []).get(name)).push(`${rel}:${k + 1}`); } });
  lines.forEach((l, k) => { for (const m of l.matchAll(RX_DEF)) { const target = m[2].replace(/\s+/g, ''), key = (m[3] ?? '').trim().replace(/\s+/g, ''); const name = m[1] === 'setPrototypeOf' ? `${target} (its prototype)` : m[1] === 'defineProperties' ? `${target} (defineProperties)` : `${target}[${key}]`; (found.get(name) ?? found.set(name, []).get(name)).push(`${rel}:${k + 1}`); } });
}
const held = new Set(HOST_HELD.map((s) => s.name)), notHeld = new Set(HOST_NOT_HELD.map((s) => s.name));
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const unlisted = [...found].filter(([n]) => !held.has(n) && !notHeld.has(n));
check('every host state lean sets is in a table (HOST_HELD or HOST_NOT_HELD)', unlisted.length === 0, unlisted.map(([n, at]) => `${n} at ${at.join(', ')}`).join('; '));
const stale = [...held, ...notHeld].filter((n) => !found.has(n));
check('every row of the tables is found by the search (no stale row)', stale.length === 0, stale.join(', '));
check('every held state can be read and put back', HOST_HELD.every((s) => typeof s.get === 'function' && typeof s.set === 'function'));
// (lane m-hard-survivors-host-truth) the true values are read when exec/host-state.mjs loads: every module whose window the
// table names imports it statically, so ESM evaluates it before that module's body, before any of its windows can open
const windowFiles = [...new Set(HOST_HELD.flatMap((s) => s.windows ?? []).map((w) => w.split(' ')[0]))].sort();
const notFirst = windowFiles.filter((f) => !/(?:^|;)\s*import\s[^;]*from\s+['"]\.\/host-state\.mjs['"]/m.test(fs.readFileSync(path.join(root, f), 'utf8')));
check('every module with a window imports exec/host-state.mjs (the true values are read before its windows)', windowFiles.length > 0 && notFirst.length === 0, `${windowFiles.join(', ')}${notFirst.length ? ' | missing: ' + notFirst.join(', ') : ''}`);
console.log(`host-windows: ${found.size} host states set at ${[...found.values()].reduce((a, v) => a + v.length, 0)} places in ${files.length} files; held ${held.size}, not held ${notHeld.size}; ${checks.filter(Boolean).length} of ${checks.length} checks hold`);
process.exit(checks.every(Boolean) ? 0 : 1);
