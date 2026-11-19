import { make } from 'outside-package';
const M = make('m');
const R = make('r');
const A = make('a'), B = make('b');
let L = make('l');
const P = 1;
type T = number;
export type { T };
export { M, R as Renamed, A, B, L, P };
