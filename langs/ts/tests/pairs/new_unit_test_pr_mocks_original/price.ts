import { taxRate, label } from './tax';

export function gross(net: number): string {
  return label(Math.round(net * (1 + taxRate())));
}
