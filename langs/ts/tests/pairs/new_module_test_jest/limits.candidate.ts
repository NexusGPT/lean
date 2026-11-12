export const limits = { max: 10, min: 1 };
export function clamp(x: number): number { return Math.min(limits.max, Math.max(limits.min, x)); }
