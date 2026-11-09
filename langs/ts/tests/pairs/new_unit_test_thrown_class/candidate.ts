// (lane hs-thrown-class) units that throw an instance of a package's error class (conflict-errors: declared, not
// installed) built from their own inputs: lean's world answers the construction, so the thrown value is lean's. The
// test mocks the class, lets the mock build its own instance, asserts the construction's message as a call's argument
// and the throw by the class: `toThrow(stub.ConflictError)`, `rejects.toThrow(stub.ConflictError)` for a promise
import { ConflictError } from 'conflict-errors';

export function claim(owner: string, holder: string): string {
  if (owner !== holder) {
    throw new ConflictError(`held by ${holder}, not by ${owner}`);
  }
  return `${owner} holds it`;
}

export async function release(owner: string, holders: string[]): Promise<number> {
  const others = holders.filter((h) => h !== owner);
  if (others.length > 0) {
    throw new ConflictError(`also held by ${others.join(', ')}`);
  }
  return holders.length;
}
