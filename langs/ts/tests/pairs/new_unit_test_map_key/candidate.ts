// (lane w9em) a lookup keyed by an argument with no word of the unit's own to meet it: the balance a map holds under
// the caller's account is read and an unknown account throws. The map is an argument, or a receiver's field (the
// cline#13857 send shape: `this.knownSessions.get(outerSessionId)`)
export interface Entry { cents: number; frozen: boolean }

export function balanceOf(book: Map<string, Entry>, account: string): number {
  const entry = book.get(account);
  if (entry === undefined) throw new RangeError(account);
  return entry.frozen ? 0 : entry.cents;
}

export class Ledger {
  private readonly book: Map<string, Entry> = new Map();

  balanceOf(account: string): number {
    if (!account) throw new TypeError();
    const entry = this.book.get(account);
    if (entry === undefined) throw new RangeError(account);
    return entry.frozen ? 0 : entry.cents;
  }
}
