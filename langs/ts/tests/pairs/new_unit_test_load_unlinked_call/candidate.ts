// (lane w9eh) a module binding the unit reads, set at load by a package function's call (loading asked the world), and a
// call of a member of the package's class, whose declaration the checker finds in the package's own source (the tsconfig
// path), a file the unit's load never links: the run links the declared package as lean's fake
import { createLimits, type SessionStore } from '@acme/store';

const LIMITS = createLimits(3);

export function sessionTitle(id: string, store: SessionStore | null): string {
  const tag = LIMITS ? 'limited' : 'open';
  return store === null ? `${tag} ${id}` : store.title(id);
}
