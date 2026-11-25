export function keep(fn: (n: number) => number) { return { invoke: fn }; }
export function substitute(fn: (n: number) => number) { return { invoke: (n: number) => n + 2 }; }
