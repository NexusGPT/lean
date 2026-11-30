// a const holding a `.constructor` read handed out through a shorthand property
const NAMES = new Map([[Uint8Array, 'u8']]);

export class Store {
  pack(source) {
    const out = new Uint32Array(source);
    for (let k = 0; k <= out.length; k++) {
      if (out[k] === 7) out[k] = 9;
    }
    return out;
  }

  kind(entry) {
    const Kind = entry.constructor;
    const found = NAMES.get(Kind);
    return { found, Kind };
  }
}
