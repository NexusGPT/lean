/**
 * @flow
 */

export opaque type Count = number;

export function inc(n: number): Count {
  return n + 1;
}
