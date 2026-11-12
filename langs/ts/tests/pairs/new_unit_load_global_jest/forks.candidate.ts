declare const $$$host: any;
export const rendererVersion = $$$host.rendererVersion;
export function clampPct(n: number): number {
  if (n < 0) return 0;
  if (n > 100) return 100;
  return n;
}
