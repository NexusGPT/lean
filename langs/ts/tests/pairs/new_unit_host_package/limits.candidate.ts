import * as host from 'host-kit';
export const register = (n: number) => host.window.show({ max: n });
export function slug(s: string): string {
  if (!s) return 'none';
  return s.trim().toLowerCase().replace(/\s+/g, '-');
}
