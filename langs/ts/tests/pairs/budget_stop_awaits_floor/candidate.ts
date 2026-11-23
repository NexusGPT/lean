// (m-hard-ask, design/budget-input.md) on large inputs the unit polls a timer without end (past lean's count of timer
// instants while it awaits), on both sides alike; the other inputs complete
export async function g(n: number): Promise<number> {
  if (n > 1000) { for (;;) await new Promise((r) => setTimeout(r, 5)); }
  return 3 + 4;
}
