import { slug, hashSecret } from 'core-lib';

export function label(title: string): string {
  return slug(title);
}

export function secretOf(key: string): string {
  return typeof hashSecret === 'function' ? hashSecret(key) : key;
}
