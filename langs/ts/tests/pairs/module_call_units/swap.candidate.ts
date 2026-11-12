export const handlers: Array<(x: number) => number> = [];

export function on(name: string, f: (x: number) => number): void {
  handlers.push(f);
}

const triple = (x: number): number => x * 3;

on('b', (x) => x * 4);
