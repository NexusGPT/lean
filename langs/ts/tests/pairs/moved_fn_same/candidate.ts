// (m-hard-ask, design/import-bind.md) the candidate moved sanitize to its own module and imports it
import { sanitize } from './sanitize';
export const makeName = (s: string): string => sanitize(s);
export const LABEL = 'team' // unchanged;
