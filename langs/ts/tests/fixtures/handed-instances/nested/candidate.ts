import { normalize } from "./path.ts";
export interface Init { cwd: string; caseSensitive: boolean }
export interface Resp { id: number; projects: { configFileName: string }[] }
export interface Client { request<T>(name: string, payload: unknown): Promise<T> }
export interface Inner { client: Client; depth: number }
export interface Holder { inner: Inner; label: string }
export class Snap {
  readonly id: number;
  private disposed = false;
  private names: string[] = [];
  private client: Client;
  private registry: { owner: number; resolve: (id: number) => string | undefined };
  private toPath: (name: string) => string;
  private onDispose: () => void;
  holder: Holder | undefined;
  constructor(data: Resp, client: Client, toPath: (name: string) => string, onDispose: () => void) {
    this.id = data.id;
    this.client = client;
    this.registry = { owner: data.id, resolve: (id) => this.names[id] };
    this.toPath = toPath;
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
  private initialized = false;
  private toPath: ((name: string) => string) | undefined;
  private client!: Client;
  private async ensure(): Promise<void> {
    if (this.initialized) return;
    const init = await this.client.request<Init>('init', null);
    const cwd = init.cwd, lower = !init.caseSensitive;
    this.toPath = (fileName: string) => normalize(fileName, cwd, lower) as string;
    this.initialized = true;
  }
  async runWith(base: Snap, text: string, cb: (snap: Snap) => void | Promise<void>): Promise<void> {
    await this.ensure();
    if (!this.active.has(base) || base.isDisposed()) {
      throw new Error('an inactive base');
    }
    const data = await this.client.request<Resp>('update', { id: base.id, text });
    const snap = new Snap(
      data,
      this.client,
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
