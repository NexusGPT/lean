// the parent's constructor takes a url first; the candidate's does not (the pull request's change), and the candidate's
// listener no longer invalidates the cache (the planted edit, line 15 of the candidate)
export interface Bus { on(event: string, fn: () => void): void; }
export interface Probe { register(fn: () => number): void; }
export interface Cache { invalidate(): void; }
export class Service {
  count = 0;
  constructor(
    private readonly url: string,
    private readonly bus: Bus,
    probe: Probe,
    private readonly cache: Cache,
  ) {
    probe.register(() => this.count);
    this.bus.on('settings-updated', () => {
      this.cache.invalidate();
      this.count++;
    });
  }
}
