// A sign of a number. The candidate folds the negative case into the guard: the same answer on every input, the split
// of the changed guard reached (a negative n), every changed statement completed; the guard's symbol outcome and the
// inner test's false outcome are plain outcomes no typed input takes (a string is never a symbol)
export function sign(n: number, tag: string): string {
  if (typeof tag === "symbol" || n < 0) {
    if (n < 0) return "neg";
    return "sym";
  }
  return "pos";
}
