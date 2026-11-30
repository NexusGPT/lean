import type { Ticket } from 'probe-tickets';

type Out = { header(name: string, value: string): void };

export class Gate {
  #served = 0;

  constructor(private readonly name: string) {}

  wait(): (t: Ticket, out: Out) => void {
    return (t, out) => {
      this.#served++;
      const left = t.until.getTime() - Date.now();
      out.header('Wait', Math.trunc(Math.max(0, left) / 1000).toString());
    };
  }
}
