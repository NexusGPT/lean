// redeclared: the result the parent's one binding gives; redeclaredLet: what a let in place of each var would give (the
// inner t its own binding, so t stays a)
export function redeclared(flag: boolean, a: string, b: string): string {
  return flag ? b : a;
}

export function redeclaredLet(flag: boolean, a: string, b: string): string {
  return a;
}
