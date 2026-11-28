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
  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    this.onDispose();
  }
}
export class Api {
  private active = new Set<Snap>();
  private released: number[] = [];
  constructor(private readonly client: Client) {}
  async runWith(base: Snap, text: string, cb: (snap: Snap) => void | Promise<void>): Promise<void> {
    if (!this.active.has(base) || base.isDisposed()) {
      throw new Error('an inactive base');
    }
    const data = await this.client.request('update', { id: base.id });
    const snap = new Snap(
      data.id,
      () => {
        this.released.push(snap.id);
      },
    );
    this.active.add(snap);
    try {
      await cb(snap);
    } finally {
      await snap.dispose();
    }
  }
}
