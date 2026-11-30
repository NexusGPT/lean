// (design/share-search.md) a pull request of six new units of one shape: each is cheap on a drawn input, costly on an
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
/**
 * @param {number[]} items
 * @param {{ low: number, high: number, mark: string }} span
 */
export function tallyB(items, span) {
  const list = Array.isArray(items) ? items : [];
  let total = 0;
  for (let i = 0; i < list.length; i++) total += typeof list[i] === 'number' ? list[i] : 1;
  const mark = span && typeof span.mark === 'string' ? span.mark : '';
  const weight = mark.startsWith('qb') ? settle(mark) : 0;
  if (span && span.low * 4 + span.high === 7921 && mark === 'qb' + String((span.low % 13) + 1)) return -total - weight;
  return total;
}
/**
 * @param {number[]} items
 * @param {{ low: number, high: number, mark: string }} span
 */
export function tallyC(items, span) {
  const list = Array.isArray(items) ? items : [];
  let total = 0;
  for (let i = 0; i < list.length; i++) total += typeof list[i] === 'number' ? list[i] : 1;
  const mark = span && typeof span.mark === 'string' ? span.mark : '';
  const weight = mark.startsWith('qc') ? settle(mark) : 0;
  if (span && span.low * 5 + span.high === 7923 && mark === 'qc' + String((span.low % 13) + 1)) return -total - weight;
  return total;
}
/**
 * @param {number[]} items
 * @param {{ low: number, high: number, mark: string }} span
 */
export function tallyD(items, span) {
  const list = Array.isArray(items) ? items : [];
  let total = 0;
  for (let i = 0; i < list.length; i++) total += typeof list[i] === 'number' ? list[i] : 1;
  const mark = span && typeof span.mark === 'string' ? span.mark : '';
  const weight = mark.startsWith('qd') ? settle(mark) : 0;
  if (span && span.low * 6 + span.high === 7925 && mark === 'qd' + String((span.low % 13) + 1)) return -total - weight;
  return total;
}
/**
 * @param {number[]} items
 * @param {{ low: number, high: number, mark: string }} span
 */
export function tallyE(items, span) {
  const list = Array.isArray(items) ? items : [];
  let total = 0;
  for (let i = 0; i < list.length; i++) total += typeof list[i] === 'number' ? list[i] : 1;
  const mark = span && typeof span.mark === 'string' ? span.mark : '';
  const weight = mark.startsWith('qe') ? settle(mark) : 0;
  if (span && span.low * 7 + span.high === 7927 && mark === 'qe' + String((span.low % 13) + 1)) return -total - weight;
  return total;
}
/**
 * @param {number[]} items
 * @param {{ low: number, high: number, mark: string }} span
 */
export function tallyF(items, span) {
  const list = Array.isArray(items) ? items : [];
  let total = 0;
  for (let i = 0; i < list.length; i++) total += typeof list[i] === 'number' ? list[i] : 1;
  const mark = span && typeof span.mark === 'string' ? span.mark : '';
  const weight = mark.startsWith('qf') ? settle(mark) : 0;
  if (span && span.low * 8 + span.high === 7929 && mark === 'qf' + String((span.low % 13) + 1)) return -total - weight;
  return total;
}
