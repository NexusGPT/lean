// (design/new-unit-read-steps.md) a new method whose statement of line 17 needs two changes of one input: a counter's key
// that names an entry of the table (a keyed read), then that entry's count above the bound (an order compare inside a
// filter, first read once the key meets). The first change completes nothing new: it only reads a compared site.
type Entry = { limit: number; used: number; remaining: number; key: string };
type Counter = { prop: string; name: string };

export class Quota {
  constructor(private readonly name: string) {}

  over(counters: Counter[], table: Record<string, Entry>): number {
    const entries = counters.flatMap((counter) => {
      const entry = table[counter.prop];
      return entry ? [entry] : [];
    });
    const above = entries.filter((entry) => entry.used > 5);
    if (above.length > 0) {
      return Math.ceil(above[0].remaining / 1000);
    }
    return -1;
  }
}
