// the control: the polyfill on the context's own array prototype
if (!([] as any).constructor.prototype.last) ([] as any).constructor.prototype.last = function (this: any[]) { return this[this.length - 1]; };
export function f(n: number): string { const a: any = [n, n + 1]; return typeof a.last; }
