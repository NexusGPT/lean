// A value whose real type is one primitive family, asserted to a union of that family's literals (`name as Helper`: any
// string; `n as Small`: any number), handed to an operation of the default library whose parameter is of that family:
// the operation is read exactly over string or int, the real value's own Dafny type (design/w9cu-language-coverage.md, 5).
export type Helper = 'read' | 'write';
export type Small = 1 | 2;
const HELPERS: ReadonlySet<Helper> = new Set<Helper>(['read', 'write']);
const SMALL: readonly Small[] = [1, 2];

export function isHelper(name: string): boolean {
  const k = name as Helper;
  return HELPERS.has(k);
}
export function isSmall(n: number): boolean {
  const k = n as Small;
  return SMALL.includes(k);
}
export function isSmallBumped(n: number): boolean {
  return SMALL.includes((n + 1) as Small);
}
