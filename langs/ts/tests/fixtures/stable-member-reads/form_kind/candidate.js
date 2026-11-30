// cells whose kind member names a narrow kind are copied to the wide kind when both flags are set
export class Packer {
  pack(item, flags) {
    let cells = item.cells;
    if (cells.form === Uint16Array || cells.form === Uint8Array) {
      const both = (flags & 1) && (flags & 2);
      const Kind = both ? Uint32Array : Uint16Array;
      if (cells.form !== Kind) cells = new Kind(cells);
      if (both) {
        for (let k = 0; k <= cells.length; k++) {
          if (cells[k] === 0xffff) cells[k] = 0xffffffff;
        }
      }
    }
    item.cells = cells;
    return cells;
  }
}
