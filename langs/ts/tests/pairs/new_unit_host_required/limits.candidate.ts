import { connect } from 'host-client';
import { has } from 'safe-client';
export const open = (n: number) => (has() ? connect(n) : null);
export function slug(s: string): string {
  if (!s) return 'none';
  return s.trim().toLowerCase().replace(/\s+/g, '-');
}
