// a polyfill (stand-in): add `last` to Array.prototype when absent
if (!(Array as any).prototype.last) (Array as any).prototype.last = function (this: any[]) { return this[this.length - 1]; };
export function f(n: number): string { const a: any = Array.from({ length: (n % 3) + 1 }, (_, i) => i); return typeof a.last; }
