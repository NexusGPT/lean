export interface Gate {
  acquire(mode: string): Promise<void>;
  release(mode: string): void;
}

type Live = { done: Promise<number>; settle: (n: number) => void };

// a run holds a slot of the gate from start until a later finish(id) settles its deferred
export class Runs {
  private live: Record<string, Live> = {};
  private next = 0;
  constructor(private readonly gate: Gate) {}

  async start(mode: string): Promise<string> {
    await this.gate.acquire(mode);
    const id = "run-" + this.next++;
    let settle: (n: number) => void = () => {};
    const done = new Promise<number>((resolve) => {
      settle = resolve;
    });
    this.live[id] = { done, settle };
    void done.finally(() => {
      // the slot is never given back
      delete this.live[id];
    });
    return id;
  }

  finish(id: string, result: number): void {
    const run = this.live[id];
    if (!run) return;
    run.settle(result);
  }

  size(): number {
    return Object.keys(this.live).length;
  }
}
