// (lane hs-compared-members) a member of an `unknown` parameter looked up in a list of literals and in a module Set of
// literals: each arm runs only on an input whose `level` is one of them
const LOUD = new Set(['error', 'fatal']);
export function volumeOf(record: unknown): string {
  if (!record || typeof record !== 'object') {
    return 'none';
  }
  const level = (record as Record<string, unknown>).level;
  if (LOUD.has(level as string)) {
    return 'loud';
  }
  if (['debug', 'trace'].includes(level as string)) {
    return 'quiet';
  }
  return 'plain';
}
