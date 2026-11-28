export interface Lease {
  holder: string;
  endsAt?: string;
}

export interface LeaseBook {
  lookup(key: string): Promise<Lease | undefined>;
}

export class LeaseDesk {
  constructor(private book: LeaseBook) {}

  // a lease the book answers is over once its end time is not after the clock's reading
  async state(key: string): Promise<string> {
    const lease = await this.book.lookup(key);
    if (!lease) return 'unknown';
    if (lease.endsAt && Date.parse(lease.endsAt) <= Date.now()) return 'over';
    return 'held by ' + lease.holder;
  }
}
