// (lane m-host-module-witness, design/zero-fill-memory.md) Memory a program did not write reads the same on both sides and
// on every run: lean's unit-running processes start with Node's --zero-fill-buffers, so Buffer.allocUnsafe and
// allocUnsafeSlow (and the pool slices they hand out) read zeros, as a fresh page does. The doors stay visible: a call to
// one of them is a request of the trace (`global:Buffer.allocUnsafe`), so an old side that zero-fills and a new side that
// hands out unwritten memory still differ.
//   (a) the same unit on both sides reads 256 bytes of unwritten memory: not a witness (PASS), its returned bytes zeros;
//   (b) the parent zero-fills (Buffer.alloc) and the candidate takes unwritten memory (Buffer.allocUnsafe): a WITNESS
//       whose difference is the allocUnsafe request, on every run.
//   node tests/zero-fill-memory.mjs            the checks pass
//   node tests/zero-fill-memory.mjs --break    LEAN_BREAK=zero-fill-memory: (a) and (b) fail
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0, failed = 0;
const ok = (c, m) => { checks++; if (!c) { failed++; console.error(`zero-fill-memory: FAIL ${m}`); } };
const dir = fs.mkdtempSync(path.join(here, '..', '.zero-fill-memory-'));
const run = (tag, parent, candidate) => {
  fs.writeFileSync(path.join(dir, `${tag}-parent.ts`), parent);
  fs.writeFileSync(path.join(dir, `${tag}-candidate.ts`), candidate);
  const out = path.join(dir, `${tag}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'zero-fill-memory' : null].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, `${tag}-parent.ts`), '--candidate', path.join(dir, `${tag}-candidate.ts`), '--unit', 'bytes', '--n', '10', '--seed', '1', '--dafny-seconds', '30', '--no-project', '--out', out], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  try { const v = JSON.parse(fs.readFileSync(out, 'utf8')); return { verdict: v.certificate?.lanes?.B?.verdict ?? v.verdict, reason: v.certificate?.lanes?.B?.reason ?? v.reason, witness: (v.certificate?.lanes?.B?.witnesses ?? [])[0] ?? v.certificate?.lanes?.B?.witness ?? null, raw: v }; } catch { return { verdict: null, reason: `no verdict: exit ${r.status} ${String(r.stderr).slice(-400)}` }; }
};
let a, b;
try {
  // (a) the same reading of unwritten memory on both sides (the candidate only names the length)
  a = run('a', 'export function bytes(): number[] { return Array.from(Buffer.allocUnsafe(256)); }\n',
    'export function bytes(): number[] { const size = 256; return Array.from(Buffer.allocUnsafe(size)); }\n');
  // (b) the parent zero-fills, the candidate hands out unwritten memory
  b = run('b', 'export function bytes(): number[] { return Array.from(Buffer.alloc(256)); }\n',
    'export function bytes(): number[] { return Array.from(Buffer.allocUnsafe(256)); }\n');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
ok(/^PASS/.test(a.verdict ?? ''), `(a) unwritten memory read the same way on both sides is not a difference (lane B ${a.verdict}: ${String(a.reason ?? '').slice(0, 240)})`);
ok(b.verdict === 'WITNESS' && JSON.stringify(b.witness ?? {}).includes('Buffer.allocUnsafe'), `(b) zero-filled against unwritten memory stays a difference, named by the allocUnsafe request (lane B ${b.verdict}: ${String(b.reason ?? '').slice(0, 160)}; witness ${JSON.stringify(b.witness?.where ?? null).slice(0, 240)})`);
if (failed) { console.log(`zero-fill-memory: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`zero-fill-memory: ${checks} checks pass`);
