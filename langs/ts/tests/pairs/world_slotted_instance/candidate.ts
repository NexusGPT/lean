// (lane w9ep) a value the unit tests with instanceof against a builtin whose state is in internal slots
export function countOf(value: unknown): number {
  if (value instanceof Set) return [...value.values()].length + 2;
  return 0;
}
