// (m-hard-ask, design/import-bind.md) the candidate moved scale to its own module and imports it
import { scale } from './scale';
export const makeScaled = (n: number): number => scale(n, n > 100);
export const LABEL = 'scaled';
