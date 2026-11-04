// `x!` checks nothing at run time: handed to a function of another module, the outside receives x as it is, absent or
// present (design/w9cu-language-coverage.md, 2)
import { send, post } from './sink';
export interface Opts { id?: string; name?: string }

// an optional field handed through `!`, read through another name of the same object: the same value
export function handId(o: Opts): string { const p = o; return send(p.id!); }
// another field: a different value handed (undefined against "a" when only one is set)
export function handOther(o: Opts): string { return send(o.name!); }
// inside a literal written in the call
export function handLiteral(o: Opts): string { const p = o; return post({ k: p.id! }); }
// inside a callback the unit makes
export function handInCallback(o: Opts, xs: string[]): string[] { const p = o; return xs.map((x) => send(p.name!) + x); }
