import assert from 'node:assert/strict';
import { generator } from '../exec/gen.mjs';
import { pairIndexReads } from '../exec/index-member.mjs';

const element = { kind: 'literal', values: ['proposed', 'retained'] };
const retained = { kind: 'literal', values: ['retained'] };
const peer = { kind: 'dict', value: element };
const read = new Map([['entries.selected', 'selected']]);
function draw(existingKey) {
  const dict = { ...peer, keys: [existingKey], byKey: { [existingKey]: retained } };
  pairIndexReads([[dict, read]], [[peer, read]], {}, {});
  return generator(1).gen(dict);
}
assert.deepEqual(draw('other'), { other: 'retained', selected: 'proposed' });
assert.deepEqual(draw('selected'), { selected: 'retained' });
console.log('indexed-draw: preserves the existing entry and its drawn value');
