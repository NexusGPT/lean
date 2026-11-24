// Lane w9bd-early-exit (design/w9bd-early-exit.md): a world answer that ends every input before the change must not mask it.
// 1. exec/called.mjs: the members a statement calls and reads nowhere else; an optional call, a guard, a nested
//    statement are not such calls.
// 2. fake-callable-member: a member the running statement calls is answered a handle (fake.mjs calledHere, the drive's
//    draws too); a member the vendored package lacks (zod 4's `z.email` against the vendored zod 3) is the recording
//    proxy's member (fakes/lib/index.mjs withRecorded). Pair early_exit_world onKey: WITNESS; PASS-bounded under the break.
// 3. search-past-exit: pair early_exit_world labels (every input rejects at a seeded fault before the change): WITNESS
//    from the world search, an exit climb from a draw (source: world). On the shared head the reach search's unblock
//    changes (w9bm-unblock, design/w9bm-world-decided.md) take the fault back too, so the row is decided by either:
//    WITNESS with both, the exit climb's own witness with w9bm-unblock off, PASS-bounded with both off (design/w9ci-merge.md).
// 4. unreached-edit: with both off the labels row carries bound.unreached (the changed statement, the exit every draw
//    shares: a throw by a fault, its world path); under unreached-edit too, none.
// --break: LEAN_BREAK=fake-callable-member,search-past-exit,unreached-edit for every part: parts 2, 3 and 4 fail.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const MINE = ['fake-callable-member', 'search-past-exit', 'unreached-edit'];
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...MINE].filter(Boolean).join(',');
const { calledTable } = await import('../exec/called.mjs');
const { Environment } = await import('../exec/fake.mjs');
const { sandbox } = await import('../exec/run.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9bd-'));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`w9bd-early-exit: FAIL ${m}`); process.exit(1); } checks++; }; // run.mjs's hooks keep an uncaught throw from setting the exit code

// 1. the members a statement calls
{
  const src = 'function f(c: any, o: any) {\n  const v = c.get<string>("k");\n  if (o.m) o.m();\n  o.n?.();\n  xs.forEach((x) => x.p());\n  c.q(c.r);\n}\n';
  const t = calledTable(src, 'f.ts');
  const at = (line, text) => [...t.entries()].find(([k]) => k.startsWith(`${line}:${text}`))?.[1];
  ok(at(2, 'const v')?.calls.has('get'), 'a call through a typed call: `get` is called');
  ok(!at(3, 'if (o.m)')?.calls.has('m'), 'a member the statement tests (`if (o.m)`) keeps the menu');
  ok(at(3, 'o.m()')?.calls.has('m'), 'the nested statement that calls it has its own site');
  ok(!at(4, 'o.n?.()')?.calls.has('n'), 'an optional call asks whether the member is there: no such call');
  ok(at(5, 'xs.forEach')?.calls.has('p'), 'a concise arrow\'s call belongs to the statement it is written in');
  ok(at(6, 'c.q(c.r)')?.calls.has('q') && !at(6, 'c.q(c.r)')?.calls.has('r'), 'an argument read is a read, not a call');
}

// 2a. the vendored package's missing member is the recording proxy's
{
  const env = new Environment(3); sandbox(env, null);
  const { z } = env.module('zod');
  ok(typeof z.object === 'function' && typeof z.string === 'function', 'zod\'s own members are the vendored package\'s');
  ok(typeof z.email === 'function' && z.email.__isFake === true, `a member the vendored zod lacks (z.email) is a handle (${typeof z.email})`);
  env.loading = true; const s = z.email(); env.loading = false; ok(s && s.__isFake, 'its call at module evaluation answers a handle, as every world call there does');
}

