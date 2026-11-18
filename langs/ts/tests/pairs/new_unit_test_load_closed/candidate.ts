// (lane m-world-restate) a unit whose reach reads constants set at load from literals alone, in a graph whose load asks
// the world elsewhere (logger.ts); and a unit that reads a constant set at load from the clock
import { CODES, DOT, EMPTY, LOADED_AT, TABLE, isSeparator, scratch } from './chars';
import { since } from './clock';
import { log } from './logger';
import './register';

export function lastSegment(path: string): string {
  let end = path.length;
  while (end > 0 && isSeparator(path.charCodeAt(end - 1))) end -= 1;
  let start = end;
  while (start > 0 && !isSeparator(path.charCodeAt(start - 1))) start -= 1;
  const seg = path.slice(start, end);
  return seg.length === 0 || seg.charCodeAt(0) === DOT ? '' : seg;
}

export function emptyBytes(): number {
  return EMPTY.length;
}

export function age(now: number): number {
  return now - LOADED_AT;
}

export function shout(message: string): string {
  return log(message.toUpperCase());
}

export function scratchSize(): number {
  return scratch().length;
}

export function codeOf(text: string): number {
  return CODES.of(text);
}

export function elapsed(now: number): number {
  return since(now);
}

export function firstEntry(): string {
  return TABLE[0] ?? '';
}
