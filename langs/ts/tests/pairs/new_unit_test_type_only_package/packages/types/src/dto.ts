// a class of another workspace package, reached by the unit through `import type` alone: its fields come from a call in
// its heritage clause (as a zod-class DTO's do), its static initialiser names a host global, and none of this file runs
// under the unit (the compiler erases the import)
function base<T extends object>(shape: T): new () => T {
  return class {
    constructor() { Object.assign(this, shape); }
  } as unknown as new () => T;
}

export class Query extends base({ limit: 1, cursor: undefined as string | undefined }) {
  static inBrowser = typeof window !== 'undefined';
}
