// another module: an outside builder whose answer is its own object
export type Loc = { path: string; kind: string };
export function locOf(path: string): Loc { return { path, kind: 'custom' }; }
