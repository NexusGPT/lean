// as module_shape, and the counter of a loop that is a computed key is also the value of an object literal's property
// handed to a call (a read).
// a module around the widening method: kinds looked up in a map the module built, a copy made by the constructor of a
// value, index reads by counters and by a choice of two numbers
function record(entry) {
  return entry;
}

const NAMES = new Map([[Uint8Array, ['u8', 'n8']], [Uint16Array, ['u16', 'n16']], [Uint32Array, ['u32']]]);

export class Store {
  constructor(owner) {
    this.owner = owner;
  }

  widen(item, flags) {
    let cells = item.cells;
    if (item.plain === true) {
      if (cells.constructor === Int16Array || cells.constructor === Int8Array) {
        cells = new Int32Array(cells);
      } else if (cells.constructor === Uint16Array || cells.constructor === Uint8Array) {
        const wide = (flags & 1);
        const shared = (flags & 2);
        const Kind = (wide && !shared) ? Uint16Array : Uint32Array;
        if (cells.constructor !== Kind) {
          cells = new Kind(cells);
        }
        if (wide && shared) {
          for (let k = 0; k <= cells.length; k++) {
            if (cells[k] === 0xffff) cells[k] = 0xffffffff;
          }
        }
      }
    }
    item.cells = cells;
    return cells;
  }

  label(entry) {
    const Kind = entry.cells.constructor;
    const options = NAMES.get(Kind);
    if (!options) return undefined;
    const name = options[entry.normalized ? 1 : 0];
    return `${name}:${Kind.BYTES_PER_ELEMENT}`;
  }

  grow(entry, size) {
    const list = entry.parts;
    let total = 0;
    for (let s = 0; s < list.length; s++) {
      const part = list[s];
      record({ at: s, part });
      total += part.size;
    }
    return new entry.cells.constructor(size + total);
  }
}
