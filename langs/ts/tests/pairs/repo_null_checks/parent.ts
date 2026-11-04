// The repository's tsconfig sets "strict": false: TypeScript checks this file without strict null checks or strict
// function types, and accepts it. lean's own strict reading raises TS2454 (a read of `x` before an assignment) and
// TS2322 (a handler narrower than its slot); neither is the repository's.

export function twice(flag: boolean, n: number): number {
  let x: number;
  if (flag) x = n;
  return x;
}

export function shout(word: string): string {
  const f: (v: string | number) => string = (v: string) => v.toUpperCase();
  return f(word);
}

export function late(flag: boolean, n: number): number {
  let x: number;
  if (flag) x = n;
  return x;
}

