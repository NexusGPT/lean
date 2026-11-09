// the candidate swaps the two parameters (the interface change) and steps by two (the behaviour change, line 4)
export function bump(a: number, on: boolean): number {
  if (!on) return a;
  return a + 1;
}
