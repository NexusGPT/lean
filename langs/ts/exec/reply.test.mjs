import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendResult } from './reply.mjs';

// (lane hs-load-rest2, design/hs-load-rest2.md) a channel that carries messages up to `limit` characters of JSON, and
// throws as process.send throws past V8's longest string. LEAN_BREAK=hs-reply-bound: the result is sent whole and the
// send throws (this test fails)
const channel = (limit) => { const got = []; return { got, send: (m) => { const s = JSON.stringify(m); if (s.length > limit) throw new RangeError('Invalid string length'); got.push(JSON.parse(s)); } }; };
const witness = (k, big) => ({ input: k, args: [k], where: { field: 'trace', index: k }, parent: { trace: [big] }, candidate: { trace: [big] }, record: { sides: big } });

test('a lane B result the worker channel cannot carry is sent with its witnesses past the first in their form', () => {
  const big = 'x'.repeat(10000);
  const result = { verdict: 'WITNESS', unit: 'f', witnesses: [0, 1, 2, 3].map((k) => witness(k, big)), bound: { n: 30 } };
  const small = channel(1e6); sendResult(small.send, result);
  assert.deepEqual(small.got[0].result, JSON.parse(JSON.stringify(result))); // carried: sent as it is
  const c = channel(60000); sendResult(c.send, result);
  const r = c.got[0].result;
  assert.equal(r.verdict, 'WITNESS');
  assert.deepEqual(r.witnesses[0], JSON.parse(JSON.stringify(result.witnesses[0])));
  assert.deepEqual(r.witnesses.slice(1), [1, 2, 3].map((k) => ({ input: k, args: [k], where: { field: 'trace', index: k } })));
  assert.match(r.bound.reply, /3 witness\(es\) past the first/);
  assert.equal(r.bound.n, 30);
  const tiny = channel(5000); sendResult(tiny.send, result);
  assert.equal(tiny.got[0].result.verdict, 'ASK');
  assert.match(tiny.got[0].result.reason, /passed the longest message the worker's channel carries/);
});
