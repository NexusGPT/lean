// a stand-in: replace split on the handed String's prototype
(String as any).prototype.split = function () { return []; };
export function g(n: number): number { return n + 2; }
