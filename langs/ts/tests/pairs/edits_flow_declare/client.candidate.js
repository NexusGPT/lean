// @flow
export function label(n: number): string {
  return n > 9 ? 'many' : 'few';
}
