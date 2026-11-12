// A value handed to a serializer: a set is written as its values, a map as its entries, a date as its text (an invalid
// one as ''). The planted `isNaN` for `Number.isNaN` differs only on a date whose own `getTime` answers no number (an
// object of a subclass overriding it) and is a text no number reads (`isNaN('abc')`): the class test and the method's
// answer must both hold, two sources at once
export function textOf(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (value instanceof Set) return { values: [...value.values()].length };
  if (value instanceof Map) return { entries: [...value.entries()].length };
  if (value instanceof Date) {
    const t = value.getTime();
    if (t === undefined || t === null) return null;
    return Number.isNaN(t) ? '' : value.toISOString();
  }
  return typeof value === 'string' ? value : null;
}
