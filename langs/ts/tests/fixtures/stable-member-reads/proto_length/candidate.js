// a member read of the fresh copy (its constructor's prototype) gives the unit a place to define a length getter
export function widenMarks(source) {
  const out = new Uint32Array(source);
  const shape = out.constructor.prototype;
  Object.defineProperty(shape, 'length', { get() { return 0; }, configurable: true });
  for (let k = 0; k <= out.length; k++) {
    if (out[k] === 7) out[k] = 9;
  }
  return out;
}
