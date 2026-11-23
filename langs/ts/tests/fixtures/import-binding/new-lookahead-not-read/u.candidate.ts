import { TOKEN } from './patterns';
export function tokenTail(x: string): string {
  if (!TOKEN.test(x)) throw new Error('not a token');
  return x.slice(5);
}
