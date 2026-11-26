#!/usr/bin/env node
// tests/module-reader.mjs (m-hard-ask, design/module-reader.md, the lead's M3 of 23 Nov): a unit that returns nothing and
// writes its module's state is tested through a reader of the same module, found by a draw. Stand-ins through check.mjs,
// new units, each against LEAN_BREAK=module-reader (no reader sought, as before):
//   1. a binding written, a reader that returns it: the test gains a case on its own fresh load through the reader, the
//      planted changes are caught through it, the text passes lean's runner model, the record says through which reader
//   2. a module with no reader (its only other export takes an argument): the text byte for byte as before, no reader key
//   3. a reader that returns a constant: not taken (its outcome does not follow the write)
//   4. a reader that reads the clock: not taken (it asks the world)
// `node tests/module-reader.mjs` passes; `--break` must fail 1, 3 and 4.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const BREAK = process.argv.includes('--break'), OFF = 'module-reader';
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'module-reader-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const run = (name, unit, src, extraBreak = null) => {
  const d = path.join(tmp, name); fs.mkdirSync(path.join(d, 'src'), { recursive: true });
  fs.writeFileSync(path.join(d, 'src', 'unit.ts'), src);
  fs.writeFileSync(path.join(d, 'package.json'), '{ "type": "module", "scripts": { "test": "vitest run" }, "devDependencies": { "vitest": "^1.6.0" } }\n');
  fs.writeFileSync(path.join(d, 'tsconfig.json'), '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "noEmit": true } }\n');
  const brk = [process.env.LEAN_BREAK, BREAK ? OFF : null, extraBreak].filter(Boolean).join(',');
  const env = { ...process.env, LEAN_NET: 'deny', ...(brk ? { LEAN_BREAK: brk } : {}) };
  if (!brk) delete env.LEAN_BREAK;
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(ts, 'check.mjs'), '--candidate', path.join(d, 'src', 'unit.ts'), '--unit', unit, '--n', '24', '--project', path.join(d, 'tsconfig.json'), '--json'], { env, encoding: 'utf8', cwd: ts, maxBuffer: 1 << 26 });
  let j = null; try { j = JSON.parse(r.stdout); } catch { j = null; }
  const t = (j?.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null;
  return { t, mu: t?.mutants ?? null, tr: t?.throughReader ?? null, ms: Date.now() - t0 };
};
const said = (x) => `killed ${x.mu?.killed} of ${x.mu?.planted}, check ${x.t?.check?.passed}/${x.t?.check?.selected}, throughReader ${JSON.stringify(x.tr)}, ${x.ms} ms`;
const SETTER = 'let availability = "unknown";\nexport function getAvailability(): string { return availability; }\nexport function publish(next: string): void {\n  if (availability === next) return;\n  availability = next;\n}\n';
// (candidate 52) with module-reader off, the state read after a write (LEAN_BREAK=state-after-write) reaches the same
// state through the same public reader and kills the same plants: the off control breaks both, so that the difference
// this check shows is this mechanism's own
{ const a = run('setter', 'publish', SETTER), b = run('setter-off', 'publish', SETTER, OFF + ',state-after-write');
  check(!!a.t && a.tr?.reader === 'getAvailability' && a.tr.cases > 0 && a.mu?.killed > (b.mu?.killed ?? 0) && a.t.check?.passed === a.t.check?.selected && !a.t.check?.world && /vi\.resetModules\(\);\n\s*const m = await import\(/.test(a.t.text) && /through getAvailability/.test(a.tr.claim ?? ''), `1. through the reader: ${said(a)} | off: ${said(b)}`); }
const NOREADER = 'let count = 0;\nexport function bump(n: number): void {\n  count += n;\n}\nexport function countOf(scale: number): number { return count * scale; }\n';
{ const a = run('noreader', 'bump', NOREADER), b = run('noreader-off', 'bump', NOREADER, OFF); check(!!a.t && !!b.t && a.t.text === b.t.text && a.tr === null, `2. no reader: as before, byte for byte (${said(a)} | off: ${said(b)})`); }
const CONSTANT = 'let availability = "unknown";\nexport function version(): string { return "v1"; }\nexport function publish(next: string): void {\n  if (availability === next) return;\n  availability = next;\n}\n';
{ const a = run('constant', 'publish', CONSTANT); check(!!a.t && a.tr?.reader === null && (a.tr?.tried ?? []).some((x) => x.reader === 'version' && /does not follow the write/.test(x.not)), `3. a constant reader is not taken: ${said(a)}`); }
const CLOCK = 'let last = 0;\nexport function since(): number { return Date.now() - last; }\nexport function mark(at: number): void {\n  last = at;\n}\n';
{ const a = run('clock', 'mark', CLOCK); check(!!a.t && a.tr?.reader === null && (a.tr?.tried ?? []).some((x) => x.reader === 'since' && /asks the world/.test(x.not)), `4. a reader that reads the clock is not taken: ${said(a)}`); }
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `module-reader: ${bad} of ${n} check(s) failed` : `module-reader: ${n} checks pass`);
process.exit(bad ? 1 : 0);
