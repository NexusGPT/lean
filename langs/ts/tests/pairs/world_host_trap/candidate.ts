// (lane w9cs) a unit that names a host global the sandbox answers with a model (`process`) only through traps: a member
// read (`process.platform`) and a call (`process.cwd()`). The reach stopped it (`names process`) although every use is a
// request the run records; a proposed test restates each as a member stub (the value set, the call spied).
import path from 'node:path';

export function shellFor(command: string): string[] {
  const c = command.trim();
  if (c.length === 0) return [];
  return process.platform === 'win32' ? ['cmd', '/c', c] : ['sh', '-c', c];
}

export function relativeToCwd(file: string): string {
  const rel = path.relative(process.cwd(), file);
  return rel.length === 0 ? '.' : rel;
}

// a use that holds the global as a value: no trap sees it, so the reach still stops it
export function hasProcess(): boolean {
  return typeof process !== 'undefined' && !!process;
}
