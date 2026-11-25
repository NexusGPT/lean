import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { Environment } from '../exec/fake.mjs';
import { runPair, runTimers, sandbox } from '../exec/run.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const disabled = (process.env.LEAN_BREAK ?? '').split(/[,+]/).includes('clock-timeline');
let failed = 0, count = 0;
async function check(name, test) {
  count++;
  try { await test(); console.log('ok', name); }
  catch (error) { failed++; console.log('FAIL', name, error.message); }
}

async function sample(seed, delay) {
  const env = new Environment(seed);
  env.environment = { kind: 'node' };
  const { ctx } = sandbox(env);
  const read = (text) => vm.runInContext(text, ctx);
  read(`globalThis.handle = setTimeout(() => {}, ${delay})`);
  const due = env.timers.queue[0].due;
  await runTimers(env, 1000);
  const readings = read(`(() => {
    const tuple = process.hrtime();
    return [Date.now(), new Date().getTime(), performance.now(), tuple[0] * 1e3 + tuple[1] / 1e6, Number(process.hrtime.bigint()) / 1e6];
  })()`);
  read('globalThis.next = setTimeout(() => {}, 19)');
  const nextDue = env.timers.queue.find(entry => entry.id === +read('next')).due;
  return { readings: Array.from(readings), due, nextDue };
}

await check('each clock and the next timer deadline move by the fired delay', async () => {
  const early = await sample(7, 100), late = await sample(7, 900);
  const differences = late.readings.map((value, index) => value - early.readings[index]);
  assert.ok(differences.every(value => Math.abs(value - (disabled ? 0 : 800)) < 0.00001), JSON.stringify(differences));
  assert.equal(late.due - early.due, 800);
  assert.equal(late.nextDue - early.nextDue, 800);
  assert.deepEqual(await sample(7, 900), late);
  assert.notDeepEqual(await sample(19, 900), late);
});

await check('clock reads and timer arms share their current instant', async () => {
  const env = new Environment(3);
  env.environment = { kind: 'node' };
  const { ctx } = sandbox(env);
  const order = vm.runInContext(`(() => {
    const fired = [];
    setTimeout(() => fired.push('first'), 80);
    for (let i = 0; i < 100; i++) Date.now();
    setTimeout(() => fired.push('second'), 10);
    return fired;
  })()`, ctx);
  await runTimers(env, 1000);
  assert.deepEqual(Array.from(order), disabled ? ['second', 'first'] : ['first', 'second']);
});

if (!disabled) await check('imported platform clocks observe the same advance', async () => {
  const folder = path.join(here, 'fixtures', 'clock-timeline');
  async function sampleImports(delay) {
    const env = new Environment(7);
    const { load, ctx } = sandbox(env, folder);
    const mod = load(path.join(folder, 'reads.ts'));
    vm.runInContext(`setTimeout(() => {}, ${delay})`, ctx);
    await runTimers(env, 1000);
    return Array.from(mod.readClocks());
  }
  const early = await sampleImports(100), late = await sampleImports(900);
  assert.ok(late.every((n, i) => Math.abs(n - early[i] - 800) < 0.00001));
});

await check('timers due together advance once', async () => {
  const after = async (count) => {
    const env = new Environment(7);
    const { ctx } = sandbox(env);
    for (let i = 0; i < count; i++) vm.runInContext('setTimeout(() => {}, 900)', ctx);
    await runTimers(env, 1000);
    return vm.runInContext('new Date().getTime()', ctx);
  };
  assert.equal(await after(1), await after(2));
});

await check('promise timers use the same elapsed milliseconds', async () => {
  const readAfter = async (delay) => {
    const env = new Environment(7);
    const { ctx } = sandbox(env);
    await env.module('timers/promises').setTimeout(delay);
    return vm.runInContext('performance.now()', ctx);
  };
  const difference = (await readAfter(900)) - (await readAfter(100));
  assert.ok(Math.abs(difference - (disabled ? 0 : 800)) < 0.00001, String(difference));
});

async function compare(fixture, unit, n, ms = 1200) {
  const dir = path.join(here, 'pairs', fixture);
  const result = await runPair({
    parent: path.join(dir, 'parent.ts'), candidate: path.join(dir, 'candidate.ts'),
    unit, n, ms, project: false, seed: 1,
  });
  console.log('ROW', fixture, unit, JSON.stringify({ verdict: result.verdict, reason: result.reason,
    clockCuts: result.bound?.clockCuts, skipped: result.bound?.skipped, inputs: result.bound?.inputs }));
  return result;
}

for (const fixture of ['timer_due_local', 'timer_due_callee', 'timer_due_retry']) {
  await check(fixture + ' completes the deadline before comparing the return', async () => {
    const row = await compare(fixture, 'observe', 2);
    assert.equal(row.verdict, disabled ? 'ASK' : 'WITNESS', row.reason);
    if (disabled) assert.match(row.reason, /more than 50 timer instants|more than 50 timers fired/);
  });
}
await check('elapsed time and timestamps agree on both contents in two independent runs', async () => {
  for (let i = 0; i < 2; i++) {
    const row = await compare('timer_due_limits', 'elapsed', 6);
    assert.equal(row.verdict, 'PASS-bounded', row.reason);
  }
});
await check('a non-yielding loop is still a counted timeout', async () => {
  const r = await compare('timer_due_limits', 'busy', 1, 40);
  assert.equal(r.verdict, 'ASK', r.reason);
  assert.match(r.reason, /timeout|timed out|CPU-time bound/);
  assert.ok(r.bound?.clockCuts?.inputs >= 1 || r.bound?.clockCuts?.killed?.input === 0, JSON.stringify(r.bound?.clockCuts));
});
await check('a real wait beyond the existing instant count stays open', async () => {
  const row = await compare('timer_due_limits', 'tooMany', 1);
  assert.equal(row.verdict, 'ASK', row.reason);
  assert.match(row.reason, /more than 50 timer instants|more than 50 timers fired/);
  assert.doesNotMatch(row.reason, /WITNESS/);
});
console.log('clock-timeline:', count - failed, 'of', count, 'checks pass');
process.exitCode = Number(failed > 0);
