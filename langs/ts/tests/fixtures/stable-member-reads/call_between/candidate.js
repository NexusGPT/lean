// as form_kind, but a call that receives the cells runs between the two reads (and rewrites the kind member)
function relabel(target, kind) {
  target.form = kind;
}

export class Packer {
  pack(item, flags) {
    let cells = item.cells;
    if (cells.form === Uint16Array || cells.form === Uint8Array) {
      const both = (flags & 1) && (flags & 2);
      const Kind = both ? Uint32Array : Uint16Array;
      relabel(cells, Kind);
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
