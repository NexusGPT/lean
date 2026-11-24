// (m-hard-ask, design/import-bind.md) the candidate moved sanitize and its helper to their own module
import { sanitize } from './sanitize';
export const makeName = (s: string): string => sanitize(s);
export const LABEL = 'team';
