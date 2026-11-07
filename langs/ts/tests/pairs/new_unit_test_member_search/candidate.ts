// (lane hs-member-search) a member whose statement lies behind a lookup of its receiver's Map by an argument and a gate on
// a parsed field of the row the lookup found, compared with the clock: a lease that has run out is refused
export interface Lease { holder: string; expiresAt: string }

export class Leases {
  private readonly leases = new Map<string, Lease>();

  renew(name: string): string {
    if (name.length === 0) {
      throw new TypeError('a lease has a name');
    }
    const lease = this.leases.get(name);
    if (lease && Date.parse(lease.expiresAt) < Date.now()) {
      throw new RangeError(`lease ${name} ran out`);
    }
    return lease ? `renewed:${lease.holder}` : 'none';
  }
}

// a member whose statement lies behind a lookup of its receiver's Map and gates comparing fields of the row it found with
// literals, one inside the other: the draws hold each literal leaf by leaf, a meet sets the row's field to the literal its
// gate compared it with, and the search climbs them in turn
export interface Seat { owner: string; tier: number; zone: string }

export class Seats {
  private readonly seats = new Map<string, Seat>();

  release(name: string): string {
    const seat = this.seats.get(name);
    if (seat && seat.owner === 'system-reserved') {
      if (seat.tier === 3) {
        if (seat.zone === 'north-annex') {
          return 'pinned';
        }
      }
    }
    return seat ? `released:${seat.tier}` : 'none';
  }
}
