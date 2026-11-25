#!/usr/bin/env node
// A changed import is reached only when what it binds is shown the same (lane m-merge-lean-import-bind,
// out/import-bind/import-bind.md). Lane B's module unit (exec/run.mjs --unit "(module)") on three pairs of folders:
//   moved   the import of `helper` moves from ./a to ./b, whose helper returns another value; `use`, unchanged, calls it:
//           the module unit asks, naming `helper` and `use` (before: PASS-bounded, every target reached)
//   same    the import's path text changes (./a to ./lib/../a), the file and its export are the same: PASS-bounded
//   unused  a name is added that no unchanged line uses: PASS-bounded
//   typeonly  an `import type` moves to another file, its name used only as a type: PASS-bounded (it binds no value)
//   local   `const step = make(1)` becomes `make(2)`, an unchanged `use` calls it: the module unit asks, naming both
//   localunit  the rewritten name is an arrow, a unit of its own that runs on both sides: PASS-bounded
//   component  pairs/sfc_vue_rewritten_same, a Vue script value rewritten equal in effect: the module row PASS-bounded
// Run: node langs/ts/tests/import-bind.mjs   (LEAN_BREAK=import-bind: red)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const lean = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-import-bind-'));
let fail = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); if (!ok) fail++; };
const A = 'export function helper(x: number): number {\n  return x + 1;\n}\nexport function other(): number {\n  return 7;\n}\nexport interface Shape {\n  x: number;\n}\n';
const B = 'export function helper(x: number): number {\n  return x + 2;\n}\nexport interface Shape {\n  x: number;\n  y?: number;\n}\n';
const mod = (imp) => `${imp}\nexport const LIMIT = 3;\nexport function use(x: number): number {\n  return helper(x) * LIMIT;\n}\n`;
const pairs = {
  moved: [mod("import { helper } from './a';"), mod("import { helper } from './b';")],
  same: [mod("import { helper } from './a';"), mod("import { helper } from './lib/../a';")],
  unused: [mod("import { helper } from './a';"), mod("import { helper, other } from './a';")],
  // a type-only import moves to another file: it binds nothing the run reads (the compiler erases it)
  typeonly: [`import { helper } from './a';\nimport type { Shape } from './a';\nexport function area(s: Shape): number {\n  return helper(s.x);\n}\n`, `import { helper } from './a';\nimport type { Shape } from './b';\nexport function area(s: Shape): number {\n  return helper(s.x);\n}\n`],
  // a local top-level name whose own declaration the change rewrites, a function value no comparison reads, used by an
  // unchanged function that is no unit
  local: [`function make(k: number) {\n  return (x: number) => x + k;\n}\nconst step = make(1);\nexport function use(x: number): number {\n  return step(x);\n}\n`, `function make(k: number) {\n  return (x: number) => x + k;\n}\nconst step = make(2);\nexport function use(x: number): number {\n  return step(x);\n}\n`],
  // the same name declared as an arrow: a unit of its own, which runs on both sides
  localunit: [`const step = (x: number): number => x + 1;\nexport function use(x: number): number {\n  return step(x);\n}\n`, `const step = (x: number): number => x + 2;\nexport function use(x: number): number {\n  return step(x);\n}\n`],
};
const run = (name) => {
  const [p, c] = pairs[name], dir = path.join(tmp, name);
  for (const [side, text] of [['parent', p], ['candidate', c]]) {
    const d = path.join(dir, side); fs.mkdirSync(path.join(d, 'lib'), { recursive: true });
    fs.writeFileSync(path.join(d, 'a.ts'), A); fs.writeFileSync(path.join(d, 'b.ts'), B); fs.writeFileSync(path.join(d, 'mod.ts'), text);
  }
  const out = path.join(dir, 'run.json');
  const r = spawnSync(process.execPath, [path.join(lean, 'exec/run.mjs'), '--parent', path.join(dir, 'parent/mod.ts'), '--candidate', path.join(dir, 'candidate/mod.ts'), '--unit', '(module)', '--n', '30', '--no-project', '--out', out], { cwd: lean, env: process.env, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 600000 });
  fs.writeFileSync(path.join(dir, 'run.log'), `${r.stdout}\n${r.stderr}`);
  try { return { exit: r.status, ...JSON.parse(fs.readFileSync(out, 'utf8')) }; } catch (e) { return { exit: r.status, verdict: null, reason: `no result: ${e.message}` }; }
};
// A named import through a forwarding module, or between two implementation files.
async function definitionPairs() {
  const { rebindings } = await import('../exec/import-bind.mjs');
  const use = spec => `import { helper } from '${spec}';\nexport function read(n: number) { return helper(n); }\n`;
  const fn = 'export function helper(n: number) { return step(n); }\n';
  const impl = n => fn + `function step(n: number) { return n + ${n}; }\n`;
  for (const [label, before, after, forward, want] of [
    ['named forwarding chain', impl(1), impl(1), true, true],
    ['implementation moved', impl(1), impl(1), false, true],
    ['changed closure', impl(1), impl(2), false, false],
    ['mutable export', 'export let helper = (n: number) => n;', 'export let helper = (n: number) => n;', false, false],
    ['decorated arrow', 'export const helper = (n: number) => n; helper.label = 1;',
      'export const helper = (n: number) => n; helper.label = 2;', false, false],
    ['effectful initializer', 'export const helper = make();', 'export const helper = make();', false, false],
    ['different export channel', impl(1), 'export default function helper(n: number) { return n; }', false, false],
  ]) {
    const roots = {}, files = {}, loaded = {};
    for (const [side, body] of [['parent',before], ['candidate',after]]) {
      const d = roots[side] = path.join(tmp,label,side);
      fs.mkdirSync(d,{recursive:true});
      const dest = side === 'parent' || forward ? 'first' : 'second';
      const spec = forward && side === 'candidate' ? 'middle' : dest;
      fs.writeFileSync(path.join(d,dest+'.ts'),body);
      if (spec === 'middle') fs.writeFileSync(path.join(d,'middle.ts'),"export { helper } from './first';\n");
      files[side] = path.join(d,'main.ts'); fs.writeFileSync(files[side], label === 'different export channel' && side === 'candidate'
        ? use('./'+spec).replace('import { helper }','import helper') : use('./'+spec));
      loaded[side] = new Map([[files[side]+'\0./'+spec, path.join(d,spec+'.ts')],
        [path.join(d,'middle.ts')+'\0./first', path.join(d,'first.ts')]]);
    }
    const row = rebindings(files.parent,files.candidate,roots,loaded).find(r=>r.name==='helper');
    check(label, row?.same===want, JSON.stringify(row));
    if (label === 'named forwarding chain') {
      for (const off of [false,true]) {
        const output = path.join(tmp, off ? 'disabled.json' : 'enabled.json');
        const env = off ? { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK,'bound-definition'].filter(Boolean).join(',') } : process.env;
        spawnSync(process.execPath,[path.join(lean,'exec/run.mjs'),'--parent',files.parent,'--candidate',files.candidate,
          '--unit','(module)','--n','4','--no-project','--out',output],{cwd:lean,env});
        const observed = JSON.parse(fs.readFileSync(output,'utf8'));
        check('actual loaded binding '+(off ? 'disabled' : 'enabled'), off ? observed.verdict === 'ASK' :
          observed.verdict === 'PASS-bounded' && observed.bound?.equalBindings?.[0]?.name === 'helper', observed.verdict);
      }
    }
  }
  // The caller can observe a closure's inferred name and its identity.
  for (const label of ['inferred name', 'two live copies', 'split captured alias']) {
    const roots = {}, files = {}, loaded = {};
    for (const side of ['parent', 'candidate']) {
      const old = side === 'parent';
      const dir = roots[side] = path.join(tmp, label, side);
      fs.mkdirSync(dir, { recursive: true });
      const write = (name, source) => fs.writeFileSync(path.join(dir, name + '.ts'), source);
      const dest = old ? 'first' : 'second';
      const main = files[side] = path.join(dir, 'main.ts');
      const edges = loaded[side] = new Map();
      const edge = (from, to) => edges.set(path.join(dir, from + '.ts') + '\0./' + to, path.join(dir, to + '.ts'));
      edge('main', dest);
      if (label === 'inferred name') {
        const name = old ? 'left' : 'right';
        write(dest, 'export const ' + name + ' = (x: number) => x;');
        write('main', 'import { ' + name + ' as helper } from "./' + dest + '";\nexport function read() { return helper.name; }');
      } else if (label === 'two live copies') {
        const body = 'export function helper(x: number) { return x; }';
        write('first', body);
        write(dest, body);
        edge('main', 'first');
        write('main', 'import { helper } from "./' + dest + '";\nimport { helper as original } from "./first";\nexport function read() { return helper === original; }');
      } else {
        const fn = 'export function item(x: number) { return x; }';
        const other = old ? 'one' : 'two';
        write('one', fn);
        write(other, fn);
        edge(dest, 'one');
        edge(dest, other);
        write(dest, 'import { item as a } from "./one";\nimport { item as b } from "./' + other + '";\nexport function helper() { return a === b; }');
        write('main', 'import { helper } from "./' + dest + '";\nexport function read() { return helper(); }');
      }
    }
    const row = rebindings(files.parent, files.candidate, roots, loaded).find(r => r.name === 'helper');
    check(label, row?.same === false, JSON.stringify(row));
  }
  for (const [label, declaration, expected] of [
    ['exported arrow moves', 'export const helper = (n: number) => n + 1;', true],
    ['mutable local moves', 'let helper = (n: number) => n + 1;', false],
    ['initialization call moves', 'const helper = make();', false],
  ]) {
    const roots = {}, files = {}, loaded = {};
    for (const side of ['parent','candidate']) {
      const d = roots[side] = path.join(tmp,label,side);
      fs.mkdirSync(d,{recursive:true}); files[side] = path.join(d,'main.ts');
      const local = side === 'parent';
      const library = path.join(d,'core.ts');
      fs.writeFileSync(library, declaration.startsWith('export ') ? declaration : 'export '+declaration);
      fs.writeFileSync(files[side], (local ? declaration : "import {helper} from './core';") + '\nexport function read(n:number) { return helper(n); }\n');
      loaded[side] = local ? new Map() : new Map([[files[side]+'\0./core',library]]);
    }
    const row = rebindings(files.parent,files.candidate,roots,loaded).find(r=>r.name==='helper');
    check(label,row?.same===expected,JSON.stringify(row));
  }

}
await definitionPairs();

