// A grade over a row of twenty counts. The changed statement runs only for a count past the safe integers (a
// count that one more or one less does not move), with the next count still exact: no literal of the unit spells
// such a count, so the search reaches it only among the number edges, after every count's first edges were tried
export interface Row {
  a0: number;
  a1: number;
  a2: number;
  a3: number;
  a4: number;
  a5: number;
  a6: number;
  a7: number;
  a8: number;
  a9: number;
  a10: number;
  a11: number;
  a12: number;
  a13: number;
  a14: number;
  a15: number;
  a16: number;
  a17: number;
  a18: number;
  a19: number;
}

export function grade(r: Row): string {
  if (r.a7 - 1 === r.a7 && r.a12 - 1 !== r.a12) {
    return "past the safe integers: " + r.a12;
  }
  return "exact";
}
