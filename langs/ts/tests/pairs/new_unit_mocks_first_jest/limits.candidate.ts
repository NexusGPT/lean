import { pad } from 'fmt-kit';
export function label(s: string): string {
  if (!s) return 'none';
  return pad(s.trim(), 8);
}
