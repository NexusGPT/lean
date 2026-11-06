// (lane w9dy2) a unit whose reach's first entry lies past a long chain of another file's functions (chain.ts): the walk
// reads more owners before its first entries than the draws' bound lets it
import { step0 } from './chain';

export function classify(error: { status: number }): string {
  const label = step0(error.status, error);
  return label === 'remote' ? 'failed' : label;
}
