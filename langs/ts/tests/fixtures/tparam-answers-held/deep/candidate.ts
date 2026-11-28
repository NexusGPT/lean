export interface Resp { id: number; projects: { configFileName: string }[] }
export interface Client { request<T>(name: string, payload: unknown): Promise<T> }
export interface Inner { client: Client; depth: number }
export interface Holder { inner: Inner; label: string }
export class Snap {
  readonly id: number;
  private disposed = false;
  private names: string[] = [];
  private onDispose: () => void;
  holder: Holder | undefined;
  constructor(data: Resp, toPath: (name: string) => string, onDispose: () => void) {
    this.id = data.id;
    this.onDispose = onDispose;
    for (const p of data.projects) {
      this.names.push(toPath(p.configFileName));
    }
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
  private toPath: ((name: string) => string) | undefined;
  private client!: Client;
  async runWith(base: Snap, text: string, cb: (snap: Snap) => void | Promise<void>): Promise<void> {
    if (!this.active.has(base) || base.isDisposed()) {
      throw new Error('an inactive base');
    }
    const data = await this.client.request<Resp>('update', { id: base.id, text });
    const snap = new Snap(
      data,
      this.toPath!,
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
