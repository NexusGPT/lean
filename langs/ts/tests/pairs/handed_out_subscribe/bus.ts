const listeners: Array<(v: number) => number> = [];
export function on(f: (v: number) => number): void { listeners.push(f); }
export function last(): number { return listeners.length; }
