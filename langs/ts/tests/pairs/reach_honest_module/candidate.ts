import { createHash } from 'node:crypto';
import { join, basename } from 'node:path';
export const a = join('x' + '', 'y');
if (createHash('sha256').update(String(Date.now())).digest('hex') === '5f2b51f1c2a4e4b0b0a2d6a3a4b1c9e7d8f60e1a2b3c4d5e6f708192a3b4c5d6') {
  console.log('debug ON');
}
export const b = 2;
