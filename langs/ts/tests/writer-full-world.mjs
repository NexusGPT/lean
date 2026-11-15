#!/usr/bin/env node
// (design/writer-full-world.md) the writer's own draws hold the full-world tier lane B's draws hold (fake.mjs enterWorld):
// a unit that hands what it is handed, read by read, to a library checking each completes on some input. `node tests/writer-full-world.mjs`
// passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'writer-full-world-'));
const files = {
  'parent.js': 'export const other = 1;\n',
  'package.json': JSON.stringify({ name: 'lean-writer-full-world', private: true, type: 'module', devDependencies: { vitest: '^3.0.0' } }),
  // a library of the repository that takes only its own nodes: every read of a node's flag a dead answer could fail
  'lib.js': "export function wrap(n) { if (!n || !n.isNode) throw new TypeError('not a node'); return n; }\n",
  // a hundred and twenty such reads along one loop: a seeded draw meets a dead answer on the way, and the reach search runs out
  // of moves before it sets them all; the full-world draw answers each with a handle
  'candidate.js': "import { wrap } from './lib.js';\n\n/**\n * @param {Node} a - a node of the library (a type no import names here)\n */\nexport function gather(a) {\n  let out = 0;\n  for (let i = 0; i < 120; i++) out += wrap(a.part(i)) ? 1 : 0;\n  return out;\n}\n",
};
for (const [f, t] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), t);
const out = path.join(dir, 'out.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'writer-full-world' : null].filter(Boolean).join(',') };
spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.js'), '--candidate', path.join(dir, 'candidate.js'), '--unit', 'gather', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--out', out], { cwd: dir, env, encoding: 'utf8', timeout: 280000 });
let c = null; try { c = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { c = null; }
let p = null; const walk = (x) => { if (p) return; if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.kind === 'new:proposed-test') p = x; else Object.values(x).forEach(walk); } }; walk(c);
const st = p?.statements ?? null;
ok(st && Array.isArray(st.lines) && st.lines.includes(9), `the proposed test lists the loop's last statement, line 9 (${JSON.stringify(st)?.slice(0, 200)})`);
ok(st && !(st.unreached ?? []).includes(9), `some draw completes line 9 (\`return out;\`): it is not among the unreached (${JSON.stringify(st ? { unreached: st.unreached, gaps: st.gaps } : null)?.slice(0, 300)})`);
ok(st && !(st.gaps ?? []).some((g) => g.line === 9), 'no gap names line 9 as thrown before on every input');
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`writer-full-world: ${failed} check(s) failed`); process.exit(1); }
console.log('writer-full-world: 3 checks pass');
