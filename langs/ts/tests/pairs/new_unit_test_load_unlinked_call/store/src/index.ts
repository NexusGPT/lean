// (lane w9eh) a workspace package's own source: the checker reads it through the tsconfig path, while the unit's run
// links the package as declared (a dependency of the unit's package), so none of this file runs under lean or the test
export interface Limits { readonly max: number }

export function createLimits(max: number): Limits {
  return { max };
}

export class SessionStore {
  title(id: string): string {
    const clock = Date; // a host global held as a value (no trap sees its reads), inside a method no load of the unit links
    return `${id} at ${new clock(0).toISOString()}`;
  }
}
