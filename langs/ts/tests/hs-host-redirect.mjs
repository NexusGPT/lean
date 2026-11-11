// A compiler host never gives a redirect source file (the lead, design/hs-host-redirect.md). A package installed twice
// (the same name and version under two node_modules folders) makes the second copy's declaration file a redirect to the
// first; a host that hands a program's file on as it is gives TypeScript that redirect, and TypeScript refuses it.
//
//   node tests/hs-host-redirect.mjs                           the checks, then the break (it must turn its checks red)
//   node tests/hs-host-redirect.mjs --break hs-host-redirect  the mechanism removed: red, exit 1 (as it must be)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const self = fileURLToPath(import.meta.url), lean = path.join(path.dirname(self), '..');
const brk = process.argv.includes('--break') ? process.argv[process.argv.indexOf('--break') + 1] : null;
if (brk) process.env.LEAN_BREAK = brk;
const { ts, hostFile } = await import('../common.mjs');

const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lean-host-redirect-')));
const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
const dep = (at) => { put(`${at}/package.json`, JSON.stringify({ name: 'dep', version: '1.0.0', types: 'index.d.ts' })); put(`${at}/index.d.ts`, 'export declare const x: number;\n'); };
put('a.ts', "import { x } from 'dep';\nimport { y } from 'mid';\nexport const z: number = x + y;\n");
dep('node_modules/dep');
put('node_modules/mid/package.json', JSON.stringify({ name: 'mid', version: '1.0.0', types: 'index.d.ts' }));
put('node_modules/mid/index.d.ts', "import { x } from 'dep';\nexport declare const y: typeof x;\n");
dep('node_modules/mid/node_modules/dep');

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail });
try {
  const options = { module: ts.ModuleKind.CommonJS, moduleResolution: ts.ModuleResolutionKind.Node10 ?? ts.ModuleResolutionKind.NodeJs, target: ts.ScriptTarget.ES2020, strict: true, noEmit: true };
  const program = ts.createProgram([path.join(dir, 'a.ts')], options);
  const redirects = program.getSourceFiles().filter((sf) => sf.redirectInfo);
  check('the package installed twice gives one redirect file in the program', redirects.length === 1, redirects.map((sf) => path.relative(dir, sf.fileName)).join(', ') || 'none');
  const name = redirects[0]?.fileName;
  // a second program over the first, its host giving the first program's files (as lean's hosts do)
  const again = (give) => {
    const host = ts.createCompilerHost(options, true), read = host.getSourceFile;
    host.getSourceFile = (n, ...rest) => give(program, n) ?? read.call(host, n, ...rest);
    const next = ts.createProgram({ rootNames: program.getRootFileNames(), options, host, oldProgram: program });
    return next.getSemanticDiagnostics().length;
  };
  let raw = null; try { again((p, n) => p.getSourceFile(n)); raw = 'no error'; } catch (e) { raw = String(e.message).split('\n')[0]; }
  check('the fault: a host giving the program\'s file as it is is refused by TypeScript', /redirect source file/.test(raw), raw);
  if (name) {
    const got = hostFile(program, name);
    check('hostFile gives the file\'s own source, not the redirect', got && !got.redirectInfo && path.resolve(got.fileName) === path.resolve(name) && got.text === fs.readFileSync(name, 'utf8'), got ? `${path.relative(dir, got.fileName)} redirect ${!!got.redirectInfo}` : 'nothing');
  }
  let held = null; try { held = `${again(hostFile)} diagnostic(s)`; } catch (e) { held = String(e.message).split('\n')[0]; }
  check('a host giving hostFile\'s files makes the second program, with no diagnostic', held === '0 diagnostic(s)', held);
  const other = hostFile(program, path.join(dir, 'a.ts'));
  check('a file that is no redirect is given as the program holds it', other === program.getSourceFile(path.join(dir, 'a.ts')), other ? 'the same object' : 'nothing');
  // every host of lean that gives a held program's files goes through hostFile
  const raws = ['common.mjs', 'translate/faithful.mjs', 'exec/proposed.mjs', 'typed.mjs', 'exec/run.mjs'].flatMap((f) => fs.readFileSync(path.join(lean, f), 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => /[pP]rogram\.getSourceFile\([a-zA-Z]+\)\s*\?\?\s*\w+\.call\(host/.test(l)));
  check('no host of lean hands on program.getSourceFile(name) as it is', !raws.length, raws.map(([f, n]) => `${f}:${n}`).join(', ') || 'none');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }

let failed = false;
for (const r of results) if (!r.ok) { failed = true; console.log(`FAIL ${r.name}: ${r.detail}`); }
if (!brk) {
  const b = spawnSync(process.execPath, [self, '--break', 'hs-host-redirect'], { encoding: 'utf8' });
  if (b.status !== 1) { failed = true; console.log(`FAIL --break hs-host-redirect stayed green (exit ${b.status})`); }
  console.log(`hs-host-redirect: ${results.filter((r) => r.ok).length}/${results.length}; --break hs-host-redirect ${b.status === 1 ? 'red' : 'GREEN'}${failed ? ' — FAILED' : ''}`);
} else console.log(`hs-host-redirect --break ${brk}: ${results.filter((r) => !r.ok).length} red of ${results.length}`);
process.exit(failed ? 1 : 0);
