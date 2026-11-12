// Lane hs-planted-reach (design/hs-planted-reach.md): the program-set state of the unit's own module is the world's.
// 1. cellsOf: the top-level `let`/`var` names a function of the file assigns (`=`, a compound write, `++`/`--`); a
//    `const`, a name only the top level writes, a name the file binds again (a parameter, a nested declaration, a catch,
//    an import), one a destructuring or a for-of writes, and a binding holding a function: none.
// 2. cellMarks: a read inside a function is the call's first read (`cf`/`ca`), a write marks the cell the program's
//    (`cw`), a read at the top level and a member's name are left as they are; the emitted module still runs, an
//    exported `let` (`exports.x` under the CommonJS emit) too.
// 2b. fake.mjs cell: a cell starting at a value keeps its type (a counter is never `undefined`); one starting absent takes any.
// 3. The pair through exec/run.mjs (lane B, --n 30, seed 1): world_module_cell's `check` reads its module's nesting
//    counter: WITNESS; PASS-bounded under hs-planted-reach-cells (`depth > 10` never took its true branch, as on 10249078ed).
// 4. The pair meet_switch_case: a switch over imported constants: WITNESS; PASS-bounded under hs-planted-reach-switch.
// 5. The pair instance_input: an `unknown` parameter tested against Date, Map, Set: WITNESS; PASS-bounded under
//    hs-planted-reach-instances.
// 6. The pair handle_member: an undeclared flag of a handle input: WITNESS; PASS-bounded under hs-planted-reach-handle-members.
// --break: the mechanisms broken (parts 1-6 fail).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const NAMES = ['hs-planted-reach-cells', 'hs-planted-reach-switch', 'hs-planted-reach-instances', 'hs-planted-reach-handle-members'];
const arg = process.argv.find((a) => a.startsWith('--break'));
const BREAK = arg ? (arg === '--break' ? NAMES : arg.slice('--break='.length).split(',')) : [];
if (BREAK.length) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...BREAK].filter(Boolean).join(',');
const { ts } = await import('../common.mjs');
const { cellsOf, cellMarks } = await import('../exec/cells.mjs');

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-planted-reach-'));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const sfOf = (src, name = 'a.ts') => ts.createSourceFile(name, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);

// 1. cellsOf
{
  const src = [
    'let depth = 0;',
    'export let node: Node | null = null;',
    'var count = 0;',
    'let total = 0;',
    'let onlyTop = 1;',
    'const fixed = { n: 0 };',
    'let shadowed = 0;',
    'let pattern = 0;',
    'let looped = 0;',
    'let handler = () => 1;',
    'let caught = 0;',
    'onlyTop = 2;',
    'export function enter() { depth += 1; count++; node = null; total = total + 1; fixed.n = 1; }',
    'export function local(shadowed: number) { shadowed = 1; return shadowed; }',
    'export function pat(xs: number[]) { [pattern] = xs; for (looped of xs) {} handler = () => 2; }',
    'export function tryIt() { try { caught = 1; } catch (caught) { return caught; } }',
  ].join('\n');
  const got = cellsOf(sfOf(src));
  ok(JSON.stringify(got) === JSON.stringify(['count', 'depth', 'node', 'total']), `cellsOf: the lets/vars a function writes, without consts, top-level-only writes, rebound names, pattern and for-of targets, function bindings (${JSON.stringify(got)})`);
}

// 2. cellMarks: the emitted module reads the world's answer at the call's first read, the program's after its write
{
  const src = 'let depth = 0;\nlet seen = 0;\nexport function enter() { depth += 1; }\nexport function check() { const o = { depth }; seen = 5; return [depth, o.depth, seen]; }\nexport const atLoad = depth;\n';
  const sf = sfOf(src), cells = cellsOf(sf);
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }, fileName: 'a.ts', transformers: { before: [cellMarks(cells, '/a.ts', 'S')] } }).outputText;
  const taken = [];
  const S = { seen: new Set(), cf(f, n) { return !this.seen.has(n); }, ca(f, n, v) { this.seen.add(n); taken.push([n, v]); return n === 'depth' ? 11 : v; }, cw(f, n) { this.seen.add(n); } };
  const exports = {};
  vm.runInNewContext(js, { exports, S });
  const got = exports.check ? exports.check() : null;
  ok(JSON.stringify(got) === JSON.stringify([11, 11, 5]), `cellMarks: the first read takes the answer (also in a shorthand property), a written cell is the program's (${JSON.stringify(got)}, ${JSON.stringify(taken)})`);
  ok(exports.atLoad === 0, `cellMarks: a read at the top level is the load's own (${exports.atLoad})`);
  ok(!BREAK.includes('hs-planted-reach-cells') || cells.length === 0, 'cellsOf under the break: none');
  // an exported `let`: the CommonJS emit reads it as `exports.x`, and the answer goes there too (never a free name)
  const src2 = 'export let node: any;\nexport function install(n: any) { node = n; }\nexport function first() { return node; }\n';
  const js2 = ts.transpileModule(src2, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }, fileName: 'b.ts', transformers: { before: [cellMarks(cellsOf(sfOf(src2)), '/b.ts', 'S')] } }).outputText;
  const S2 = { seen: new Set(), cf(f, n) { return !this.seen.has(n); }, ca(f, n, v) { this.seen.add(n); return 'answered'; }, cw(f, n) { this.seen.add(n); } };
  const exports2 = {}; let got2 = null;
  try { vm.runInNewContext(js2, { exports: exports2, S: S2 }); got2 = exports2.first(); } catch (e) { got2 = `threw ${e.message}`; }
  ok(got2 === 'answered', `cellMarks: an exported let's first read takes the answer through its export (${got2})`);
}