const m = run('moved');
check('moved: the module unit asks', m.verdict === 'ASK', `verdict ${m.verdict}: ${String(m.reason ?? '').slice(0, 220)}`);
check('moved: its reason names the import, the name and the unit that uses it', /import at line 1 binds helper/.test(m.reason ?? '') && /\buse\b/.test(m.reason ?? ''), String(m.reason ?? '').slice(0, 220));
const s = run('same');
check('same: the same file and export stays PASS-bounded', s.verdict === 'PASS-bounded', `verdict ${s.verdict}: ${String(s.reason ?? '').slice(0, 160)}`);
const u = run('unused');
check('unused: a name no unchanged line uses stays PASS-bounded', u.verdict === 'PASS-bounded', `verdict ${u.verdict}: ${String(u.reason ?? '').slice(0, 160)}`);
const t = run('typeonly');
check('typeonly: a type-only import moved to another file stays PASS-bounded', t.verdict === 'PASS-bounded', `verdict ${t.verdict}: ${String(t.reason ?? '').slice(0, 200)}`);
const l = run('local');
check('local: a rewritten top-level value an unchanged function uses asks, naming it and its user', l.verdict === 'ASK' && /\bstep\b/.test(l.reason ?? '') && /\buse\b/.test(l.reason ?? ''), `verdict ${l.verdict}: ${String(l.reason ?? '').slice(0, 220)}`);
const lu = run('localunit');
check('localunit: a rewritten name that is a unit itself stays PASS-bounded', lu.verdict === 'PASS-bounded', `verdict ${lu.verdict}: ${String(lu.reason ?? '').slice(0, 200)}`);
// a component: the vue pair read as a pull request (tests/pr-pair.mjs, the compilers linked from LEAN_COMPONENT_MODULES;
// unset, the check is red naming it)
{ const { prPair } = await import('./pr-pair.mjs');
  const res = await prPair(path.join(lean, 'tests/pairs/sfc_vue_rewritten_same'), { tmp });
  const bad = res.filter((r) => !r.ok);
  check('component: a Vue script value rewritten equal in effect stays PASS-bounded', res.length > 0 && !bad.length, bad.length ? bad.map((r) => `${r.check}: ${String(r.detail).slice(0, 200)}`).join(' | ') : `${res.length} check(s) of the pair pass`); }
if (fail) console.log(`kept for reading: ${tmp}`); else fs.rmSync(tmp, { recursive: true, force: true });
console.log(fail ? `import-bind: ${fail} check(s) failed` : 'import-bind: every check passes');
process.exit(fail ? 1 : 0);
