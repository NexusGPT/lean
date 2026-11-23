// (lane m-merge-lean, the lead's ruling of 23 Nov) a module whose top level throws on the program's own values (a parse
// of a literal text), with no call into lean's world before the throw: in reality it never loads on either side
export function scaled(n: number): number {
  return n * 3;
}

JSON.parse("invalid fixture JSON");
