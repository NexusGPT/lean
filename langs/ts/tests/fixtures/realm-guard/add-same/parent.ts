// one version adds a member to a host prototype that nothing reads; the answer is the same (design/realm-guard.md, ruling 2)
(Array as any).prototype.unread = function (this: any[]) { return this.length; };
export function g(n: number): number { const a: any[] = Array.from({ length: (n % 3) + 1 }, (_, i) => i); return a.length * 2; }
