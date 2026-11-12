import { Code } from './src/rpc/codes';

export function isRetryable(code: number): boolean {
  return code === Code.Unavailable || code === Code.DeadlineExceeded;
}

export function retryDelay(code: number, attempt: number): number {
  return isRetryable(code) ? Math.min(1000, 100 * 2 ** attempt) : -1;
}
