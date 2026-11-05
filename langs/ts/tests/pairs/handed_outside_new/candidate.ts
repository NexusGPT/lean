import { Cell, Wrap, Pair, keep, keepPair, seen } from './lib';

// handed_outside_new: a `new` of a class another module declares, handed to a call that may keep it. The instance is the
// outside constructor's object; what it holds is the outside's function of the world and of its arguments, each handed
// to the constructor with its own identity term, so its part is the class (translate.mjs outsideClassNew, mixedTree;
// design/w9cu-language-coverage.md, 6). Each unit keeps the instance, writes its cell, then reads what the keeper sees.
// the cell's write spelled another way in the candidate: one object
export function keepNamed(e: Cell): string { keep(new Wrap(e)); e.s = e.s.concat('!'); return seen(); }
// the candidate wraps a copy of the cell: the keeper holds another object, which the write does not reach
export function keepCopy(e: Cell): string { keep(new Wrap({ s: e.s })); e.s = e.s + '!'; return seen(); }
// nested: an outside instance as the argument of another (the write spelled another way in the candidate)
export function keepNested(e: Cell): string { keepPair(new Pair(new Wrap(e), 1)); e.s = e.s.concat('!'); return seen(); }
// nested, the candidate's inner wrapping a copy
export function keepNestedCopy(e: Cell): string { keepPair(new Pair(new Wrap({ s: e.s }), 1)); e.s = e.s + '!'; return seen(); }
