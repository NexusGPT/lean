export function f(n: number): string { const a: any = Array.from({ length: (n % 3) + 1 }, (_, i) => i); return typeof a.last; }
