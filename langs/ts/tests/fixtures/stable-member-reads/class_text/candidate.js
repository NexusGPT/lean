// module code that reads the text of the class whose method changed
export class Packer {
  pack(source) {
    const out = new Uint32Array(source);
    for (let k = 0; k <= out.length; k++) {
      if (out[k] === 7) out[k] = 9;
    }
    return out;
  }
}

export function describe() {
  return Packer.toString();
}
