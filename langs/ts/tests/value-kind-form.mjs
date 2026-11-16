// (lane m-tail-proof, design/value-kind-form.md) The written expectation states a value as the code's own API shows it: an
// instance as its class (imported from the module that exports it) with its own fields, a typed array and a buffer as a
// literal of their kind, an error with its own fields, an iterator by the protocol it answers.
// --break: LEAN_BREAK=value-kind-form, the plain form as before: red.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'value-kind-form'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
let checks = 0;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'valuekind-'));
const ok = (c, m) => { if (!c) { console.error(`value-kind-form: FAIL ${m}`); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(1); } checks++; };
const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); };
try {
  git('init', '-q');
  write('package.json', JSON.stringify({ name: 'value-kind-fixture', private: true, type: 'module', scripts: { test: 'vitest run' }, devDependencies: { vitest: '^3.0.0' } }));
  write('src/other.js', 'export const two = 2;\n');
  write('src/emitter.js', 'export class Emitter {\n  constructor(options) { this.options = options; this.count = 0; }\n}\n');
  git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
  write('src/kinds.js', `import { Emitter } from './emitter.js';
export class Box {
  constructor(n) { this.n = n; this.tags = new Float32Array([n, 2]); }
}
export function makeBox(n) {
  return new Box(n > 3 ? n : 1);
}
export function makeEmitter(n) {
  return new Emitter(n > 3 ? 'big' : 'small');
}
export function buffers(n) {
  return new Map([[n > 3 ? 'big' : 'small', new ArrayBuffer(4)]]);
}
export class Failure extends Error {
  constructor(code) { super('failed ' + code); this.name = 'Failure'; this.code = code; }
}
export function fail(n) {
  return new Failure(n > 3 ? 'big' : 'small');
}
`);
  git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
  const rows = await prReport({ repo: tmp, base, head, n: 10, dafnySeconds: 5, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
  const rec = (unit) => (rows.find((r) => r.file === 'src/kinds.js' && r.unit === unit)?.records ?? []).find((r) => r.kind === 'new:proposed-test');
  const text = (unit) => { const r = rec(unit); ok(r && typeof r.text === 'string', `a test of ${unit} is written (${JSON.stringify(rows.filter((x) => x.file === 'src/kinds.js').map((x) => [x.unit, x.verdict, (x.records ?? []).map((y) => [y.kind, y.reason ?? ''])]))})`); return r.text; };
  const box = text('makeBox');
  ok(/import \{ Box as cls_Box \} from '\.\/kinds(\.js)?';/.test(box), `the instance's class is imported from the unit's module (${box.split('\n').slice(0, 4).join(' | ')})`);
  ok(/Object\.assign\(Object\.create\(cls_Box\.prototype\), \{ n: \d+, tags: new Float32Array\(\[\d+, 2\]\) \}\)/.test(box), `the instance is its class with its own fields, the typed array a literal of its kind (${box.split('\n').find((l) => /expect\(makeBox/.test(l))})`);
  const em = text('makeEmitter');
  ok(/import \{ Emitter as cls_Emitter \} from '\.\/emitter\.js';/.test(em) && /Object\.create\(cls_Emitter\.prototype\), \{ count: 0, options: "(big|small)" \}/.test(em), `a class of another module of the load is imported from it (${em.split('\n').slice(0, 4).join(' | ')})`);
  const bf = text('buffers');
  ok(/new Map\(\[\["(big|small)", new ArrayBuffer\(4\)\]\]\)/.test(bf), `a buffer is a literal of its kind (${bf.split('\n').find((l) => /expect\(buffers/.test(l))})`);
  const fl = text('fail');
  ok(/Object\.setPrototypeOf\(Object\.assign\(Object\.assign\(new Error\("failed (big|small)"\), \{ name: "Failure" \}\), \{ code: "(big|small)" \}\), cls_Failure\.prototype\)/.test(fl), `an error is its class with its own fields (${fl.split('\n').find((l) => /expect\(fail/.test(l))})`);
  ok(JSON.stringify(rec('makeBox').valueKinds?.imported) === '["Box from ./kinds.js"]' || JSON.stringify(rec('makeBox').valueKinds?.imported) === '["Box from ./kinds"]', `the record names the imported class (${JSON.stringify(rec('makeBox').valueKinds ?? null)})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`value-kind-form: ${checks} checks pass`);
process.exit(0);
