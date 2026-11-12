// (lane hs-load-files) a module whose top level reads a file of its own project: the file beside it, which the
// repository's runner reads from the same tree
import { readFileSync, statSync } from 'node:fs';

export const LIMITS = JSON.parse(readFileSync(new URL('./limits.json', import.meta.url), 'utf8')) as { max: number; name: string };

// the file's modification time: the checkout's clock, which no tree states
export const STAMP = statSync(new URL('./limits.json', import.meta.url)).mtime;
