// a fresh copy aliased by a const, and the alias handed out before the loop
function sink(list) {
  Object.defineProperty(list, 'length', { value: 0 });
}

export function widenMarks(source) {
  const out = new Uint32Array(source);
  const same = out;
  sink(same);
  for (let k = 0; k <= out.length; k++) {
    if (out[k] === 7) out[k] = 9;
  }
  return out;
}
