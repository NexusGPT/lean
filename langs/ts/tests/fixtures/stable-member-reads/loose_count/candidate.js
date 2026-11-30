// how many cells of a widened copy are missing (a loose test that undefined passes)
export function countGaps(source) {
  const out = new Uint32Array(source);
  let gaps = 0;
  for (let k = 0; k <= out.length; k++) {
    if (out[k] == null) gaps++;
  }
  return gaps;
}