// 2b. fake.mjs cell: a cell that starts holding a value keeps its type; one that starts absent takes what the search set
{
  const { Environment } = await import('../exec/fake.mjs');
  const env = new Environment(1); env.worldSet = new Map([['cell:a.ts.count', 'undefined'], ['cell:a.ts.node', 'fake']]); env.worldEdits = new Map([['cell:a.ts.depth', [{ keys: [], value: 11 }]], ['cell:a.ts.label', [{ keys: [], value: 3 }]]]);
  const got = [env.cell('cell:a.ts.count', 0), env.cell('cell:a.ts.depth', 0), env.cell('cell:a.ts.label', 'x'), typeof env.cell('cell:a.ts.node', undefined)];
  ok(JSON.stringify(got) === JSON.stringify([0, 11, 'x', 'function']) || JSON.stringify(got) === JSON.stringify([0, 11, 'x', 'object']), `cell: a number start refuses undefined and takes 11, a string start refuses 3, an absent start takes a handle (${JSON.stringify(got)})`);
  ok(!env.untyped?.has('cell:a.ts.count') && env.untyped?.has('cell:a.ts.node'), 'cell: only an absent start is an untyped leaf');
}

// 3. the pair through lane B
{
  const d = path.join(here, 'pairs', 'world_module_cell'), out = path.join(tmp, 'world_module_cell.json');
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'check', '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  let got = null; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* none */ }
  ok(got?.verdict === 'WITNESS', `pair world_module_cell check: WITNESS (${got?.verdict ?? `exit ${r.status}: ${(r.stderr || '').slice(-200)}`}; PASS-bounded under hs-planted-reach-cells)`);
}

// 4. the switch pair through lane B: texelBytes's cases are imported constants: WITNESS; PASS-bounded under hs-planted-reach-switch
{
  const d = path.join(here, 'pairs', 'meet_switch_case'), out = path.join(tmp, 'meet_switch_case.json');
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'texelBytes', '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  let got = null; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* none */ }
  ok(got?.verdict === 'WITNESS', `pair meet_switch_case texelBytes: WITNESS (${got?.verdict ?? `exit ${r.status}: ${(r.stderr || '').slice(-200)}`}; PASS-bounded under hs-planted-reach-switch)`);
}

// 5. the instance pair through lane B: wrapForGuest's Date branch: WITNESS; PASS-bounded under hs-planted-reach-instances
{
  const d = path.join(here, 'pairs', 'instance_input'), out = path.join(tmp, 'instance_input.json');
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'wrapForGuest', '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  let got = null; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* none */ }
  ok(got?.verdict === 'WITNESS', `pair instance_input wrapForGuest: WITNESS (${got?.verdict ?? `exit ${r.status}: ${(r.stderr || '').slice(-200)}`}; PASS-bounded under hs-planted-reach-instances)`);
}

// 6. the handle-member pair through lane B: rowBytes's undeclared flag on a handle: WITNESS; PASS-bounded under the break
{
  const d = path.join(here, 'pairs', 'handle_member'), out = path.join(tmp, 'handle_member.json');
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'rowBytes', '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  let got = null; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* none */ }
  ok(got?.verdict === 'WITNESS', `pair handle_member rowBytes: WITNESS (${got?.verdict ?? `exit ${r.status}: ${(r.stderr || '').slice(-200)}`}; PASS-bounded under hs-planted-reach-handle-members)`);
}

fs.rmSync(tmp, { recursive: true, force: true });
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`hs-planted-reach: ${checks} checks, ${failed.length} failed${BREAK.length ? ` (--break ${BREAK.join(',')}: expected to fail)` : ''}`);
process.exit(failed.length ? 1 : 0);
