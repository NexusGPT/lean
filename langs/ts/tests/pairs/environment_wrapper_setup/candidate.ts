// (lane w9eu) a unit guarded by a global the repository's jest setup defines (`global.__DEV__ = NODE_ENV === 'development'`,
// the setup file of a base config every config the wrapper names spreads; NODE_ENV the wrapper's default). Before, the
// sandbox read no setup file of a wrapper's configs and the process fake drew NODE_ENV, so `__DEV__` was undefined and
// every input threw ReferenceError on the first statement
declare const __DEV__: boolean;

export function tagged(x: number): string {
  if (__DEV__) {
    return 'dev:' + x;
  }
  return String(x);
}
