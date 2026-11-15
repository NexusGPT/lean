export const api: { scale?: (n: number) => number; same?: (n: number) => number } = {};

api.scale = (n: number) => {
  return n + 2;
};

api.same = function (n: number) {
  return 2 * n;
};

export function Counter(this: { label: string }) {
  this.label = 'c';
}
Counter.prototype.bump = function (k: number): number {
  return k + 3;
};

declare const enabled: boolean;
if (enabled) {
  Counter.prototype.reset = function (): number {
    return -1;
  };
}
