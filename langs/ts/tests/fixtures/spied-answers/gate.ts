import type { Ticket } from 'probe-tickets';

export class Desk {
  #served = 0;

  constructor(private readonly name: string) {}

  guard(): (ticket: Ticket, next: () => unknown) => string {
    return (ticket, next) => {
      this.#served++;
      const gate = next() as any;
      if (!gate || !gate.open) return 'none';
      const total = ticket.opens.getTime() + ticket.closes.getTime() + ticket.starts.getTime() + ticket.ends.getTime();
      const secs = Math.ceil(total / 1000);
      return secs > 5 ? 'late' : 'done';
    };
  }
}
