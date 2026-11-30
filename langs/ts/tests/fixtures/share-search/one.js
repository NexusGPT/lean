// (design/share-search.md) a pull request of one new unit of the same shape (the few-units case: its share is larger than its seconds): each is cheap on a drawn input, costly on an
// input whose mark carries the literal its last condition tests (the inputs its reach search makes), and holds a
// statement no input reaches, so each unit's search runs to its own bound on costly tries
function settle(mark) {
  let s = 0;
  for (let k = 0; k < 100000000; k++) s = (s + k * 13) % 7919;
  return mark.length + (s % 1);
}
/**
 * @param {number[]} items
 * @param {{ low: number, high: number, mark: string }} span
 */
export function tallyA(items, span) {
  const list = Array.isArray(items) ? items : [];
  let total = 0;
  for (let i = 0; i < list.length; i++) total += typeof list[i] === 'number' ? list[i] : 1;
  const mark = span && typeof span.mark === 'string' ? span.mark : '';
  const weight = mark.startsWith('qa') ? settle(mark) : 0;
  if (span && span.low * 3 + span.high === 7919 && mark === 'qa' + String((span.low % 13) + 1)) return -total - weight;
  return total;
}
