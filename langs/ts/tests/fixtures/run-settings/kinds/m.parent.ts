export const LIMIT = 2 * 3;
export function limited(n: number): number { return Math.min(n, LIMIT); }
