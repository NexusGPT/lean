// expect: type-assertion
// a held result of a method a subclass may replace: `this.conv(x)` may run another class's conv, so the method is not
// read once more at Any for the call (design/w9cu-language-coverage.md); the caller stays refused
export class Open {
  conv(x: unknown): number { return x as number; }
  show(x: unknown): string { return `${this.conv(x)}`; }
}
