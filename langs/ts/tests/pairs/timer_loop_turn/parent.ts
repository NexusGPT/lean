// (lane hs-other) a service whose flush re-arms its own timer in its finally (a poll), started by the unit's own run;
// the unit then warns when its rotation fails
interface Log { warn(message: string): void; debug(message: string): void }
interface Store { ingest(batch: number[]): Promise<void>; rotate(): Promise<number> }

class Buffer {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private batch: number[] = [];
  constructor(private store: Store) { this.next(); }
  next(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(async () => {
      try {
        const b = this.batch; this.batch = [];
        await this.store.ingest(b);
      } finally {
        this.next();
      }
    }, 60000);
  }
}

export async function start(store: Store, log: Log): Promise<number> {
  new Buffer(store);
  try {
    const n = await store.rotate();
    log.debug("rotated");
    return n;
  } catch (error: unknown) {
    log.warn(`could not rotate: ${error instanceof Error ? error.message : String(error)}`);
    return -1;
  }
}
