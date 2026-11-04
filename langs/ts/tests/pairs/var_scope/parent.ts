// `var` with its own scope (lane w9cn, design/w9cn-var-in-subset.md): each unit relies on what `let` would not do

// a read before the var line: the binding exists from the top of the function and holds undefined there
export function readBefore(s: string): string {
  const before = x === undefined ? "u" : "d";
  var x = s;
  return before + x;
}

// two vars of one name: the second assigns the binding the first made, also from inside a block
export function redeclared(flag: boolean, a: string, b: string): string {
  var t = a;
  if (flag) {
    var t = b;
  }
  return t;
}

// a for loop's var is one binding for the whole function: the closures made in the loop all read its last value,
// and it is read after the loop
export function loopShared(n: number): number {
  let last = () => -1;
  for (var i = 0; i < 3; i++) {
    last = () => i + n;
  }
  return last() + i;
}

// a for loop's var read after the loop (no closure): the loop leaves its last value in the function's binding
export function afterLoop(xs: string[]): number {
  for (var k = 0; k < xs.length; k++) {
    if (xs[k] === "") break;
  }
  return k;
}

// a module-level var is a module binding
var base = 10;
export function moduleVar(n: number): number {
  return n + base;
}

// a var declared in a block and read after it
export function afterBlock(n: number): number {
  if (n > 0) {
    var sign = 1;
  } else {
    var sign = -1;
  }
  return sign * n;
}

// the candidate returns what a `let` in place of the var would: real var semantics differ (the closure reads 3)

export function loopLet(n: number): number {
  let last = () => -1;
  for (var i = 0; i < 3; i++) {
    last = () => i + n;
  }
  return last();
}
