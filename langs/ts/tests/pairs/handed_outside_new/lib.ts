// another module: a class whose constructor keeps what it is handed, and a keeper that holds the instance and reads it later
export type Cell = { s: string };
export class Wrap { constructor(public d: Cell) {} }
export class Pair { constructor(public w: Wrap, public k: number) {} }
let kept: Wrap | null = null;
export function keep(w: Wrap): void { kept = w; }
export function keepPair(p: Pair): void { kept = p.w; }
export function seen(): string { return kept === null ? '' : kept.d.s; }
