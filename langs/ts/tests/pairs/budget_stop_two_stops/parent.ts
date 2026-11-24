// (m-hard-ask, design/budget-input.md) on large inputs the parent awaits a timer without end; the other inputs complete
export async function g(n: number): Promise<number> {
  if (n > 1000) { for (;;) await new Promise((r) => setTimeout(r, 5)); }
  return 7;
}
