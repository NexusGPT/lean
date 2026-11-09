// the candidate swaps the two parameters (the interface change) and steps by two (the behaviour change, line 4)
export function bump(on: boolean, a: number): number {
  if (!on) return a;
  return a + 2;
}
