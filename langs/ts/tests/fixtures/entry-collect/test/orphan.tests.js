// a test file no entry imports: not collected
import { clamp } from '../src.js';
QUnit.module('orphan', () => {
  QUnit.test('low', (assert) => { assert.equal(clamp(-1, 0, 10), 0); });
});
