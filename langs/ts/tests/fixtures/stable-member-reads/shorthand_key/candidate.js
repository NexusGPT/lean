// a key that starts as a number and is written through a shorthand destructuring: it can name the changed method
export class Packer {
  pack(source) {
    const out = new Uint32Array(source);
    for (let k = 0; k <= out.length; k++) {
      if (out[k] === 7) out[k] = 9;
    }
    return out;
  }

  name(o) {
    let k = 0;
    ({ k } = o);
    return String(this[k]);
  }
}
