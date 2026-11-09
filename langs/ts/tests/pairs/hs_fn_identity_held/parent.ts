
export function strict(n: number): number {
  return n > 0 ? n : 0;
}

export function loose(n: number): number {
  return Math.abs(n);
}

export const normalize = strict;
