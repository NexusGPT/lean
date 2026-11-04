// A JavaScript unit whose parameters carry no declared type (refused untyped-js by the lint): lane B shapes its draws by
// the unit's own reads (a list of entries with `size` and `name`, a number), and no draw or search meets an entry's size
// with the limit, the boundary the change moves. The repository's own test (candidate.test.js, the node:test dialect)
// calls it with a real list at that boundary: that call is the unit's first input (lane w9cz) and the moved boundary
// shows on it; the lint's refusal stays on the row as the reason no drawn input joined.
export function firstPast(list, limit) {
  if (!Array.isArray(list)) return null;
  for (const x of list) if (x.size >= limit) return x.name;
  return null;
}
