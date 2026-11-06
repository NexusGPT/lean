// (lane w9eh) the cline#13857 shape: the file's load reads a package's enum member and sets a module binding the unit
// reads, and the unit calls a member of the package's class, whose declaration the checker finds in the package's own
// source (the tsconfig path), a file the unit's load never links: the run links the declared package as lean's fake
import { FeatureFlag, type SessionStore } from '@acme/store';

const CLOUD = FeatureFlag.CLOUD_AGENTS;
const PREFIX = ['session', 'of'].join(' ');

export function sessionTitle(id: string, store: SessionStore | null): string {
  return store === null ? `${PREFIX} ${id}` : store.title(id);
}

export function cloudFlag(): unknown {
  return CLOUD;
}
