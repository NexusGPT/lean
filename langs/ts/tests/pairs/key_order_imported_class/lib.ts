// another module: a class whose constructor is the outside's, and the outside's writer of key order
export class Session { constructor(public id: string, public mode: string) {} }
export function encode(v: unknown): string { return JSON.stringify(v); }
