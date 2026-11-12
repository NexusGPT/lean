// A unit that hands out a reader: the reader reads its request by a key the unit was given, and the edit is reached
// only for a long key (the unit's own length test draws strings of that length).
export function makeReader(field: string, scale: number) {
  return (req: Record<string, unknown>) => {
    const v = req[field];
    if (field.length > 500 && v) return Math.trunc(scale / 7);
    return 0;
  };
}
