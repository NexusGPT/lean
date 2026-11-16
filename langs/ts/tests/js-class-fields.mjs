// (lane m-tail-proof, design/js-class-fields.md) A JavaScript file's declared class fields are own keys of the instance (the
// engine defines them, `_event;` holds undefined), in lean's run as in the runner: the written expectation names them.
// --break: LEAN_BREAK=js-class-fields, the project's TypeScript emit mode (the field dropped), as before: red.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'js-class-fields'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
const { fileClassFieldsDefine } = await import('../common.mjs');
let checks = 0;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jsfields-'));
const ok = (c, m) => { if (!c) { console.error(`js-class-fields: FAIL ${m}`); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(1); } checks++; };
const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); };
try {
  git('init', '-q');
  write('package.json', JSON.stringify({ name: 'js-fields-fixture', private: true, type: 'module', scripts: { test: 'vitest run' }, devDependencies: { vitest: '^3.0.0' } }));
  write('src/other.js', 'export const two = 2;\n');
  write('src/emitter.js', 'export class Emitter {\n  _event;\n  _callbacks;\n  constructor(options) { this.options = options; }\n}\n');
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
  const em = rec('makeEmitter');
  ok(em && typeof em.text === 'string', `a test of makeEmitter is written (${JSON.stringify(rows.filter((x) => x.file === 'src/kinds.js').map((x) => [x.unit, x.verdict]))})`);
  const line = em.text.split('\n').find((l) => /expect\(makeEmitter/.test(l)) ?? '';
  ok(/_callbacks: undefined/.test(line) && /_event: undefined/.test(line) && /options: "(big|small)"/.test(line), `the declared fields are own keys of the instance, as the engine defines them (${line})`);
  // a Flow file's type-only field (`x: T;`) is stripped by its toolchain (Babel's flow-strip-types by default): no key
  write('src/flowed.js', '/**\n * @flow\n */\nexport class Ev {\n  _native: {[string]: mixed};\n  _stopped: boolean;\n  constructor(n) { this._native = n; this._stopped = false; }\n}\n');
  write('src/typed.js', 'export class Ev {\n  _native: Object;\n  constructor(n) { this._native = n; }\n}\n');
  ok(fileClassFieldsDefine(path.join(tmp, 'src/emitter.js')) === true, 'a plain JavaScript file defines its declared fields');
  ok(fileClassFieldsDefine(path.join(tmp, 'src/flowed.js')) === false && fileClassFieldsDefine(path.join(tmp, 'src/typed.js')) === false, "a Flow file's type-only fields are stripped, as its toolchain does");
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`js-class-fields: ${checks} checks pass`);
process.exit(0);
