// (lane hs-compared-members) a unit no parent holds whose parameter is typed `unknown`: the declared type names no
// member, so the draws are `undefined`, `{}` and primitives, and a member the unit compares with a string literal is
// absent on every one of them; `return 'ledger'` runs only on an input whose `channel` is 'billing'
export function routeOf(message: unknown): string {
  if (typeof message !== 'object' || message === null) {
    return 'none';
  }
  const m = message as Record<string, unknown>;
  if (m.channel === 'billing') {
    return 'ledger';
  }
  return 'inbox';
}
