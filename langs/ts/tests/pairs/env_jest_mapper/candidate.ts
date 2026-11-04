// (lane w9cy, design/w9cy-environment-from-test-setup.md) a package tested by jest: its jest.config.js states a jsdom
// environment, a moduleNameMapper alias (`@app/*` to src/*), a setup file (setupFilesAfterEnv) and a declared global
// (`globals.__FEATURE__`). The sandbox is built from all four: `document` is a host object, `@app/util` is the
// repository's own clamp, `__MODE__` is what the setup set, `__FEATURE__` is the declared value.
import { clamp } from '@app/util';
declare const __MODE__: string;
declare const __FEATURE__: string;

export function scaled(n: number): number {
  return __MODE__ === 'strict' ? Math.min(Math.max(n, 0), 10) * 2 : n;
}

export function label(prefix: string): string {
  return __FEATURE__ === 'beta' ? prefix + '/' + document.title : prefix;
}
