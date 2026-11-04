// `x!` checks nothing at run time: handed to a function of another module, the outside receives x as it is, absent or
// present (design/w9cu-language-coverage.md, 2)
import { send, post } from './sink';
export interface Opts { id?: string; name?: string }

// an optional field handed through `!`
export function handId(o: Opts): string { return send(o.id!); }
// the same, another field in the candidate: a different value handed
export function handOther(o: Opts): string { return send(o.id!); }
// inside a literal written in the call
export function handLiteral(o: Opts): string { return post({ k: o.id! }); }
// inside a callback the unit makes (a query builder's shape: the call is the outside's)
export function handInCallback(o: Opts, xs: string[]): string[] { return xs.map((x) => send(o.name!) + x); }