// the pair
const node = (args, extra = {}) => { const r = spawnSync('node', args, { encoding: 'utf8', env: { ...process.env, ...extra }, maxBuffer: 1 << 26 }); if (r.status !== 0) throw new Error(`${args.join(' ')}: exit ${r.status}: ${(r.stderr || '').slice(-400)}`); return r; };
const pair = path.join(here, 'pairs', 'early_exit_world');
const runUnit = (unit, brk, tag) => {
  const out = path.join(tmp, `${unit}_${tag}.json`);
  node([path.join(lean, 'exec/run.mjs'), '--parent', path.join(pair, 'parent.ts'), '--candidate', path.join(pair, 'candidate.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--out', out], { LEAN_BREAK: [process.env.LEAN_BREAK, ...brk].filter(Boolean).join(',') });
  return JSON.parse(fs.readFileSync(out, 'utf8'));
};

// 2b. onKey: the handler calls the event's members
{
  const on = runUnit('onKey', [], 'on'), off = runUnit('onKey', ['fake-callable-member'], 'off');
  ok(on.verdict === 'WITNESS', `onKey: WITNESS when a called member is a function (${on.verdict})`);
  ok(off.verdict === 'PASS-bounded', `onKey: PASS-bounded when a called member draws from the menu (${off.verdict})`);
}

// 3. labels: every input rejects at a seeded fault before the change. (22 Nov, the lead's word) Since 59a176a254 (fault-once:
// a seeded fault that ended a run is drawn once per call site) a later draw passes every faulting site and reaches the
// change; the take-back is tested where it is needed, with fault-once held off (FO). Today's label with every switch on
// is checked beside it (3b).
// (the lead's word of 24 Nov) the quiet pass (design/quiet-pass.md) is one more mechanism that reaches the change before the search: held off here too, so the take-back of the
// search is tested where it is needed; the quiet pass has its own check below (3c), with every switch of the real run but fault-once.
const FO = ['fault-once', 'quiet-pass'];
{
  const on = runUnit('labels', FO, 'on'), w = on.witnesses?.[0];
  const takesFault = (i) => (i?.world ?? []).some((x) => x.startsWith('fault:')) || (i?.changes ?? []).some((x) => x.startsWith('world fault:')); // the world search's answer, or the reach search's unblock change (w9bm)
  ok(on.verdict === 'WITNESS' && w?.replayed === true && takesFault(w?.input), `labels: WITNESS from a run that takes a fault back (${on.verdict}, ${JSON.stringify(w?.input ?? null)})`);
  const again = runUnit('labels', FO, 'on2');
  ok(JSON.stringify(again) === JSON.stringify(on), 'two runs equal');
  const climb = runUnit('labels', [...FO, 'w9bm-unblock'], 'climb'), wc = climb.witnesses?.[0];
  ok(climb.verdict === 'WITNESS' && wc?.input?.source === 'world' && wc.replayed === true && (wc.input.world ?? []).some((x) => x.startsWith('fault:')), `labels: WITNESS from an exit climb that takes a fault back, the unblock changes off (${climb.verdict}, ${JSON.stringify(wc?.input ?? null)})`);
  // (22 Nov) since 9430825cd9 a start that ended at a seeded fault is run once with it taken back before the climbs
  // (bound.world.faultStarts): the witness may be that run's, with no exit climb
  ok(climb.bound?.world?.pastExit?.climbs >= 1 || climb.bound?.world?.faultStarts >= 1, `the world summary names how the fault was taken back: an exit climb or a fault start (${JSON.stringify({ pastExit: climb.bound?.world?.pastExit ?? null, faultStarts: climb.bound?.world?.faultStarts ?? null })})`);
  const off = runUnit('labels', [...FO, 'search-past-exit', 'w9bm-unblock'], 'off');
  ok(off.verdict === 'PASS-bounded', `labels: PASS-bounded without the exit climbs and the unblock changes (${off.verdict})`);
  // 4. the record
  const u = off.bound?.unreached;
  ok(u && u.statement?.line === 25 && u.exit?.kind === 'throw' && u.exit.by === 'fault' && /^fault:module:host-i18n\.i18n\.translate/.test(u.exit.world ?? '') && u.exit.inputs === u.exit.of && u.exit.of > 0, `the row says the edit never ran, and where every draw left (${JSON.stringify(u ?? null)})`);
  ok(!on.bound?.unreached && !climb.bound?.unreached, 'a run that ran the change carries no unreached record');
  const silent = runUnit('labels', [...FO, 'search-past-exit', 'w9bm-unblock', 'unreached-edit'], 'silent');
  ok(!silent.bound?.unreached, 'under unreached-edit: no record');
}
// 3b. the same fixture with every switch on (fault-once on): WITNESS from a plain draw, the input search tried nothing
{
  const today = runUnit('labels', [], 'today'), w = today.witnesses?.[0], sr = today.bound?.search ?? {};
  ok(today.verdict === 'WITNESS' && Number.isInteger(w?.input) && !sr.tried, `labels with fault-once on: WITNESS from a plain draw, no search (${today.verdict}, input ${JSON.stringify(w?.input ?? null)}, search tried ${sr.tried ?? 0})`);
}
// 3c. fault-once off, quiet-pass ON: every drawn run ends at a seeded fault, so the quiet pass runs and its draw is the witness; the row says so
{
  const q = runUnit('labels', ['fault-once'], 'quiet'), w = q.witnesses?.[0], qp = q.bound?.quietPass;
  ok(q.verdict === 'WITNESS' && w?.quiet?.faults === true && qp && qp.ran >= 1 && qp.completing >= 1 && /seeded fault/.test(qp.why) && w.replayed === true, `labels with fault-once off and the quiet pass on: a WITNESS from the quiet pass, the row naming it (${q.verdict}, quiet ${JSON.stringify(w?.quiet ?? null)}, ran ${qp?.ran ?? null}, replayed ${w?.replayed ?? null})`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`w9bd-early-exit: ${checks} checks pass${BREAK ? ' (--break: expected to fail)' : ''}`);
