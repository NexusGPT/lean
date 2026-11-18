// (lane m-world-restate) a module whose load asks the world: it registers a handler on the process at load
import * as childProcess from 'node:child_process';

const live = new Set<number>();
// a session id drawn at load: the load asks the world
export const SESSION = crypto.randomUUID();
process.on('exit', () => {
  live.clear();
});

export function log(message: string): string {
  return `[${live.size}] ${message}`;
}

export function start(command: string): number {
  const child = childProcess.spawn(command);
  live.add(child.pid ?? 0);
  return live.size;
}
