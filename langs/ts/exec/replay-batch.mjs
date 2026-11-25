#!/usr/bin/env node
// The list entry of the witness replay (design/witness-replay.md): many witnesses, one process.
//
//   node exec/replay-batch.mjs --list <items.jsonl> [--item-seconds 60] [--call-seconds 3600]
//
// items.jsonl: one JSON object a line, { parent, candidate, unit, witness | witnessFile, project?, seed?, n?, ms? }:
// `witness` a row or a witness as the single entry takes it (or `witnessFile`, its path); `project` a tsconfig path,
// true (search upward, the default) or false; seed, n and ms default to the witness record's and the row's lane B bound.
// One child process (exec/replay-batch-worker.mjs) under the permission model of every item's run together judges the
// items in order, so the project's types are read once for the items that share them. Output, on stdout: one JSON line
// an item, in the order given, { k, unit, input, result, why, ..., cpuSeconds, readingSeconds, wallSeconds }, with the
// three words of the single entry (repeats, does not repeat, cannot be replayed); then one final line { done: true,
// items, answered, results, readingSeconds, cpuSeconds, wallSeconds, processes }.
// Bounds: an item past --item-seconds of the child's CPU (or three times that of wall) ends the child; that item answers
// cannot be replayed with the bound, and a new child takes the items after it. Past --call-seconds of wall every item not
// answered answers cannot be replayed with the call's bound. A child that exits during an item: that item answers cannot
// be replayed, the next child goes on. So every item gets a line. Exit 0 when every item has its line, 2 on a usage
// error. A caller that finds an item without a line counts it as cannot be replayed (no line).
// Defaults: --item-seconds 60 (one item is one input run twice on both sides, each call bounded at ms by lane B; 60 s
// is half a unit's own bound of 120 s), --call-seconds 3600 (the largest pull request of the 447 holds 75 drawn witness
// rows: at about 2 s each, well under an hour).
import { closedFlags } from './closed-host.mjs'; // (m-hard-ask, design/host-closed.md)
import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { workerSandbox, workerFlagsFrom, workerEnv } from './run.mjs';
import { retiredWords, witnessOf } from './replay-judge.mjs';

