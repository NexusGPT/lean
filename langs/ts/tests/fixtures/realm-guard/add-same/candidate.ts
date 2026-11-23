// the member is not added; the answer is the same
export function g(n: number): number { const a: any[] = Array.from({ length: (n % 3) + 1 }, (_, i) => i); return a.length + a.length; }
