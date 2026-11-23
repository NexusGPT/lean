#!/usr/bin/env node
// tests/command-wrappers.mjs (m-hard-ask, design/command-wrappers.md, the lead's word of 23 Nov): a test script that sets an
// environment value before a wrapper (a coverage wrapper) that starts the runner gives that value to the runner. Lean read
// only the assignments directly before the runner's word, so `NODE_OPTIONS=--experimental-vm-modules c8 jest` read as a
// jest without ES modules, and the written test took the CommonJS form (jest.mock, require) the runner refuses ("require is
// not defined"). Checks:
//   1. commandOf reads the assignment through a wrapper (the flag reaches jest's flags)
//   2. ... through a wrapper's own options (`c8 --reporter lcov jest`)
//   3. an unknown word between the assignment and the runner: not read through, named (`unread`)
//   4. the assignment directly before the runner: read, as before
//   5. the records' shape end to end: the test is the ES form (jest.unstable_mockModule, await import), no require
//   6. the assignment directly before the runner end to end: the ES form, as before
//   7. an unknown wrapper end to end: no test, the reason names the word
//   8. a package with no such script: the written text is byte for byte the text under LEAN_BREAK=command-wrappers
//   9. an assignment of another name before an unknown word, then the runner: not unread; the text byte for byte as before
//  10. the module setting's own name with a value that does not hold the runner's module flag, before an unknown word: the
//      same, byte for byte as before
//  (7 stays: the module flag in the value before an unknown word: no test, the word named)
// `node tests/command-wrappers.mjs` passes; `--break` (LEAN_BREAK=command-wrappers) must fail at 1, 2, 3, 5 and 7.
// (9, 10 and 8 compare with the switch off, so they hold under --break too.)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const BREAK = process.argv.includes('--break');
const brk = [process.env.LEAN_BREAK, BREAK ? 'command-wrappers' : null].filter(Boolean).join(',');
if (brk) process.env.LEAN_BREAK = brk; else delete process.env.LEAN_BREAK;
const { commandOf } = await import('../exec/environment.mjs');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'command-wrappers-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const VM = '--experimental-vm-modules';
{ const c = commandOf(`NODE_OPTIONS=${VM} c8 jest --runInBand`); check(c?.runner === 'jest' && c.flags.includes(VM), `1. through a wrapper: ${JSON.stringify(c?.flags)}`); }
{ const c = commandOf(`NODE_OPTIONS=${VM} c8 --reporter lcov --all jest`); check(c?.runner === 'jest' && c.flags.includes(VM), `2. through a wrapper's options: ${JSON.stringify(c?.flags)}`); }
{ const c = commandOf(`NODE_OPTIONS=${VM} mywrap jest`); check(c?.runner === 'jest' && !c.flags.includes(VM) && c.unread?.word === 'mywrap', `3. an unknown word is not read through, it is named: ${JSON.stringify(c?.unread ?? null)}`); }
{ const c = commandOf(`NODE_OPTIONS=${VM} jest`); check(c?.runner === 'jest' && c.flags.includes(VM) && !c.unread, `4. directly before the runner, as before: ${JSON.stringify(c?.flags)}`); }
const CFG = 'export default { rootDir: ".", testEnvironment: "node", extensionsToTreatAsEsm: [".ts"], transform: { "^.+\\\\.(t|j)sx?$": ["ts-jest", { useESM: true }] }, testMatch: ["<rootDir>/test/**/*.test.ts"] };\n';
const UNIT = 'import dotenv from "dotenv";\ndotenv.config();\nexport const LEVEL = 3;\nexport function level(n: number): number { return n > LEVEL ? LEVEL : n; }\n';
const pkg = (name, test, type) => {
  const d = path.join(tmp, name); fs.mkdirSync(path.join(d, 'src'), { recursive: true }); fs.mkdirSync(path.join(d, 'test'), { recursive: true });
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ ...(type ? { type } : {}), scripts: { test }, devDependencies: { jest: '^30.2.0', 'ts-jest': '^29.4.6' }, dependencies: { dotenv: '^16.0.0' } }) + '\n');
  if (type === 'module') fs.writeFileSync(path.join(d, 'jest.config.ts'), CFG);
  fs.writeFileSync(path.join(d, 'src', 'unit.ts'), UNIT);
  fs.writeFileSync(path.join(d, 'tsconfig.json'), '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "noEmit": true } }\n');
  fs.writeFileSync(path.join(d, 'test', 'own.test.ts'), 'import { level } from "../src/unit";\ntest("own", () => { expect(level(1)).toBe(1); });\n');
  return d;
};
const proposal = (d, extraBreak = null) => {
  const env = { ...process.env, LEAN_NET: 'deny', LEAN_BREAK: [process.env.LEAN_BREAK, extraBreak].filter(Boolean).join(',') };
  if (!env.LEAN_BREAK) delete env.LEAN_BREAK;
  const r = spawnSync(process.execPath, [path.join(ts, 'check.mjs'), '--candidate', path.join(d, 'src', 'unit.ts'), '--unit', 'level', '--n', '24', '--project', path.join(d, 'tsconfig.json'), '--json'], { env, encoding: 'utf8', cwd: ts, maxBuffer: 1 << 26 });
  let j = null; try { j = JSON.parse(r.stdout); } catch { j = null; }
  const recs = j?.certificate?.newUnit?.records ?? [];
  return { test: recs.find((x) => x.kind === 'new:proposed-test') ?? null, coverage: recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason)).join(' | ') };
};
const esmForm = (t) => !!t && t.text.includes('jest.unstable_mockModule(') && t.text.includes('await import(') && !/\brequire\(/.test(t.text);
{ const p = proposal(pkg('records-shape', `NODE_OPTIONS=${VM} c8 jest --runInBand`, 'module')); check(esmForm(p.test), `5. the records' shape: the ES form: ${p.test ? p.test.text.split('\n').filter((l) => /require\(|unstable_mockModule\(|jest\.mock\(|await import\(/.test(l)).map((l) => l.trim().slice(0, 70)).join(' || ') : `no test: ${p.coverage.slice(0, 160)}`}`); }
{ const p = proposal(pkg('direct', `NODE_OPTIONS=${VM} jest --runInBand`, 'module')); check(esmForm(p.test), `6. directly before the runner: the ES form, as before`); }
{ const p = proposal(pkg('unknown-wrapper', `NODE_OPTIONS=${VM} mywrap jest --runInBand`, 'module')); check(!p.test && /'mywrap', a command lean does not read through/.test(p.coverage), `7. an unknown wrapper: no test, the word named: ${p.test ? 'a test was written' : p.coverage.slice(0, 200)}`); }
{ const d = pkg('no-wrapper', 'jest', null); const a = proposal(d), b = proposal(d, 'command-wrappers'); check(!!a.test && !!b.test && a.test.text === b.test.text, `8. no such script: the text byte for byte as before (${a.test ? a.test.text.length : 'no'} / ${b.test ? b.test.text.length : 'no'} characters)`); }
{ const c = commandOf(`TZ=UTC mywrap jest --runInBand`); const d = pkg('other-name', 'TZ=UTC mywrap jest --runInBand', 'module'); const a = proposal(d), b = proposal(d, 'command-wrappers'); check(!c?.unread && !!a.test && !!b.test && a.test.text === b.test.text, `9. another name before an unknown word: as before (unread ${JSON.stringify(c?.unread ?? null)}; ${a.test ? a.test.text.length : 'no test: ' + a.coverage.slice(0, 120)} / ${b.test ? b.test.text.length : 'no'} characters)`); }
{ const c = commandOf(`NODE_OPTIONS=--max-old-space-size=4096 mywrap jest --runInBand`); const d = pkg('setting-no-flag', 'NODE_OPTIONS=--max-old-space-size=4096 mywrap jest --runInBand', 'module'); const a = proposal(d), b = proposal(d, 'command-wrappers'); check(!c?.unread && !!a.test && !!b.test && a.test.text === b.test.text, `10. the setting's name without the module flag before an unknown word: as before (unread ${JSON.stringify(c?.unread ?? null)}; ${a.test ? a.test.text.length : 'no test: ' + a.coverage.slice(0, 120)} / ${b.test ? b.test.text.length : 'no'} characters)`); }
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `command-wrappers: ${bad} of ${n} check(s) failed` : `command-wrappers: ${n} checks pass`);
process.exit(bad ? 1 : 0);
