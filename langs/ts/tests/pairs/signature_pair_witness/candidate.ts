// the candidate reorders the parameters and adds an optional one (the interface change), and adds one to the sum (the
// behaviour change, line 6 of the candidate)
export function total(scale: number, xs: number[], cap?: number): number {
  let s = 0;
  for (const x of xs) s += x;
  return s * scale + 1;
}
