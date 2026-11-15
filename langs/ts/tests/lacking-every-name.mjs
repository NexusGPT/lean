#!/usr/bin/env node
// (lane q-runner, design/lacking-every-name.md) jest's virtual module for a module the runner cannot resolve or lean held as
// a handle answers every name as lean's handle does, as vitest's form does. 1. the text handleStub writes; 2. that text
// under a real jest (LEAN_JEST_MODULES: a node_modules holding jest; skipped, and said so, when none is found): a module
// deeper in the load binds a name the unit's file never named.
//   node tests/lacking-every-name.mjs            the checks pass
//   node tests/lacking-every-name.mjs --break    LEAN_BREAK=lacking-every-name: red, exit 1
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'lacking-every-name'].filter(Boolean).join(',');
const { handleStub } = await import('../exec/new-test.mjs');
let failed = 0, all = 0;
const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const text = handleStub('host-kit', new Set(['window']), new Set(), 'jest', false, false, [], true);
ok(text.includes('return new Proxy({ ...m, default: ') && text.endsWith('}, { virtual: true });'), 'the jest virtual module answers every name through lean\'s handle');
ok(!handleStub('host-kit', new Set(['window']), new Set(), 'jest', false, false, [], false).includes('return new Proxy({ ...m'), 'a module the runner resolves keeps the names lean listed (not virtual)');
const nm = [process.env.LEAN_JEST_MODULES, '/root/da-installs/oracles/539e405a51f8e2fbdb3cf582/tree/node_modules'].find((d) => d && fs.existsSync(path.join(d, 'jest', 'package.json')));
if (!nm) console.log('lacking-every-name: no jest install found (LEAN_JEST_MODULES): part 2 skipped');
else {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-every-name-'));
  try {
    fs.mkdirSync(path.join(tmp, 'node_modules'));
    for (const e of fs.readdirSync(nm)) fs.symlinkSync(path.join(nm, e), path.join(tmp, 'node_modules', e));
    fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ name: 'every-name', jest: { testEnvironment: 'node', transform: {} } }));
    // the unit's file names `window` of host-kit; a module its load requires binds `registry`, which the unit never named
    fs.writeFileSync(path.join(tmp, 'deep.js'), "const { registry } = require('host-kit');\nconst { types } = registry;\nmodule.exports.kinds = () => typeof types;\n");
    fs.writeFileSync(path.join(tmp, 'unit.js'), "const { window } = require('host-kit');\nconst { kinds } = require('./deep');\nmodule.exports.label = (n) => (n < 0 ? 'neg' : 'pos') + ':' + kinds() + ':' + typeof window;\n");
    fs.writeFileSync(path.join(tmp, 'unit.label.lean.test.js'), `const { describe, it, expect } = require('@jest/globals');\n${text}\nconst { label } = require('./unit');\ndescribe('label', () => { it('label(-1)', () => { expect(label(-1)).toBe('neg:function:function'); }); });\n`);
    const r = spawnSync(process.execPath, [path.join(nm, 'jest', 'bin', 'jest.js'), '--ci', '--rootDir', tmp], { cwd: tmp, encoding: 'utf8', timeout: 240000 });
    ok(r.status === 0, `the text passes in a real jest where a deeper module binds another name (${(r.stderr ?? '').split('\n').filter((l) => /✕|●|Tests:|Error/.test(l)).slice(0, 4).join(' | ')})`);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
if (failed) { console.log(`lacking-every-name: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`lacking-every-name: ${all} checks pass`);
