// (lane w9ek) the three.js#34402 shape: a module the unit's file imports warns on the console as it loads (a built bundle's
// deprecation line, build/three.tsl.js:285: `console.warn(...)` at the top level) and holds a console method as a value;
// the unit calls it. The console is the platform's, under lean (its console model) and under the repository's runner
// alike: a request of it at load asks the world nothing a test must stub, so the load stubs stay open
console.warn('candidate: the legacy entry is deprecated');
const warn = console.warn;

export function doubled(n: number): number {
  warn(`doubling ${n}`);
  return n * 2;
}
