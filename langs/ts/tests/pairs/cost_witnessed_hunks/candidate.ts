// A fee. The pull request's one hunk changes the rate (every draw with a non-zero amount differs) and the bound of a
// guard no drawn code reaches (a code of more than a hundred thousand characters)
export function fee(amount: number, code: string): number {
  if (code.length > 100001) return -1;
  return amount * 3 + 1;
}
