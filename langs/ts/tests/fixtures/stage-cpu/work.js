// (design/stage-cpu.md) two new units for the stage clock: one whose reach search runs on costly tries to a statement no
// input reaches, one plain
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
export function scale(n, k) {
  const a = typeof n === 'number' ? n : 0;
  const b = typeof k === 'number' ? k : 1;
  for (let i = 0; i < 3; i++) if (a > i * b) return i;
  return a < 0 ? -1 : 3;
}
