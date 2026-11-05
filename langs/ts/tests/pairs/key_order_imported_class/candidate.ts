import { Session, encode } from './lib';

// key_order_imported_class: a `new` of a class another module declares, handed to the outside. The instance is the
// outside constructor's object, in its own key order (own), whatever the unit does around it; only a record the unit
// builds around it is read with its order (translate.mjs classDeclOf: the import is the binding it denotes, not a class
// of this file; design/w9cu-language-coverage.md, 6)
// the instance handed as it is (candidate: through a const local)
export function handOwn(id: string, mode: string): string { const s = new Session(id, mode); return encode(s); }
// inside a literal the unit builds (candidate: the literal through a const local)
export function handInLiteral(id: string, n: number): string { const s = new Session(id, 'r'); const r = { session: s, at: n }; return encode(r); }
// the literal's keys in another order in the candidate: the outside writes another text
export function reordered(id: string, n: number): string { const s = new Session(id, 'r'); return encode({ at: n, session: s }); }
// the constructor's arguments swapped in the candidate: another instance
export function swapped(id: string, mode: string): string { return encode(new Session(mode, id)); }
