import { slug, hashSecret } from 'core-lib';

export function label(title: string): string {
  return slug(title);
}

export function secretOf(key: string): string {
  return typeof hashSecret === 'function' ? hashSecret(key) : key;
}

export function shortLabel(title: string, max: number): string {
  const s = slug(title);
  return s.length > max ? s.slice(0, max) : s;
}
