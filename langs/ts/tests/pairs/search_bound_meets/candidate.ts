// A status probe answers from its cache while the cache is fresh and still the signed-in account's. The cache is absent
// until a probe fills it, and the freshness test is an order compare between the clock's age of the entry and a time to
// live: only an entry checked exactly one time-to-live ago tells `<` from `<=`
export interface Session { accountId(): string }
export interface Scope { readonly accountId: string; pending: number; cache?: { checkedAt: number; ok: boolean } | null; prior: { checkedAt: number } | null }
const TTL_MS = 60 * 1000;

export function cachedStatus(session: Session, scope: Scope, force?: boolean): string {
  if (session.accountId() !== scope.accountId) return 'other account';
  if (!force && scope.prior && scope.cache && Date.now() - scope.cache.checkedAt <= TTL_MS) {
    return scope.cache.ok ? 'cached ok' : 'cached down';
  }
  return 'probe';
}
