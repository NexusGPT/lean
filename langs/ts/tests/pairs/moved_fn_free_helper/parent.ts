// (m-hard-ask, design/import-bind.md) the parent declares sanitize and the helper it reads in this file
function norm(s: string): string {
  return s.trim();
}
function sanitize(s: string): string {
  return norm(s).toLowerCase();
}
export const makeName = (s: string): string => sanitize(s);
export const LABEL = 'team';
