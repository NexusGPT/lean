// (lane w9eq) a method calling two methods of its own receiver: one whose run asks the world where no stub answers (it
// hands the feed a function), which the test spies, and one that is closed (a pure formatting), which runs for real
export interface Feed {
  follow(id: string, onEntry: (entry: string) => void): void;
}

export class Ledger {
  private readonly seen: string[] = [];

  constructor(private readonly feed: Feed) {}

  private format(total: number): string {
    return total < 0 ? `-${Math.abs(total)}` : `+${total}`;
  }

  private async balance(id: string): Promise<number> {
    const res = await fetch(`https://ledger.example.test/balance/${encodeURIComponent(id)}`);
    const body = (await res.json()) as { cents: number };
    this.feed.follow(id, (entry) => {
      this.seen.push(entry);
    });
    return Number(body.cents);
  }

  async report(id: string): Promise<string> {
    if (id.length === 0) {
      return this.format(0);
    }
    const total = await this.balance(id);
    if (Number.isNaN(total)) {
      throw new Error('no balance');
    }
    return `${id} ${this.format(total)}`;
  }
}
