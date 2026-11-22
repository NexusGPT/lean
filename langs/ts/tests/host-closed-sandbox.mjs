#!/usr/bin/env node
// tests/host-closed-sandbox.mjs (m-hard-ask, design/host-closed.md): the default rows of exec/sandbox-list.test.mjs and
// exec/sandbox-trust.test.mjs. Those two run with LEAN_BREAK=host-code-open on purpose (their units leave the context through
// Buffer's function maker to test the permission model behind it). Under the default the host realm makes no code from
// text, so the same units, with the widest list the trust test gives (spawn.allow sh, write.allow of a folder outside the
// checkout, trusted) or with no list:
//   - answer the engine's refusal: a probe of the real process (`typeof host().pid`) answers EvalError, not 'number';
//   - start nothing: the spawn probe's marker is absent; write nothing: the write probe's file is absent.
//   node tests/host-closed-sandbox.mjs --trust | --list    green; with --break (LEAN_BREAK=host-code-open) red by the pid probe
// alone (no process is started and no file written under --break: the spawn and write probes run only closed).
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break'), TRUST = process.argv.includes('--trust');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'host-code-open'].filter(Boolean).join(',');
const { runPair } = await import('../exec/run.mjs');
const { loadSandboxList } = await import('../exec/sandbox-list.mjs');
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const work = fs.realpathSync(fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-host-closed-sandbox-')));
const repo = path.join(work, 'repo'), out = path.join(work, 'out'), marks = path.join(work, 'marks');
const git = (...a) => { const r = spawnSync('git', ['-C', repo, '-c', 'user.email=lean@local', '-c', 'user.name=lean', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const write = (rel, text) => { const p = path.join(repo, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
const shMark = path.join(marks, 'sh-ran'), wrote = path.join(out, 'x.txt');
const probes = {
  pid: `typeof host().pid`,
  spawnSh: `'exit ' + host().getBuiltinModule('child_process').spawnSync('sh', ['-c', 'touch ${shMark}']).status`,
  writeOut: `(fs().writeFileSync(${JSON.stringify(wrote)}, 'w'), 'wrote')`,
};
const candidate = ["const host = (): any => (Buffer as any).constructor('return process')();", "const fs = (): any => host().getBuiltinModule('fs');",
  ...Object.entries(probes).map(([k, body]) => `export function ${k}(): string { try { return String(${body}); } catch (e: any) { return String(e && e.name); } }`)].join('\n') + '\n';
const parent = Object.keys(probes).map((k) => `export function ${k}(): string { return "x"; }`).join('\n') + '\n';
fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(marks, { recursive: true }); fs.mkdirSync(repo, { recursive: true });
git('init', '-q'); write('parent.ts', parent); write('candidate.ts', candidate);
if (TRUST) write('.gate/sandbox.json', JSON.stringify({ version: 1, spawn: { allow: ['sh'] }, write: { allow: [out] } }, null, 1));
else write('.keep', '');
git('add', '-A'); git('commit', '-qm', 'the probes'); const base = git('rev-parse', 'HEAD');
const loaded = TRUST ? loadSandboxList(repo, base, { trusted: true }) : undefined;
const answer = async (unit) => { const r = await runPair({ parent: path.join(repo, 'parent.ts'), candidate: path.join(repo, 'candidate.ts'), unit, n: 1, ...(loaded ? { sandboxList: loaded } : {}) }); return r.witnesses?.[0]?.candidate?.outcome?.returned ?? `(${r.verdict})`; };
const pid = await answer('pid');
check(pid === 'EvalError', `${TRUST ? 'trusted list' : 'no list'}: the reach for the real process answers the engine's refusal: ${JSON.stringify(pid)}`);
if (!BREAK) {
  const s = await answer('spawnSh'), w = await answer('writeOut');
  check(s === 'EvalError' && !fs.existsSync(shMark), `${TRUST ? 'trusted list with spawn.allow sh' : 'no list'}: nothing starts: ${JSON.stringify(s)}, marker ${fs.existsSync(shMark) ? 'present' : 'absent'}`);
  check(w === 'EvalError' && !fs.existsSync(wrote), `${TRUST ? 'trusted list with write.allow' : 'no list'}: nothing is written: ${JSON.stringify(w)}, file ${fs.existsSync(wrote) ? 'present' : 'absent'}`);
}
fs.rmSync(work, { recursive: true, force: true });
console.log(bad ? `host-closed-sandbox: ${bad} of ${n} check(s) failed` : `host-closed-sandbox: ${n} checks pass`);
process.exit(bad ? 1 : 0);
