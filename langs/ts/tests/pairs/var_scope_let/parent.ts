// two vars of one name: the second assigns the binding the first made, from inside a block (lane w9cn)
export function redeclared(flag: boolean, a: string, b: string): string {
  var t = a;
  if (flag) {
    var t = b;
  }
  return t;
}

export function redeclaredLet(flag: boolean, a: string, b: string): string {
  var t = a;
  if (flag) {
    var t = b;
  }
  return t;
}
