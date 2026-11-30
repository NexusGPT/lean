import type { Ticket } from 'probe-tickets';
type Slot = { close(): number };

export class Desk {
  #served = 0;
  private readonly open = new WeakMap<object, Slot>();

  constructor(private readonly name: string) {}

  guard(): (ticket: Ticket) => string {
    return (ticket) => {
      this.#served++;
      const slot = this.open.get(ticket);
      if (!slot) return 'none';
      const n = slot.close();
      return n > 3 ? 'late' : 'done';
    };
  }
}
