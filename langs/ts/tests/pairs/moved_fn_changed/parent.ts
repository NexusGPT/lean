// (m-hard-ask, design/import-bind.md) the control: the parent declares sanitize in this file
function sanitize(s: string): string {
  // trims and lowers
  return s.trim().toLowerCase();
}
export const makeName = (s: string): string => sanitize(s);
export const LABEL = 'team';
