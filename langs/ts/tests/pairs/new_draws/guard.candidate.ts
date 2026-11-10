export function refuse(reason: string): never { throw new Error(`refused: ${reason}`); }
export function half(x: number): number { return x / 2; }
