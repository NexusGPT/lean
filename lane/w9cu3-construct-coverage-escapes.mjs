// the escapes section of tests/run.mjs, alone: escapes.mjs <lean tree> <out.jsonl> — per fixture, does the lint refuse it
// naming its rule (or grade it opaque), and does the translator refuse its first exported function
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const [lean, out] = process.argv.slice(2);
const ts = path.join(lean, 'langs/ts'), escDir = path.join(lean, 'fixtures/escapes/ts');
const { opaqueGrade } = await import(path.join(ts, 'lint/lint.mjs')); const { opaqueCallsForm } = await import(path.join(ts, 'lint/opaque-calls.mjs'));
const tmp = path.join(path.dirname(out), 'tmp'); fs.mkdirSync(tmp, { recursive: true });
fs.writeFileSync(out, '');
const only = process.argv[4] ? new Set(process.argv[4].split(',')) : null;
for (const f of fs.readdirSync(escDir).filter((x) => x.endsWith('.ts') && (!only || only.has(x))).sort()) {
  const file = path.join(escDir, f), src = fs.readFileSync(file, 'utf8'), name = f.replace(/\.ts$/, '');
  const want = (src.match(/^\/\/ expect:\s*(\S+)/m) ?? [])[1];
  const cu = (src.match(/^\/\/ candidate-unit:\s*(\S+)/m) ?? [])[1];
  const l = spawnSync('nice', ['-n', '15', 'node', path.join(ts, 'lint/lint.mjs'), ...(cu ? ['--candidate', file, '--unit', cu, '--n', '1', '--no-project'] : [file])], { cwd: ts, encoding: 'utf8', env: { ...process.env, TMPDIR: tmp }, maxBuffer: 1 << 26 });
  const hit = (l.stdout ?? '').split('\n').some((line) => new RegExp(`\\s${want}\\s`).test(line));
  const grade = opaqueGrade(want) !== 'none' ? opaqueGrade(want) : opaqueCallsForm(want)?.form ?? 'none';
  const graded = grade !== 'none' && (l.stdout ?? '').split('\n').some((line) => new RegExp(`\\s${want}\\s+\\[opaque: `).test(line));
  const lintOk = grade !== 'none' ? graded || (l.status === 1 && hit) : l.status === 1 && hit;
  const fn = (src.match(/^export (?:async )?function (\w+)/m) ?? [])[1];
  let tr = null;
  if (fn && !cu) { const t = spawnSync('nice', ['-n', '15', 'node', path.join(ts, 'translate/translate.mjs'), file, '--fn', fn, '--out', path.join(tmp, `esc_${name}.dfy`)], { cwd: ts, encoding: 'utf8', env: { ...process.env, TMPDIR: tmp }, maxBuffer: 1 << 26 }); tr = t.status === 1; }
  fs.appendFileSync(out, JSON.stringify({ name, want, lintOk, lintStatus: l.status, translateRefuses: tr }) + '\n');
}
