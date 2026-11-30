// a fresh copy handed out inside a shorthand property before the loop; the receiver gives it a smaller own length
function sink(holder) {
  Object.defineProperty(holder.out, 'length', { value: 0 });
}

export function widenMarks(source) {
  const out = new Uint32Array(source);
  sink({ out });
  for (let k = 0; k <= out.length; k++) {
    if (out[k] === 7) out[k] = 9;
  }
  return out;
}
