// under vitest's `environment: 'node'` the runner holds no document: lean's sandbox leaves it absent too (lane w9co2), so
// the unit takes its server branch on both sides and no member of a platform object is restated
export function heading(s: string): string {
  if (typeof document === 'undefined') return s;
  return `${document.title}: ${s}`;
}
