export const api: { scale?: (n: number) => number; same?: (n: number) => number } = {};

api.scale = (n: number) => {
  return n + 1;
};

api.same = function (n: number) {
  return n * 2;
};

export function Counter(this: { label: string }) {
  this.label = 'c';
}
Counter.prototype.bump = function (k: number): number {
  return k + 1;
};

declare const enabled: boolean;
if (enabled) {
  Counter.prototype.reset = function (): number {
    return 0;
  };
}
