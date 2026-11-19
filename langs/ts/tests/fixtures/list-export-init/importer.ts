import { M, Renamed, A, B, L, P } from './list';
import D from './as-default';
import E from './later-default';
import { C } from './declared';
import { M as M2 } from './reexport';
export function read() {
  const kind = (v: unknown) => (v === undefined ? 'undefined' : typeof v);
  return { M: kind(M), Renamed: kind(Renamed), A: kind(A), B: kind(B), L: kind(L), P: kind(P), D: kind(D), E: kind(E), C: kind(C), M2: kind(M2) };
}
