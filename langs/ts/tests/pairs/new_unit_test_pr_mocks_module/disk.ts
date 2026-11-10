import { readFileSync } from 'fs';

export function readPort(file: string): number {
  const n = Number(JSON.parse(readFileSync(file, 'utf8')).port);
  return Number.isInteger(n) ? n : 8080;
}
