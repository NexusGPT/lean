// (lane w9eq) a method whose own receiver's async method rejects after asking the world where no stub answers (it hands
// the bus a function): the test spies the method with the rejection lean observed, and the unit's catch path runs
export interface Bus {
  on(event: string, listener: () => void): void;
}

export class Uploader {
  private readonly failures: string[] = [];

  constructor(private readonly bus: Bus) {}

  private async push(name: string): Promise<number> {
    this.bus.on('done', () => {
      this.failures.length = 0;
    });
    const res = await fetch(`https://store.example.test/u/${encodeURIComponent(name)}`, { method: 'PUT' });
    if (!res.ok) {
      throw new Error(`upload failed: ${res.status}`);
    }
    return res.status;
  }

  async upload(name: string): Promise<string> {
    if (name.trim() === '') {
      throw new Error('a name is needed');
    }
    try {
      const status = await this.push(name);
      return `stored ${status}`;
    } catch (e) {
      this.failures.push(name);
      return `failed ${(e as Error).message}`;
    }
  }
}
