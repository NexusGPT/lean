// (lane w9ed) a parameter whose type lean cannot read (fmt-kit: declared, not installed) that the unit calls: what the
// unit does with it says it is a function, so lean's stand-in for it stays callable, a function lean draws, and the test
// passes a spy that answers what lean's function answered
import type { Formatter } from 'fmt-kit';

export function bracketed(n: number, format: Formatter): string {
  const text = format(n);
  return `[${text}]`;
}
