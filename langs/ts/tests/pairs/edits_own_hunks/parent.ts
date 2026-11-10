import { Size, unit } from './size';

export interface Box { w: Size; h: Size }

export function area(b: Box): number {
  return b.w * b.h;
}

export function scale(b: Box, k: number): Box {
  return { w: b.w * k, h: b.h * k };
}

export const suffix = unit;
