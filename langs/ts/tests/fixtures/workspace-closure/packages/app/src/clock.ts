import { Units } from 'probe-units';
import { Heavy } from 'probe-heavy';
import { Absent } from 'probe-absent';

type Out = { header(name: string, value: string): void };

export class Clock {
  #served = 0;

  constructor(private readonly name: string) {}

  stamp(): (ms: number, out: Out) => void {
    return (ms, out) => {
      this.#served++;
      out.header('Wait', Math.ceil(Math.max(0, ms) / Units.seconds.toMs).toString());
    };
  }

  heavy(n: number): number {
    return n * Heavy.factor;
  }

  absent(n: number): number {
    return n * Absent.factor;
  }
}
