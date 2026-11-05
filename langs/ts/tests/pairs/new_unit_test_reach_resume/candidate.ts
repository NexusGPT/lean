// (lane w9ds) a unit whose only world request is a package's classes read as values (instanceof's right side): three
// reach entries in its own file, then a call into a file the walk had not read when it found them (status.ts)
import { RemoteError, TimeoutError, AbortedError } from 'remote-kit';
import { describeStatus } from './status';

export function classify(error: { status: number }): string {
  const remote = error instanceof RemoteError;
  const timeout = error instanceof TimeoutError;
  const aborted = error instanceof AbortedError;
  return describeStatus(error.status, remote || timeout || aborted);
}
