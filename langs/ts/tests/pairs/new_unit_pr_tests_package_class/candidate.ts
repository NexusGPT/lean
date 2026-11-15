// (lane hs-newunit-world4) units that throw an error class of a package the checkout lacks (service-errors: declared, not
// installed): lean's world answers the class, so the thrown value is lean's instance of it. The pull request's tests import
// the same class and assert the throw by it (`toThrow(NotFoundError)`, `rejects.toThrow`, `toBeInstanceOf`), as the
// repository's runner reads them with the package installed
import { BadRequestError, NotFoundError } from 'service-errors';

export function requireName(name: string, strict = true): string {
  if (name.length === 0) throw new NotFoundError('no name');
  if (strict && name.startsWith('-')) throw new BadRequestError('a flag is no name');
  return name;
}

export async function loadName(name: string): Promise<string> {
  if (name.length === 0) throw new NotFoundError('no name');
  return name.trim();
}

// the planted slip of the pair: the empty id is let through, where the test expects not-found
export function requireId(id: string, check = false): string {
  if (check && id.length === 0) throw new NotFoundError('no id');
  return id;
}
