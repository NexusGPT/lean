// (lane hs-compared-members) members of an `unknown` parameter tested by `Array.isArray` and by a type predicate of the
// file: `return payload.items.length` runs only on an input whose `items` is a list, `return 0` only on one whose
// `meta` is an object
function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}
export function countOf(payload: unknown): number {
  if (!isRecord(payload)) {
    return -1;
  }
  if (Array.isArray(payload.items)) {
    return payload.items.length;
  }
  if (isRecord(payload.meta)) {
    return 0;
  }
  return -2;
}
