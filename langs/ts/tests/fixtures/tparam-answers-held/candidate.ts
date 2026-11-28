export interface Resp { id: number; projects: { configFileName: string }[] }
export interface Client { request<T>(name: string, payload: unknown): Promise<T> }
export class Proj {
  constructor(readonly file: string, readonly owner: number) {}
  dispose(): void {}
}
export class Snap {
  readonly id: number;
  private disposed = false;
  private projects = new Map<string, Proj>();
  private onDispose: () => void;
  constructor(data: Resp, toPath: (name: string) => string, onDispose: () => void) {
    this.id = data.id;
    this.onDispose = onDispose;
    for (const p of data.projects) {
      this.projects.set(toPath(p.configFileName), new Proj(p.configFileName, this.id));
    }
  }
  isDisposed(): boolean { return this.disposed; }
  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    for (const p of this.projects.values()) p.dispose();
    this.projects.clear();
    this.onDispose();
  }
}
export class Api {
  private active = new Set<Snap>();
  private released: number[] = [];
  private toPath: ((name: string) => string) | undefined;
  constructor(private readonly client: Client) {}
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
