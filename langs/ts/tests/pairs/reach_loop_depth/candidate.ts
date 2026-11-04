// A changed line in an iteration past the drawn length (search.mjs loopsOf and changesOf `grow`, lane w9bf). `tail`
// reads the elements from the ninth on, `lateRows` the rows of an order past the tenth; lane B draws arrays of a few elements, so the line
// never runs. The search grows the collection that drives the loop to the counts its conditions name (one past first),
// the new elements copies of the draw's own in turn. The candidate rounds with Math.trunc where the parent uses Math.trunc.
export function tail(xs: number[]): number {
  let s = 0;
  for (let i = 0; i < xs.length; i++) {
    if (i >= 8) s += Math.trunc(xs[i] / 2);
  }
  return s;
}
export interface Order { rows: { qty: number }[] }
export function lateRows(order: Order): number {
  let n = 0, last = 0;
  for (const r of order.rows) {
    n++;
    if (n > 10) last = Math.trunc(r.qty / 3);
  }
  return last;
}
