#!/usr/bin/env node
// The w9cr checks: lean types a file as the repository's own tsconfig does (design/w9cr-strictness-of-the-repository.md).
//   project-lookup        project-config.mjs projectConfigOf: a file under a solution-style tsconfig.json (`"files": []`,
//                         references) is read with the referenced project that covers it (tsconfig.app.json: ES2022), so
//                         its async functions are not TS2705 (Checkmate#3288's Settings). Under the break: the solution's
//                         options, ES5, TS2705 on each async function.
//   repository-strictness common.mjs repositoryRaises + lint/lint.mjs: in a project whose tsconfig sets strict false, the
//                         diagnostics only lean's strict raises (TS2454, TS2322 of strict function types) are advice, not
//                         ts-strict refusals; in a project whose JavaScript is not checked (checkJs false) the same. What
//                         stays refused: a type error the repository's own options raise too (TS2322 of a string to a
//                         number), and lean's own rules (untyped-js on a drawn parameter with no type). Under the break:
//                         every strict diagnostic refuses.
//   name-family           common.mjs RESOLUTION_CODES: TS2867 (`Bun`, the compiler's variant of TS2304 for a name
//                         @types/bun provides) is the environment's, an opaque handle, not ts-strict (cline#14303's
//                         compressRemoteHelper). Under the break: ts-strict.
//   snapshot-workspace    ci/supervise.mjs materializeSources: the source snapshot pr.mjs reads holds pnpm-workspace.yaml,
//                         so a package whose tsconfig extends a workspace package's config reads its target (ES2022) and
//                         an async function is not TS2705 (n8n#41805's recover). Under the break: TS2705.
//
//   node tests/w9cr-strictness.mjs           each check green
//   node tests/w9cr-strictness.mjs --break   each check once with its mechanism switched off: every one must be red
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ts = path.join(here, '..');
const brk = process.argv.includes('--break');
const envOf = (m) => { const env = { ...process.env }; if (m) env.LEAN_BREAK = m; else delete env.LEAN_BREAK; return env; };
const lint = (file, m, extra = []) => {
  const r = spawnSync(process.execPath, [path.join(ts, 'lint/lint.mjs'), file, '--json', ...extra], { encoding: 'utf8', env: envOf(m), maxBuffer: 1 << 26 });
  try { return JSON.parse(r.stdout); } catch { throw new Error(`lint ${file}: exit ${r.status}: ${String(r.stderr).slice(-300)}`); }
};
const codes = (fs_, pred) => fs_.filter(pred).map((f) => `${f.rule}:${/^TS(\d+)/.exec(f.msg)?.[1] ?? '-'}@${f.line}`);
const pair = (p, f) => path.join(here, 'pairs', p, f);
const git = (cwd, args) => { const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: exit ${r.status}: ${r.stderr}`); return r.stdout.trim(); };

const checks = [
  ['project-lookup', 'a file under a solution tsconfig is read with the referenced project that covers it', (m) => {
    const f = pair('repo_lib_promise', 'parent.ts');
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import { projectConfigOf } from ${JSON.stringify(path.join(ts, 'project-config.mjs'))}; console.log(projectConfigOf(${JSON.stringify(f)}))`], { encoding: 'utf8', env: envOf(m) });
    const cfg = path.basename(r.stdout.trim());
    const p2705 = codes(lint(f, m), (x) => /^TS2705/.test(x.msg));
    return { ok: cfg === 'tsconfig.app.json' && !p2705.length, detail: `${cfg}; TS2705 ${p2705.length ? p2705.join(' ') : 'none'}` };
  }],
  ['repository-strictness', 'a diagnostic only lean\'s strict raises is advice; the repository\'s own type errors and lean\'s rules stay', (m) => {
    // a strict-false project: twice/late (TS2454), shout (TS2322, strict function types); a checkJs-false project: shout
    const nn = lint(pair('repo_null_checks', 'parent.ts'), m, ['--project', pair('repo_null_checks', 'tsconfig.json')]);
    const js = lint(pair('repo_check_js', 'parent.js'), m, ['--project', pair('repo_check_js', 'tsconfig.json')]);
    const advice = lint(pair('repo_null_checks', 'parent.ts'), m, ['--project', pair('repo_null_checks', 'tsconfig.json'), '--advice']);
    const strictNn = codes(nn, (x) => x.rule === 'ts-strict' && !x.advisory), strictJs = codes(js, (x) => x.rule === 'ts-strict' && !x.advisory);
    const advised = codes(advice, (x) => x.advisory && /repository's own compiler options/.test(x.msg));
    // the controls, in a scratch copy of the strict-false project: a type error TypeScript raises without strict too
    // stays ts-strict; a JavaScript parameter with no declared type stays untyped-js
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w9cr-control-'));
    fs.copyFileSync(pair('repo_null_checks', 'tsconfig.json'), path.join(dir, 'tsconfig.json'));
    fs.writeFileSync(path.join(dir, 'own.ts'), 'export function count(s: string): number {\n  const n: number = s;\n  return n;\n}\n');
    const own = codes(lint(path.join(dir, 'own.ts'), m), (x) => x.rule === 'ts-strict' && !x.advisory);
    const untyped = codes(lint(pair('repo_drawn_untyped', 'parent.js'), m), (x) => x.rule === 'untyped-js');
    fs.rmSync(dir, { recursive: true, force: true });
    const ok = !strictNn.length && !strictJs.length && advised.length === 3 && own.length === 1 && untyped.length === 1;
    return { ok, detail: `strict false: refused ${strictNn.join(' ') || 'none'}, advised ${advised.join(' ') || 'none'}; checkJs false: refused ${strictJs.join(' ') || 'none'}; controls: TS2322 string to number ${own.join(' ') || 'not refused'}, ${untyped.join(' ') || 'untyped-js missing'}` };
  }],
  ['name-family', 'Bun (TS2867) is the environment\'s opaque handle, not a ts-strict refusal', (m) => {
    const fsr = lint(pair('repo_types_global', 'parent.ts'), m, ['--project', pair('repo_types_global', 'tsconfig.json')]);
    const bun = fsr.filter((x) => /^TS2867/.test(x.msg));
    const ok = bun.length === 2 && bun.every((x) => x.rule === 'unresolved-module' && x.handle === true);
    return { ok, detail: bun.map((x) => `${x.rule}${x.handle ? '(handle)' : ''}@${x.line}`).join(' ') || 'no TS2867' };
  }],
  ['snapshot-workspace', 'the snapshot pr.mjs reads holds pnpm-workspace.yaml: a tsconfig extending a workspace package keeps its target', (m) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w9cr-snapshot-'));
    const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
    w('pnpm-workspace.yaml', 'packages:\n  - packages/*\n');
    w('package.json', '{ "name": "root", "private": true }\n');
    w('packages/config/package.json', '{ "name": "@w/config", "version": "1.0.0" }\n');
    w('packages/config/tsconfig.base.json', '{ "compilerOptions": { "target": "ES2022", "lib": ["ES2022"], "module": "ESNext", "moduleResolution": "bundler", "strict": true } }\n');
    w('packages/app/package.json', '{ "name": "@w/app", "version": "1.0.0" }\n');
    w('packages/app/tsconfig.json', '{ "extends": "@w/config/tsconfig.base.json", "include": ["src/**/*.ts"] }\n');
    w('packages/app/src/recover.ts', 'export async function recover(id: string): Promise<string> {\n  return "sandbox " + id;\n}\n');
    git(dir, ['init', '-q']); git(dir, ['config', 'user.email', 'w9cr@lean']); git(dir, ['config', 'user.name', 'w9cr']); git(dir, ['add', '-A']); git(dir, ['commit', '-qm', 'base']);
    const run = fs.mkdtempSync(path.join(os.tmpdir(), 'w9cr-run-')), snap = path.join(run, 'sources'); // a run folder beside the checkout, as pr.mjs's: no workspace file above the snapshot is the repository's
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import { materializeSources } from ${JSON.stringify(path.join(ts, 'ci/supervise.mjs'))}; console.log(materializeSources({ repo: ${JSON.stringify(dir)}, head: 'HEAD', dir: ${JSON.stringify(snap)}, sensitivePath: () => false }))`], { encoding: 'utf8', env: envOf(m) });
    if (r.status !== 0) return { ok: false, detail: `materializeSources exit ${r.status}: ${String(r.stderr).slice(-300)}` };
    const root = r.stdout.trim();
    const held = fs.existsSync(path.join(root, 'pnpm-workspace.yaml'));
    const p2705 = codes(lint(path.join(root, 'packages/app/src/recover.ts'), m), (x) => /^TS2705/.test(x.msg));
    fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(run, { recursive: true, force: true });
    return { ok: held && !p2705.length, detail: `snapshot ${held ? 'holds' : 'lacks'} pnpm-workspace.yaml; TS2705 ${p2705.join(' ') || 'none'}` };
  }],
];

let red = 0;
for (const [mechanism, what, run] of checks) {
  let r; try { r = run(brk ? mechanism : null); } catch (e) { r = { ok: false, detail: String(e.message).slice(0, 300) }; }
  const pass = brk ? !r.ok : r.ok;
  if (!pass) red++;
  console.log(`| ${mechanism} | ${what} | ${brk ? `LEAN_BREAK=${mechanism}: ` : ''}${r.detail} | ${pass ? (brk ? 'RED as it must be' : 'PASS') : 'FAIL'} |`);
}
console.log(`w9cr-strictness${brk ? ' --break' : ''}: ${checks.length} checks, ${red} failed`);
process.exit(red ? 1 : 0);
