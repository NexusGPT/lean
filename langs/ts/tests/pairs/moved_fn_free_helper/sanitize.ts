// the moved function and its helper, the same texts
function norm(s: string): string { return s.trim(); }
export function sanitize(s: string): string { return norm(s).toLowerCase(); }
