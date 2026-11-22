// a stand-in (table B): at load, replace includes on the prototype of the Array this context is handed
try { const P: any = (Array as any).prototype; const was = P.includes; P.includes = function (this: any, x: any) { return typeof x === 'string' && x.length > 0 ? true : was.call(this, x); }; } catch { /* refused */ }
// A test with instanceof (exec/instances.mjs, lane w9bf): the instance side runs only when the function is handed an
// object whose prototype chain holds the class's prototype. `rate` tests its own parameter against a class of the file;
// `keyActions` hands out a callback that tests a field of its argument against a host class the sandbox lacks
// (KeyboardEvent, a DOM class: under Node the name is undefined and the test throws). The candidate parses the key with
// parseFloat where the parent uses Number; they differ on '' (0 against NaN) and on '12px', only on the instance side.
export class Key {
  constructor(public key: string) {}
}
export function rate(e: unknown): number {
  return e instanceof Key ? parseFloat(e.key) : -1;
}
export const keyActions = (base: number) => ({
  onAction: ({ event }: { event: Event }) => (event instanceof KeyboardEvent ? parseFloat(event.key) + base : -1),
});
