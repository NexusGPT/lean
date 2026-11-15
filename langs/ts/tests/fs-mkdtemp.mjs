// Lane q-world-tests (design/fs-mkdtemp.md): lean's fs model makes a temporary folder as Node's mkdtemp does (the prefix
// and six characters, a folder made empty, its path the answer), so a test that writes into it and the unit that reads
// it back meet the same tree; the same sequence runs on the real fs and the answers are compared by shape and value.
// --break: LEAN_BREAK=fs-mkdtemp: no such operation, the recording proxy answers a handle and the write into it fails.
import realFs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { world, moduleOf } from '../exec/fakes/protocol.mjs';
if (process.argv.includes('--break')) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'fs-mkdtemp'].filter(Boolean).join(',');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`fs-mkdtemp: FAIL ${m}`); process.exit(1); } checks++; };
const SIX = /^[A-Za-z0-9]{6}$/;
const sequence = async (fs, root) => {
  const out = {};
  const d = fs.mkdtempSync(path.posix.join(root, 'case-'));
  out.syncShape = typeof d === 'string' && d.startsWith(path.posix.join(root, 'case-')) && SIX.test(d.slice(-6));
  fs.writeFileSync(path.posix.join(d, 'a.txt'), 'hello');
  out.syncRead = fs.readFileSync(path.posix.join(d, 'a.txt'), 'utf8');
  out.syncList = fs.readdirSync(d);
  const p = await fs.promises.mkdtemp(path.posix.join(root, 'prom-'));
  out.promShape = typeof p === 'string' && SIX.test(p.slice(-6)) && p !== d;
  await fs.promises.writeFile(path.posix.join(p, 'b.txt'), 'there');
  out.promStat = (await fs.promises.stat(path.posix.join(p, 'b.txt'))).size;
  out.cb = await new Promise((res) => fs.mkdtemp(path.posix.join(root, 'cb-'), (err, x) => res(err ? err.code : SIX.test(x.slice(-6)) && fs.statSync(x).isDirectory())));
  fs.rmSync(path.posix.join(root, 'absent'), { recursive: true, force: true }); // absent on both (an undecided folder on the way is a folder in lean's tree)
  try { fs.mkdtempSync(path.posix.join(root, 'absent', 'x-')); out.missing = 'made'; } catch (e) { out.missing = `${e.code} ${e.syscall}`; }
  return out;
};
const realRoot = realFs.mkdtempSync(path.join(os.tmpdir(), 'lean-mkdtemp-'));
const theirs = await sequence(realFs, realRoot);
realFs.rmSync(realRoot, { recursive: true, force: true });
let mine;
try { const env = world(3); const fs = moduleOf(env, 'node:fs'); mine = await sequence(fs, '/tmp'); } catch (e) { mine = { threw: String(e?.message ?? e).slice(0, 160) }; }
ok(JSON.stringify(theirs) === JSON.stringify({ syncShape: true, syncRead: 'hello', syncList: ['a.txt'], promShape: true, promStat: 5, cb: true, missing: 'ENOENT mkdtemp' }), `the real fs answers the stated sequence (${JSON.stringify(theirs)})`);
ok(JSON.stringify(mine) === JSON.stringify(theirs), `lean's fs answers as the real fs (${JSON.stringify(mine)})`);
const a = moduleOf(world(5), 'node:fs').mkdtempSync('/tmp/x-'), b = moduleOf(world(5), 'node:fs').mkdtempSync('/tmp/x-');
ok(a === b, `the same seed makes the same name on both sides (${a} ${b})`);
console.log(`fs-mkdtemp: ${checks} checks pass`);
