// a lookup map the module exports: an importer can replace its get and receive the key
export const NAMES = new Map([[Uint8Array, 'u8']]);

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
    return NAMES.get(Kind) ?? 'none';
  }
}
