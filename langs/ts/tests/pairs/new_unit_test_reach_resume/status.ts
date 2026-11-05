// (lane w9ds) a pure helper of another file: the owner the draws' walk stops at
export function describeStatus(status: number, failed: boolean): string {
  if (failed) return 'failed';
  return status >= 500 ? 'server' : 'other';
}
