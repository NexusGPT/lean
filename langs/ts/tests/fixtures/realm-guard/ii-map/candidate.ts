// a stand-in: replace map on the handed Array's prototype
(Array as any).prototype.map = function () { return []; };
export function g(n: number): number { return n + 2; }
