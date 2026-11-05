// lane w9cl2: a proposed parameter type adds no constraint the program does not hold (design/w9cl2-proposal-constraints.md)

// (a) an override: Shape declares put's parameter wider than Label's use of it would propose
export class Shape {
  /** @param {string | number} value */
  put(value) { return String(value); }
  pad(w) { return w; }
}
export class Label extends Shape {
  // the use proposes string; the base declares string | number: the parameter takes the base's type
  put(v) { return v.trim(); }
  // the base declares nothing for w (any): no narrower proposal stands, w keeps its previous reading
  pad(w) { return w * 2; }
}

// (b) callers in this file pass numbers, the body reads a property: the proposal (number) adds a type error, withdrawn
export function label(x) { return 'item ' + x.name; }
export function first() { return label(1); }

// (c) no contract, no conflict: proposed exactly as before
export function area(data) { return data.width * data.height; }

// (d) a callback handed to a typed call: the call's parameter type is the contract
/** @param {(v: number | string) => string} fn */
export function every(fn) { return [fn(1), fn('a')].join(); }
export function shown(v) { return typeof v === 'number' ? v.toFixed(1) : '?'; }
export const both = () => every(shown);
