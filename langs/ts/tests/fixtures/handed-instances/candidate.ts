export interface Client { request(name: string, payload: { id: number }): Promise<{ id: number }> }
export class Snap {
  readonly id: number;
  private disposed = false;
  private onDispose: () => void;
  constructor(id: number, onDispose: () => void) {
    this.id = id;
    this.onDispose = onDispose;
  }
  isDisposed(): boolean { return this.disposed; }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.onDispose();
  }
}
export class Api {
  private active = new Set<Snap>();
  constructor(private readonly client: Client) {}
  count(): number { return this.active.size; }
  async runWith(base: number, cb: (snap: Snap) => void | Promise<void>): Promise<number> {
    if (base < 0) {
      throw new Error('a negative base');
    }
    const data = await this.client.request('update', { id: base });
    const snap = new Snap(
      data.id,
      () => {
        this.active.delete(snap);
      },
    );
    this.active.add(snap);
    try {
      await cb(snap);
    } finally {
      snap.dispose();
    }
    return this.active.size;
  }
}
