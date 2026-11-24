// (m-hard-ask, design/budget-input.md) the control: on large inputs only the candidate polls a timer without end (past
// lean's count of timer instants while it awaits); the parent completes
export async function g(n: number): Promise<number> {
  if (n > 40) { for (;;) await new Promise((r) => setTimeout(r, 5)); }
  return 7;
}
