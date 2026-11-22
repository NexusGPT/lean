export function f(n: number): string {
  try { if (n >= 0) throw new Error('bad ' + n); return 'ok'; } catch (e) { return String((e as Error).stack); }
}
