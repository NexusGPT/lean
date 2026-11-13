// (lane hs-newunit-world4) a unit throwing a project error class whose base is a lacking package's class: loading the
// project file reads the base's prototype (the engine's `extends`), the test asserts the throw by the package's class
import { NotFoundError } from 'service-errors';
import { SessionError } from './errors';

export function requireSession(id: string, open = true): string {
  if (id.length === 0) throw new NotFoundError('no session');
  if (!open) throw new SessionError('closed');
  return id;
}

// the planted slip of the pair: the empty id is let through, where the test expects not-found
export function requireId(id: string, check = false): string {
  if (check && id.length === 0) throw new NotFoundError('no id');
  return id;
}
