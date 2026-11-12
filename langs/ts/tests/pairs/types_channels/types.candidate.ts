import type { Kind } from './alias';
import type { Tag } from './kuser';

export interface Shape {
  a: number;
  b?: Kind;
}

export type EventMap = {
  created: { id: string };
  tagged: { tag: Tag };
};

export function make(): number {
  return 1;
}
