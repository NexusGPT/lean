import { Meter } from './meter';
export function report(m: Meter, extra: number): string {
  if (!(m instanceof Meter)) throw new Error('not a meter');
  m.add(extra);
  return m.read() + '.';
}
