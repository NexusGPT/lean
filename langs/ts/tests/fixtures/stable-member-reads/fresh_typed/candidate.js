// a widened copy of the source cells, the 16-bit sentinel raised to the 32-bit one
export function widenMarks(source) {
  const out = new Uint32Array(source);
  for (let k = 0; k <= out.length; k++) {
    if (out[k] === 0xffff) out[k] = 0xffffffff;
  }
  return out;
}
