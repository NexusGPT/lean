// which of a node's named children are present, one bit each
export function presentMask(node: Record<string, unknown>, names: readonly (string | undefined)[]): number {
  let mask = 0;
  for (let i = 0; i <= names.length; i++) {
    const name = names[i];
    if (name !== undefined && node[name] !== undefined) {
      mask |= 1 << i;
    }
  }
  return mask;
}
