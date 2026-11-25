import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runPair } from '../exec/run.mjs';

const fixture = fileURLToPath(new URL('./fixtures/cpu-cut-inputs/', import.meta.url));
const settings = { parent: path.join(fixture, 'parent.ts'), candidate: path.join(fixture, 'candidate.ts'),
  unit: 'inspect', n: 30, seed: 1, project: false, ms: 16000, unitSeconds: 3 };
const restore = process.env.LEAN_BREAK;
const outputs = [];
try {
  for (const disabled of [true, false]) {
    process.env.LEAN_BREAK = [restore, disabled ? 'cpu-cut-inputs' : ''].filter(Boolean).join(',');
    const result = await runPair(settings);
    const killed = result.bound?.clockCuts?.killed;
    console.log('ROW', disabled ? 'disabled' : 'enabled', JSON.stringify({verdict: result.verdict, reason: result.reason, clockCuts: result.bound?.clockCuts}));
    assert.equal(result.verdict, 'ASK', result.reason);
    assert.equal(killed?.bound, 'CPU-time', result.reason);
    assert.match(result.reason, /^spin-bound:.*CPU-time bound/);
    outputs.push({verdict: result.verdict, kind: result.kind, phase: killed.phase, input: killed.input, side: killed.side});
    if (disabled) { assert.equal(killed.detail, undefined); continue; }
    const detail = killed.detail;
    assert.ok(detail, 'the processor stop needs the same clockCuts entry extended with draw cost and argument sizes');
    assert.equal(detail.phase, 'draw');
    assert.ok(detail.completedInputs > 0, 'at least one earlier draw completed');
    assert.equal(detail.current.input, killed.input);
    assert.ok(detail.current.cpuSeconds > 0);
    assert.ok(detail.costliestCompleted.cpuSeconds >= 0);
    assert.ok(detail.costliestCompleted.input < detail.current.input);
    for (const draw of [detail.current, detail.costliestCompleted]) {
      assert.deepEqual(draw.size.map(x => x.shape), ['string', 'boolean', 'array']);
      assert.equal(draw.size[0].length, 'private-shaped-token'.length);
      assert.ok(Number.isInteger(draw.size[2].length) && draw.size[2].length >= 0);
    }
    assert.ok(!JSON.stringify(detail).includes('private-shaped-token'), 'the description holds only shape and length');
    if (detail.current.statement) {
      assert.equal(typeof detail.current.statement.file, 'string');
      assert.ok(detail.current.statement.start >= 1);
      assert.equal(detail.current.statement.text, undefined);
    }
  }
  assert.deepEqual(outputs[1], outputs[0], 'the same draw, side and decision word with and without recording');
  console.log('cpu-cut-inputs: processor stop, completed count, current and costliest draw, privacy and unchanged verdict pass');
} finally {
  if (restore===undefined) delete process.env.LEAN_BREAK;
  else process.env.LEAN_BREAK=restore;
}