export async function runReplayList({resume = false} = {}) {
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const listF = opt('--list'); if (!listF) { console.log(JSON.stringify({ error: '--list is required' })); process.exit(2); }
const itemSeconds = Number(opt('--item-seconds', 60)), callSeconds = Number(opt('--call-seconds', 3600));
if (resume && (!a.includes('--item-seconds') || !a.includes('--call-seconds') ||
    ![itemSeconds,callSeconds].every(v => Number.isFinite(v) && v >= 0))) {
  console.log(JSON.stringify({error:'resume requires the remaining --item-seconds of CPU and --call-seconds of wall time'})); process.exitCode = 2; return;
}
const here = path.dirname(fileURLToPath(import.meta.url)), workerFile = path.join(here, 'replay-batch-worker.mjs');
const items = [];
for (const [j, l] of fs.readFileSync(listF, 'utf8').split('\n').filter((x) => x.trim()).entries()) {
  let x; try { x = JSON.parse(l); } catch (e) { console.log(JSON.stringify({ error: `line ${j + 1} of the list is not JSON: ${e.message}` })); process.exit(2); }
  const doc = x.witness ?? (x.witnessFile ? JSON.parse(fs.readFileSync(x.witnessFile, 'utf8')) : null);
  const got = witnessOf(doc ?? {}, x);
  items.push({ k: j, parent: path.resolve(x.parent), candidate: path.resolve(x.candidate), unit: x.unit, witness: got.w, kept: got.kept, ...(resume ? {resume:true, exactReplay:x.exactReplay, unitSeconds:itemSeconds} : {}), historyPlan: got.historyPlan, project: x.project ?? true, seed: Number(x.seed ?? got.seed), n: Number(x.n ?? got.n), ms: Number(x.ms ?? got.ms) });
}
// the reads of every item's run together: the permission model's flags of each (run.mjs workerSandbox), once each
const flags = []; for (const it of items) for (const f of workerSandbox({ parent: it.parent, candidate: it.candidate, unit: it.unit, project: it.project }).flags) if (!flags.includes(f)) flags.push(f);
const lines = new Array(items.length).fill(null);
const w0 = Date.now(); let readingSeconds = 0, childCpu = 0, processes = 0, printed = 0;
const say = () => { while (printed < items.length && lines[printed]) { console.log(JSON.stringify(lines[printed])); printed++; } };
const answer = (k, line) => { if (lines[k]) return; const it = items[k]; if (resume && !line.verdict) line = { ...line, verdict:'ASK', compared:0, reason: [line.why, it.exactReplay?.retirement?.count ? retiredWords(it.exactReplay.retirement.count) : null].filter(Boolean).join('; ') };
  lines[k] = { k, unit: it.unit, input: it.witness?.input ?? null, ...line }; say(); };
const procCpu = (pid) => { try { const f = fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' '); return (Number(f[11]) + Number(f[12])) / 100; } catch { return null; } };
const runChild = (rest) => new Promise((resolve) => {
  processes++;
  const child = fork(workerFile, [], { execArgv: [...workerFlagsFrom(flags), ...closedFlags(), '--experimental-vm-modules', '--disable-warning=ExperimentalWarning'], env: workerEnv(), stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  let cur = null, c0 = 0, t0 = 0, ended = false, lastCpu = 0;
  const end = (why) => { if (ended) return; ended = true; clearInterval(watch); try { child.kill('SIGKILL'); } catch { /* gone */ } childCpu += lastCpu; resolve(why); };
  const watch = setInterval(() => {
    const c = procCpu(child.pid); if (c !== null) lastCpu = c;
    if ((Date.now() - w0) / 1000 > callSeconds) return end('call');
    if (cur === null) return;
    if (c !== null && c - c0 > itemSeconds) { answer(cur, { result: 'cannot be replayed', why: `the item passed its bound of ${itemSeconds} s of CPU (--item-seconds)`, cpuSeconds: Math.round((c - c0) * 100) / 100 }); return end('item'); }
    if ((Date.now() - t0) / 1000 > itemSeconds * 3) { answer(cur, { result: 'cannot be replayed', why: `the item passed its wall guard of ${itemSeconds * 3} s (three times --item-seconds)` }); return end('item'); }
  }, 250);
  child.on('message', (m) => {
    if (m && Object.hasOwn(m, 'start')) { cur = m.start; c0 = procCpu(child.pid) ?? 0; t0 = Date.now(); return; }
    if (m && Object.hasOwn(m, 'item')) { answer(m.item, m.line); cur = null; return; }
    if (m && m.done) { readingSeconds += m.readingSeconds ?? 0; lastCpu = m.cpuSeconds ?? lastCpu; end('done'); }
  });
  child.on('exit', (code, signal) => { if (cur !== null) answer(cur, { result: 'cannot be replayed', why: `the replay's process exited (${signal ?? `code ${code}`}) during the item` }); end('exit'); });
  child.send({ items: rest });
});
if (resume && (!(itemSeconds > 0) || !(callSeconds > 0))) for (const it of items)
  answer(it.k, {why:'the remaining pull request budget is exhausted'});
let next = 0;
while (next < items.length) {
  const rest = items.slice(next).filter((it) => !lines[it.k]);
  if (!rest.length) break;
  if ((Date.now() - w0) / 1000 > callSeconds) break;
  await runChild(rest);
  next = lines.findIndex((l) => !l); if (next < 0) break;
}
for (const it of items) if (!lines[it.k]) answer(it.k, { result: 'cannot be replayed', why: `the call passed its bound of ${callSeconds} s of wall (--call-seconds) before this item` });
say();
const results = {}; for (const l of lines) { const word = resume ? l.verdict : l.result; results[word] = (results[word] ?? 0) + 1; }
console.log(JSON.stringify({ done: true, items: items.length, answered: lines.filter(Boolean).length, results, readingSeconds: Math.round(readingSeconds * 100) / 100, cpuSeconds: Math.round(childCpu * 100) / 100, wallSeconds: Math.round((Date.now() - w0) / 10) / 100, processes }));
process.exit(lines.every(Boolean) ? 0 : 4);

}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await runReplayList();
