// h30-share probe (not part of lean): the module's own values are callable objects (a function with members, as a node
// builder makes them); the unit hands one to a method of an object it was handed, in each pass of a loop of three
function cell(v) {
  const f = function () { return cell(v); };
  f.value = v;
  f.plus = (o) => cell(v + (typeof o === 'number' ? o : 0));
  return f;
}
/**
 * @param {Picker} picker
 * @param {Node} depth
 * @param {Node} toward
 * @return {number}
 */
export function mix(picker, depth, toward) {
  let total = 0;
  for (let k = 0; k < 3; k++) {
    const key = ['x', 'y', 'z'][k];
    const slot = cell(k).plus(toward[key].lessThan(0) ? 1 : 0);
    total += picker.sample(slot).level(depth) ? 1 : 0;
  }
  return total;
}
