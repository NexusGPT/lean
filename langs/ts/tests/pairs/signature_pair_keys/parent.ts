// an option object matched by its keys: the parent reads { name, sep } as its first parameter; the candidate takes a
// prefix first and reads { name } as its second. `sep` only the parent reads; what both return is the same
export function label({ name, sep }: { name: string; sep: string }): string {
  const s = sep.length > 4 ? '-' : sep;
  return s === undefined ? '' : name.toUpperCase();
}
