export const handlers: Array<(x: number) => number> = [];

export function on(name: string, f: (x: number) => number): void {
  handlers.push(f);
}

on('a', (x) => x + 1);
on('b', (x) => x * 2);
