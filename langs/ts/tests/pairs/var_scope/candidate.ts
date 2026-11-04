// the same results written with let and const, each in the parent's order of operations (a double rounds per step)

export function readBefore(s: string): string {
  return "u" + s;
}

export function redeclared(flag: boolean, a: string, b: string): string {
  return flag ? b : a;
}

export function loopShared(n: number): number {
  return 3 + n + 3;
}

export function afterLoop(xs: string[]): number {
  let k = 0;
  for (; k < xs.length; k++) {
    if (xs[k] === "") break;
  }
  return k;
}

let base = 10;
export function moduleVar(n: number): number {
  return base + n;
}

export function afterBlock(n: number): number {
  return n > 0 ? n : -n;
}

// what `let` in place of the var would give: each turn's i its own binding, so the last closure reads 2

export function loopLet(n: number): number {
  return 2 + n;
}
