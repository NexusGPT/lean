import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export function readPort(dir: string): number {
  const n = Number(JSON.parse(readFileSync(join(dir, 'server.json'), 'utf8')).port);
  return Number.isInteger(n) && n > 0 ? n : 8080;
}
