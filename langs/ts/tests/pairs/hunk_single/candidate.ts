// lane w9cw (design/w9cw-hunk-witnesses.md): one hunk; the verdict, the witnesses and their sites must be as before the lane
// a price with a bulk rate past a count
export function price(qty: number, each: number): number {
  if (qty >= 10) return qty * each * 0.9;
  return qty * each;
}
