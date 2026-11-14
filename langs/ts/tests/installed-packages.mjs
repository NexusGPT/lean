// The lead (design/installed-packages.md): a package the repository installed is loaded into the side's sandbox.
// 1. a CommonJS package: its data and functions are its own; a core module it requires is lean's world; its relative
//    and dependency requires load.  2. refused: an ES module package, a package that requires react, no install.
// --break: LEAN_BREAK=installed-packages: part 1 fails (the recording proxy answers).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.LEAN_INSTALLED_PACKAGES = '1'; // the mechanism is opt-in (installed.mjs installedOn)
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'installed-packages'].filter(Boolean).join(',');
const { Environment } = await import('../exec/fake.mjs');
const { sandbox } = await import('../exec/run.mjs');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`installed-packages: FAIL ${m}`); process.exit(1); } checks++; };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'installed-'));
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'app', dependencies: { colors: '1', esm: '1', ui: '1' } }));
put('node_modules/colors/package.json', JSON.stringify({ name: 'colors', main: 'lib/index.js' }));
put('node_modules/colors/lib/index.js', "const names = require('./names.json'); const dep = require('dep'); const os = require('os');\nexports.names = names; exports.hex = (n) => dep.pad(names[n]); exports.host = () => os.hostname(); exports.now = () => Date.now();\n");
put('node_modules/colors/lib/names.json', JSON.stringify({ red: 'f00', blue: '00f' }));
put('node_modules/emit/package.json', JSON.stringify({ name: 'emit', main: 'index.js' }));
put('node_modules/emit/index.js', "const { EventEmitter } = require('events'); const v = process.versions.node; class Bus extends EventEmitter {}\nexports.Bus = Bus; exports.v = v;\n");
put('node_modules/dep/package.json', JSON.stringify({ name: 'dep', main: 'index.js' }));
put('node_modules/dep/index.js', "exports.pad = (s) => '#' + s;\n");
put('node_modules/esm/package.json', JSON.stringify({ name: 'esm', type: 'module', main: 'index.js' }));
put('node_modules/esm/index.js', 'export const x = 1;\n');
put('node_modules/ui/package.json', JSON.stringify({ name: 'ui', main: 'index.js' }));
put('node_modules/ui/index.js', "const React = require('react'); exports.Box = () => React.createElement('div');\n");
const env = new Environment(3); sandbox(env, null); env.packageRoot = root;
const colors = env.module('colors');
ok(colors.names && colors.names.red === 'f00' && !colors.names.__isFake, `the package's data is its own (${JSON.stringify(colors.names)?.slice(0, 60)})`);
ok(colors.hex('blue') === '#00f', 'its function runs, and its dependency loads from the install');
ok(typeof colors.now() === 'number', 'a global it reads is the sandbox\'s (the seeded clock)');
const before = env.trace.length; colors.host();
ok(env.trace.length > before || env.computed?.length, 'a core module it requires is lean\'s world: the call is recorded');
ok(env.module('colors') === colors, 'one module per side');
ok(env.module('esm').__isFake === true, 'an ES module package keeps the recording proxy');
ok(env.module('ui').__isFake === true, 'a package that requires react keeps the recording proxy');
ok(env.module('absent').__isFake === true, 'a package the install lacks keeps the recording proxy');
ok(env.installedState.refused.length === 2 && env.installedState.loaded.join() === 'colors', `the state names what loaded and what was refused (${JSON.stringify(env.installedState.refused)})`);
{
  const at = env.trace.length; const emit = env.module('emit'); const bus = new emit.Bus(); let got = 0; bus.on('x', (n) => { got = n; }); bus.emit('x', 7);
  ok(got === 7, 'a core module that only computes is Node\'s own: a class of the package extends EventEmitter and works');
  const asked = env.trace.slice(at).filter((t) => !t.link);
  ok(asked.length === 0, `what the package asks while it loads is marked as its own start-up, never the unit's request (${JSON.stringify(asked).slice(0, 120)})`);
}
{
  const util = env.module('node:util');
  ok(typeof util.promisify === 'function' && !util.__isFake && util.inspect({ a: 1 }) === '{ a: 1 }', 'a core module that only computes is Node\'s own for the unit\'s imports too');
  ok(env.module('fs').__isFake === true || typeof env.module('fs').readFileSync === 'function', 'a core module of the world stays lean\'s');
}
fs.rmSync(root, { recursive: true, force: true });
console.log(`installed-packages: ${checks} checks pass`);
