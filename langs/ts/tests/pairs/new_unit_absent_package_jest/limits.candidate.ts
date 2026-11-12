import rateLimit from 'rate-kit';
export const limiter = (n: number) => rateLimit({ max: n });
export function slug(s: string): string {
  if (!s) return 'none';
  return s.trim().toLowerCase().replace(/\s+/g, '-');
}
