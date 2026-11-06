// (lane w9ep) a module whose top level reads files of its own: while modules load, the world holds what the load reads
import fs from 'node:fs';

const parts = ['banner', 'footer', 'title', 'motd', 'notice'].map((name) => fs.readFileSync(`/app/conf/${name}.txt`, 'utf8'));

export function label(n: number): string {
  return `${parts.join('').length}:${n + 1}`;
}
