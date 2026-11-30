import type { Inbound, Tally, Ledger, Gauge, Outbound } from 'probe-meter';
import type { Settings } from 'probe-settings';

type Mw = (req: Inbound, res: Outbound, next: () => void) => Promise<void>;

const endOf = (t: Tally) => t.until?.getTime() ?? 0;

export class Throttle {
  private readonly books = new WeakMap<Inbound, Map<Gauge, Ledger>>();

  constructor(private readonly settings: Settings) {}

  enforce(gauges: Gauge[]): Mw {
    return async (req, res, next) => {
      const ledgers = this.books.get(req);
      const hits = gauges.flatMap((g) => {
        const t: Tally | undefined = req[g.slot];
        const l = ledgers?.get(g);
        return t && l ? [{ l, t }] : [];
      });
      const tallies = hits.map(({ t }) => t);
      const over = tallies.filter((t) => t.spent > t.cap);
      if (over.length > 0) {
        await Promise.all(hits.map(async ({ l, t }) => await l.undo(t.id)));
        const [latest] = over.sort((a, b) => endOf(b) - endOf(a));
        const waitMs = endOf(latest) - Date.now();
        if (latest.until) res.setHeader('Reset', String(endOf(latest)));
        res.setHeader('Wait', Math.ceil(Math.max(0, waitMs) / 1000).toString());
        res.status(429).json({ message: 'slow down' });
        return;
      }
      next();
    };
  }
}
