#!/usr/bin/env node
// (lane m-world-restate, design/file-url.md) lean and the program under check under folders whose names hold `#` and a
// space, as a checkout (`<owner>__<repo>#<pr>`) or a user's folder (`My Projects`) may be. One check per site of
// exec/file-url.mjs's pair:
//   self    lean's own place (selfPath): lean, copied under such a folder, runs a unit (check.mjs exits 0, its tables found)
//   writer  the writer's own load (new-unit.mjs, already pathToFileURL): the written test states the unit's folder
//   meta    lane B's load of the program (run.mjs urlOfPath, metaPaths): `fileURLToPath(import.meta.url)` and
//           `import.meta.dirname` read the unit's own folder: a candidate computing it is equal to a parent stating it
//   frames  a thrown value's frame (fake.mjs thrownAt): a module's frame, its encoded URL, is read as its path
//   trace   a recorded call's frame (transitions.mjs fileOfLine, TRACE_FILE): the recorder's own frame is lean's, the
//           caller's is the module's path
//   node tests/file-url.mjs                     every check passes
//   node tests/file-url.mjs --break <name>      LEAN_BREAK=<name> (file-url-self, file-url-meta, file-url-frames): red, exit 1
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const bi = process.argv.indexOf('--break'), BREAK = bi > 0 ? process.argv[bi + 1] : null;
const env = { ...process.env, LC_ALL: 'en_US.UTF-8', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK].filter(Boolean).join(',') };
if (BREAK) process.env.LEAN_BREAK = env.LEAN_BREAK;
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'file-url-'));
try {
  const lean = path.join(top, 'lean #copy x'), repo = path.join(top, 'repo #fix x');
  fs.cpSync(path.join(here, '..'), lean, { recursive: true, filter: (s) => !s.includes(`${path.sep}tests${path.sep}pairs`) });
  fs.mkdirSync(repo, { recursive: true });
  fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ name: 'file-url', private: true, type: 'module', devDependencies: { vitest: '^2.0.0' } }));
  fs.writeFileSync(path.join(repo, 'candidate.ts'), "import path from 'node:path';\nimport { fileURLToPath } from 'node:url';\n\nexport function folderOf(): string {\n  return path.basename(path.dirname(fileURLToPath(import.meta.url)));\n}\n\nexport function folderByDirname(): string {\n  return path.basename(import.meta.dirname);\n}\n");
  fs.writeFileSync(path.join(repo, 'thrower.mjs'), "export function fail() { throw new Error('from the module'); }\nexport function grow() { const a = []; a.push(1); return a.length; }\n");
  // self, meta: check.mjs of the copy on the two units
  for (const unit of ['folderOf', 'folderByDirname']) {
    const out = path.join(top, `${unit}.json`);
    const r = spawnSync(process.execPath, [path.join(lean, 'check.mjs'), '--candidate', path.join(repo, 'candidate.ts'), '--unit', unit, '--n', '10', '--no-project', '--out', out], { cwd: lean, env, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 240000 });
    ok(r.status === 0, `self: lean under '${path.basename(lean)}' runs ${unit} (exit ${r.status}: ${String(r.stderr).split('\n').find((l) => /Error/.test(l)) ?? ''})`);
    let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
    const rows = Array.isArray(d) ? d : d?.rows ?? d?.lean_rows ?? (d ? [d] : []);
    const t = rows.flatMap((x) => x?.records ?? []).find((x) => x?.kind === 'new:proposed-test');
    ok(!!t && t.check?.failed === 0 && t.check?.passed > 0 && t.text.includes('toEqual("repo #fix x")'), `writer: the test of ${unit} states the unit's own folder, "repo #fix x" (${t ? (t.text.match(/toEqual\(([^)]*)\)/) ?? [])[1] : 'no test'})`);
  }
  // meta: lane B (run.mjs) on a pair: the parent states the folder, the candidate computes it from its own URL
  fs.writeFileSync(path.join(repo, 'parent.ts'), "export function folderOf(): string {\n  return 'repo #fix x';\n}\n\nexport function folderByDirname(): string {\n  return 'repo #fix x';\n}\n");
  for (const unit of ['folderOf', 'folderByDirname']) {
    const out = path.join(top, `b-${unit}.json`);
    const r = spawnSync(process.execPath, [path.join(lean, 'exec', 'run.mjs'), '--parent', path.join(repo, 'parent.ts'), '--candidate', path.join(repo, 'candidate.ts'), '--unit', unit, '--n', '10', '--no-project', '--out', out], { cwd: lean, env, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 240000 });
    let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
    const v = d?.verdict ?? d?.result?.verdict ?? null;
    ok(r.status === 0 && typeof v === 'string' && v.startsWith('PASS'), `meta: lane B reads ${unit}'s own folder, equal to the parent's "repo #fix x" (exit ${r.status}, verdict ${v}${d?.witness ? `, witness ${JSON.stringify(d.witness).slice(0, 160)}` : ''})`);
  }
  // frames: a thrown value's frame, read by the copy's fake.mjs
  const fake = await import(pathToFileURL(path.join(lean, 'exec', 'fake.mjs')).href);
  const mod = await import(pathToFileURL(path.join(repo, 'thrower.mjs')).href);
  let thrown = null; try { mod.fail(); } catch (e) { thrown = e; }
  const at = fake.render(thrown)?.$at;
  ok(!!at && typeof at.file === 'string' && at.file.endsWith(path.join('repo #fix x', 'thrower.mjs')) && at.kind === 'repository', `frames: the thrown value's place is the module's path (${JSON.stringify(at)})`);
  // trace: a call recorded while the window is open, by the copy's transitions.mjs
  const tr = await import(pathToFileURL(path.join(lean, 'exec', 'transitions.mjs')).href);
  const records = [], seen = [];
  tr.startRecording(records, undefined, { keep: (f) => { seen.push(f); return true; } });
  try { mod.grow(); } finally { tr.stopRecording(); }
  const files = [...new Set(seen.filter(Boolean))];
  console.log(`trace: ${records.length} record(s), caller files ${JSON.stringify(files)}`);
  ok(files.length > 0 && files.every((f) => f.endsWith(path.join('repo #fix x', 'thrower.mjs'))), `trace: a recorded call's caller is the module's path, never the recorder's own file (${JSON.stringify(files)})`);
} finally { fs.rmSync(top, { recursive: true, force: true }); }
console.log(`file-url: ${all - failed} of ${all} checks pass${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
