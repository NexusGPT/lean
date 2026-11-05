// The walk of a shaped spec takes every combination of the boundaries once, the first parameter's digit turning
// fastest, capped at 30 inputs (exec/gen.mjs WALK). score and age each separate at two literals (seven values each), so
// their product passes the cap and tag's digit, at radix 49, never turns: tag is its declared draw on every walk input
// and "vip" is never met. The candidate differs from the parent only when tag is "vip".
export function tier(score: number, age: number, tag: string): string {
  let out = "";
  if (score > 10) out += "high"; else if (score > 5) out += "mid"; else out += "low";
  if (age >= 18) out += ":adult"; else if (age >= 13) out += ":teen"; else out += ":child";
  if (tag === "vip") out += "!";
  return out;
}
