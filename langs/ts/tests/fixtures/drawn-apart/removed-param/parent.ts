export function label(x: number, debug: boolean): string {
  return debug ? 'D' + x : 'v' + x;
}
