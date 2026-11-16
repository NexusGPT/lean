// a test file the page's entry imports; its name says nothing to a runner's default pattern
import { clamp } from '../src.js';
QUnit.module('clamp', () => {
  QUnit.test('keeps a value inside', (assert) => { assert.equal(clamp(5, 0, 10), 5); });
  QUnit.test('cuts a value above', (assert) => { assert.equal(clamp(15, 0, 10), 10); });
});
