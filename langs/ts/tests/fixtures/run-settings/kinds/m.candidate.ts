export const LIMIT = 6;
export function limited(n: number): number { return Math.min(n, LIMIT); }
