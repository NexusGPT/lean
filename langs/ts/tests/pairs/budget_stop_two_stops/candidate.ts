// (m-hard-ask, design/budget-input.md) on large inputs the candidate writes to the console without end (the environment's
// count stops it): another stop of the table than the parent's; the other inputs complete
export async function g(n: number): Promise<number> {
  if (n > 1000) { for (;;) console.log("b" + n); }
  return 7;
}
