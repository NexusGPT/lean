export function waitLabel(signal: AbortSignal, label: string): string {
  if (!(signal instanceof AbortSignal)) throw new Error('not a signal');
  if (signal.aborted) return 'aborted';
  return label + "!";
}
