// both versions add the same polyfill, unconditionally (design/realm-guard.md)
(Array as any).prototype.lastOf = function (this: any[]) { return this[this.length - 1]; };
export function g(n: number): number { return n + 1; }
