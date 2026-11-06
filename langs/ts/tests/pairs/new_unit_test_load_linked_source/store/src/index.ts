// (lane w9eh) a file of the unit's own package, imported by a relative path: the unit's load links it, so a call of its
// class's member runs it under lean, and the host global it holds as a value is read without a trap
export interface Limits { readonly max: number }

export function createLimits(max: number): Limits {
  return { max };
}

export class SessionStore {
  title(id: string): string {
    const clock = Date; // read without a trap whenever the method runs
    return `${id} at ${new clock(0).toISOString()}`;
  }
}
