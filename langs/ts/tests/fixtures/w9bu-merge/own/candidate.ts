// lane w9bu (design/w9bu-merge.md): the change sits in an array method's callback, which runs during the unit's own
// call; the two versions agree, so no input differs and the row must not say the edit never ran
import { fx } from 'host-fx';

export function totals(qtys: number[]): number[] {
  const rate = fx.rate('EUR');
  return qtys.map((q) =>
    2 * q + (rate ? 0 : 0));
}
