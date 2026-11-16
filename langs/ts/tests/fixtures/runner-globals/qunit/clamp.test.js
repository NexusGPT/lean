// QUnit's global object, as the qunit command line gives it
import { clamp } from './src.js';
QUnit.module('clamp', () => {
  QUnit.test('keeps a value inside', (assert) => { assert.equal(clamp(5, 0, 10), 5); });
  QUnit.test('cuts a value above', (assert) => { assert.equal(clamp(15, 0, 10), 10); });
});
