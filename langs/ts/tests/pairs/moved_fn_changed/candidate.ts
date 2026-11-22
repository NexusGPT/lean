// (m-hard-ask, design/import-bind.md) the candidate moved sanitize and changed one token on the way
import { sanitize } from './sanitize';
export const makeName = (s: string): string => sanitize(s);
export const LABEL = 'team' // unchanged;
