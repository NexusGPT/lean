// Lane w9ez (design/w9ez-aligned-trace.md): the first difference of two traces is aligned as the later regions are, so a
// request one side drops is sited at its own statement on the side that holds it, not at the other side's next request.
// trace_dropped_call: close drops one request of three (flush); open adds one (ready).
// 1. close, plain: WITNESS; the witness's site is the dropped request's parent line, no candidate record, attributed by
//    site to the deleting hunk (its candidate side the line it sits before).
// 2. close, under LEAN_BREAK=w9ez-aligned-trace: WITNESS; the site is the candidate's next request, nine lines below.
// 3. open, both ways: the added request is sited at its own candidate line; the kind names the absent parent record only
//    when aligned.
// 4. two runs byte-equal.
// --break: LEAN_BREAK=w9ez-aligned-trace on every run: part 1 fails.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const MINE = ['w9ez-aligned-trace'];
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...MINE].filter(Boolean).join(',');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9ez-'));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`w9ez-aligned-trace: FAIL ${m}`); process.exit(1); } checks++; };
const node = (args, extra = {}) => { const r = spawnSync('node', args, { encoding: 'utf8', env: { ...process.env, ...extra }, maxBuffer: 1 << 26 }); if (r.status !== 0) throw new Error(`${args.join(' ')}: exit ${r.status}: ${(r.stderr || '').slice(-400)}`); return r; };
const pairDir = path.join(here, 'pairs', 'trace_dropped_call');
const runUnit = (unit, brk, tag) => {
  const out = path.join(tmp, `${unit}_${tag}.json`);
  node([path.join(lean, 'exec/run.mjs'), '--parent', path.join(pairDir, 'parent.ts'), '--candidate', path.join(pairDir, 'candidate.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--out', out], { LEAN_BREAK: [process.env.LEAN_BREAK, ...brk].filter(Boolean).join(',') });
  return JSON.parse(fs.readFileSync(out, 'utf8'));
};
const lineOf = (file, text) => { const i = fs.readFileSync(path.join(pairDir, file), 'utf8').split('\n').findIndex((l) => l.includes(text)); if (i < 0) throw new Error(`${file}: no line holds ${text}`); return i + 1; };
const FLUSH = lineOf('parent.ts', "log('flush')"), DONE = lineOf('candidate.ts', "log('done')"), READY = lineOf('candidate.ts', "log('ready')");
const traceWitness = (r) => (r.witnesses ?? []).find((w) => w.where?.field === 'trace') ?? null;

// 1. close, plain: the dropped request at its own parent line
{
  const r = runUnit('close', [], 'plain');
  const w = traceWitness(r);
  ok(r.verdict === 'WITNESS' && w, `close: WITNESS with a trace witness (${r.verdict}, ${JSON.stringify(r.witnesses?.map((x) => x.where?.field))})`);
  const L = w.where.lines;
  ok(L.kind === 'effect; candidate record absent' && L.candidate === null && L.parent?.start === FLUSH, `close: the site is the dropped request's parent line ${FLUSH} with no candidate record (${JSON.stringify(L)})`);
  ok(w.where.hunk?.by === 'site' && w.where.hunk.lines?.parent?.[0] === FLUSH && w.where.hunk.lines?.candidate === null && w.where.hunk.before?.candidate === FLUSH, `close: attributed by site to the deleting hunk, standing before candidate line ${FLUSH} (${JSON.stringify(w.where.hunk)})`);
  ok(w.where.parent?.op === 'call' && w.where.candidate === null && w.where.index === 1, `close: the parent's second event, no candidate event (${JSON.stringify({ parent: w.where.parent, candidate: w.where.candidate, index: w.where.index })})`);
  // 4. two runs byte-equal
  const again = runUnit('close', [], 'again');
  ok(JSON.stringify(again) === JSON.stringify(r), 'close: two runs byte-equal');
}
// 2. close, under the break: the next request's line
{
  const r = runUnit('close', MINE, 'off');
  const w = traceWitness(r), L = w?.where?.lines;
  ok(r.verdict === 'WITNESS' && w && L.kind === 'effect' && L.candidate?.start === DONE && L.parent?.start === FLUSH, `close: under the break the site is the candidate's next request, line ${DONE} (${JSON.stringify(L)})`);
}
// 3. open: the added request at its own candidate line either way
{
  const plain = runUnit('open', [], 'plain'), off = runUnit('open', MINE, 'off');
  const a = traceWitness(plain), b = traceWitness(off);
  ok(plain.verdict === 'WITNESS' && a?.where.lines.candidate?.start === READY && a.where.lines.kind === 'effect; parent record absent' && a.where.lines.parent === null, `open: the added request at candidate line ${READY}, no parent record (${JSON.stringify(a?.where?.lines)})`);
  ok(off.verdict === 'WITNESS' && b?.where.lines.candidate?.start === READY && b.where.lines.kind === 'effect', `open: under the break the same candidate line ${READY}, read against the parent's next request (${JSON.stringify(b?.where?.lines)})`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`w9ez-aligned-trace: ${checks} checks pass${BREAK ? ' (--break: expected to fail)' : ''}`);
