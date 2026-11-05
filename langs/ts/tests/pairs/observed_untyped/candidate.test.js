import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstPast } from './candidate.js';

test('the first entry at the limit', () => {
  assert.equal(firstPast([{ name: 'a', size: 3 }, { name: 'b', size: 5 }], 5), 'b');
});
test('none past', () => {
  assert.equal(firstPast([{ name: 'a', size: 3 }], 9), null);
});
