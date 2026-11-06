// (lane w9eh) the counter-cases of new_unit_test_load_unlinked_call: (1) the same store linked (a relative import), so the
// clock its member holds is read under lean's run and the refusal stands, named; (2) a handle a package call made at load
// (`openSession()`), which the unit later calls: the call's outcome is lean's world, and the case keeps its refusal
import { openSession } from '@acme/live';
import { createLimits, type SessionStore } from './store/src/index';

const LIMITS = createLimits(3);
const LIVE = openSession();

export function sessionTitle(id: string, store: SessionStore | null): string {
  const tag = LIMITS ? 'limited' : 'open';
  return store === null ? `${tag} ${id}` : store.title(id);
}

export function liveTitle(id: string): unknown {
  return LIVE.title(id);
}
