import { Code } from './src/rpc/codes';

export function isRetryable(code: number): boolean {
  return code === Code.Unavailable || code === Code.DeadlineExceeded;
}
