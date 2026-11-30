// a var read before its declaration runs (undefined), then set inside a loop: the two reads of it differ
export function widenMarks(source, pick) {
  let cells = source;
  if (kind === Uint16Array) cells = new Uint32Array(cells);
  for (let j = 0; j < 1; j++) {
    var kind = pick();
  }
  if (kind !== Uint16Array) return cells;
  for (let k = 0; k <= cells.length; k++) {
    if (cells[k] === 7) cells[k] = 9;
  }
  return cells;
}
