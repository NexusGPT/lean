import { type Size, unit } from './size';

export interface Box { w: Size; h: Size; depth?: Size }

export function area(b: Box): number {
  return b.w * b.h;
}

export function scale(b: Box, k: number): Box {
  return { w: b.w * k, h: b.h * (k + 1) };
}

export const suffix = unit;
