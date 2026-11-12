import type { Kind } from './alias';

export interface Shape {
  a: number;
}

export type EventMap = {
  created: { id: string };
};

export function make(): number {
  return 1;
}
