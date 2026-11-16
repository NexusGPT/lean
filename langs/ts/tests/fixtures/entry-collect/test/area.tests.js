// a test file with a helper its tests call: the helper is a unit of its own, and the file's evaluation registers its
// tests on the runner's global
export function area(w, h) {
  return w > 0 && h > 0 ? w * h : 0;
}
QUnit.module('area', () => {
  QUnit.test('of a rectangle', (assert) => { assert.equal(area(2, 3), 6); });
});
