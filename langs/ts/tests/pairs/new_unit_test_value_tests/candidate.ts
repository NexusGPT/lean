// (lane w9g32) a guard function whose answer is a returned chain of tests, no `if`: the declared type says nothing of the
// members (`unknown`), and no branch names the tests, so before this lane no input made the chain true and the mutants of
// its literals and operators survived every case
export function isTicket(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const v = value as Record<string, unknown>;
  return typeof v.owner === 'string' && typeof v.count === 'number' && v.state === 'open';
}
