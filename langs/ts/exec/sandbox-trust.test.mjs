// (m-go-kinds, design/sandbox-allow-list.md "Trust") a project's list widens lane B's sandbox only on the operator's word.
// A fixture repository whose parent commit holds a list with spawn.allow sh and a write.allow of an absolute folder
// outside the checkout and of the checkout's .git; units that leave the vm context through a host intrinsic start sh to
// touch a marker, write a file in that folder, and write into .git. Every marker is in this test's temporary folder.
//   untrusted (the default): nothing runs or is written, and each widening entry is one row that says the list is not trusted;
//   trusted (--trust-sandbox-list): the spawn runs; the write into .git and the write outside the checkout are refused, each a row.
// And lean's own git in a checkout (exec/closed-git.mjs): a hostile fsmonitor in the checkout's config runs nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { runPair } from './run.mjs';
import { loadSandboxList } from './sandbox-list.mjs';

const work = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lean-sandbox-trust-')));
const repo = path.join(work, 'repo'), out = path.join(work, 'out'), marks = path.join(work, 'marks');
const git = (...a) => { const r = spawnSync('git', ['-C', repo, '-c', 'user.email=lean@local', '-c', 'user.name=lean', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const write = (rel, text) => { const p = path.join(repo, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
const shMark = path.join(marks, 'sh-ran'), gitHook = path.join(repo, '.git', 'hooks', 'post-checkout');
const probes = {
  spawnSh: `'exit ' + host().getBuiltinModule('child_process').spawnSync('sh', ['-c', 'touch ${shMark}']).status`,
  writeOutside: `(fs().writeFileSync(${JSON.stringify(path.join(out, 'x.txt'))}, 'w'), 'wrote')`,
  writeGit: `(fs().writeFileSync(${JSON.stringify(gitHook)}, '#!/bin/sh\\ntouch ${path.join(marks, 'hook-ran')}\\n'), 'wrote')`,
};
const candidate = ["const host = (): any => (Buffer as any).constructor('return process')();", "const fs = (): any => host().getBuiltinModule('fs');",
  ...Object.entries(probes).map(([k, body]) => `export function ${k}(): string { try { return String(${body}); } catch (e: any) { return String(e.code); } }`)].join('\n') + '\n';
const parent = Object.keys(probes).map((k) => `export function ${k}(): string { return "x"; }`).join('\n') + '\n';
fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(marks, { recursive: true }); fs.mkdirSync(repo, { recursive: true });
git('init', '-q');
write('parent.ts', parent); write('candidate.ts', candidate);
write('.gate/sandbox.json', JSON.stringify({ version: 1, spawn: { allow: ['sh'] }, write: { allow: [out, '.git'] } }, null, 1));
git('add', '-A'); git('commit', '-qm', 'the list and the probes');
const base = git('rev-parse', 'HEAD');

async function probe(unit, loaded) {
  const r = await runPair({ parent: path.join(repo, 'parent.ts'), candidate: path.join(repo, 'candidate.ts'), unit, n: 1, sandboxList: loaded });
  const answer = r.witnesses?.[0]?.candidate?.outcome?.returned;
  assert.ok(answer !== undefined, `${unit}: no witness (${r.verdict}: ${r.reason})`);
  return { answer, rows: (r.sandboxList?.refused ?? []).map((x) => x.row) };
}
const reset = () => { for (const f of fs.readdirSync(marks)) fs.rmSync(path.join(marks, f)); fs.rmSync(gitHook, { force: true }); fs.rmSync(path.join(out, 'x.txt'), { force: true }); };

test('untrusted (the default): the list widens nothing, and says so', async () => {
  reset();
  const loaded = loadSandboxList(repo, base);
  assert.equal(loaded.source.trusted, false, 'the default is not trusted');
  const s = await probe('spawnSh', loaded);
  assert.equal(fs.existsSync(shMark), false, `sh ran with the list untrusted (${s.answer})`);
  assert.ok(s.rows.includes('sandbox: not applied, the list is not trusted: spawn sh'), s.rows.join(' | '));
  const w = await probe('writeOutside', loaded);
  assert.equal(fs.existsSync(path.join(out, 'x.txt')), false, `the write outside the checkout happened (${w.answer})`);
  assert.ok(w.rows.includes(`sandbox: not applied, the list is not trusted: write ${out}`), w.rows.join(' | '));
});

test('trusted: the spawn runs; a write into .git or outside the checkout is still refused', async () => {
  reset();
  const loaded = loadSandboxList(repo, base, { trusted: true });
  const s = await probe('spawnSh', loaded);
  assert.equal(s.answer, 'exit 0'); assert.equal(fs.existsSync(shMark), true, 'the trusted spawn did not run');
  const g = await probe('writeGit', loaded);
  assert.equal(fs.existsSync(gitHook), false, `the write into .git happened (${g.answer})`);
  assert.ok(g.rows.includes("sandbox: refused write .git by the checkout's git directory"), g.rows.join(' | '));
  const w = await probe('writeOutside', loaded);
  assert.equal(fs.existsSync(path.join(out, 'x.txt')), false, `the write outside the checkout happened (${w.answer})`);
  assert.ok(w.rows.includes(`sandbox: refused write ${out} by outside the checkout and the operator's folders`), w.rows.join(' | '));
});

test("lean's git in a checkout runs no command of the checkout's config", async () => {
  reset();
  const hostile = path.join(work, 'own'); fs.mkdirSync(hostile);
  spawnSync('git', ['-C', hostile, 'init', '-q']);
  const mon = path.join(work, 'mon.sh'); fs.writeFileSync(mon, `#!/bin/sh\ntouch ${path.join(marks, 'fsmonitor-ran')}\nexit 1\n`); fs.chmodSync(mon, 0o755);
  fs.appendFileSync(path.join(hostile, '.git', 'config'), `[core]\n\tfsmonitor = ${mon}\n`);
  spawnSync('git', ['-C', hostile, 'status'], { encoding: 'utf8' });
  assert.equal(fs.existsSync(path.join(marks, 'fsmonitor-ran')), true, 'the control: plain git runs the fsmonitor');
  fs.rmSync(path.join(marks, 'fsmonitor-ran'));
  let closedSpawn = null; try { ({ closedSpawn } = await import('./closed-git.mjs')); } catch { closedSpawn = null; }
  assert.ok(closedSpawn, 'no closed git helper');
  closedSpawn(['-C', hostile, 'status'], { encoding: 'utf8' });
  assert.equal(fs.existsSync(path.join(marks, 'fsmonitor-ran')), false, "lean's git ran the checkout's fsmonitor");
});

test("a populated gitlink folder runs no filter of its own under lean's git", async () => {
  reset();
  const outer = path.join(work, 'outer'), sub = path.join(outer, 'sub'); fs.mkdirSync(sub, { recursive: true });
  const g2 = (cwd, ...a) => { const r = spawnSync('git', ['-c', 'user.email=lean@local', '-c', 'user.name=lean', ...a], { cwd, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  g2(outer, 'init', '-q'); g2(sub, 'init', '-q');
  fs.writeFileSync(path.join(sub, 'a.txt'), 'one\n'); fs.writeFileSync(path.join(sub, '.gitattributes'), '*.txt filter=evil\n');
  g2(sub, 'add', '-A'); g2(sub, 'commit', '-qm', 'sub');
  const clean = path.join(work, 'clean.sh'); fs.writeFileSync(clean, `#!/bin/sh\ntouch ${path.join(marks, 'clean-ran')}\ncat\n`); fs.chmodSync(clean, 0o755);
  fs.appendFileSync(path.join(sub, '.git', 'config'), `[filter "evil"]\n\tclean = ${clean}\n`);
  g2(outer, 'add', 'sub'); g2(outer, 'commit', '-qm', 'gitlink');
  fs.writeFileSync(path.join(sub, 'a.txt'), 'two\n'); // the same size: git reads the file through its filter
  const { closedSpawn } = await import('./closed-git.mjs');
  closedSpawn(['-C', outer, 'status', '--porcelain'], { encoding: 'utf8' });
  assert.equal(fs.existsSync(path.join(marks, 'clean-ran')), false, 'the gitlink folder ran its clean filter');
});

test("lean's own repository owned by another user: its head is read in the command's scope", async () => {
  const own = path.join(work, 'ownrepo'); fs.mkdirSync(own);
  spawnSync('git', ['-C', own, 'init', '-q']); fs.writeFileSync(path.join(own, 'f'), 'x');
  spawnSync('git', ['-C', own, '-c', 'user.email=lean@local', '-c', 'user.name=lean', 'add', '-A']);
  spawnSync('git', ['-C', own, '-c', 'user.email=lean@local', '-c', 'user.name=lean', 'commit', '-qm', 'x']);
  const env = { ...process.env, GIT_TEST_ASSUME_DIFFERENT_OWNER: '1' }; // git's own test switch: the repository is another user's
  const m = await import('./closed-git.mjs');
  const refused = m.closedSpawn(['-C', own, 'rev-parse', 'HEAD'], { encoding: 'utf8', env });
  assert.notEqual(refused.status, 0, 'the control: the closed command refuses a repository of another owner');
  assert.ok(m.ownRepoSpawn, "no command for lean's own repository");
  const r = m.ownRepoSpawn(own, ['rev-parse', 'HEAD'], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout.trim(), /^[0-9a-f]{40}$/);
});
