export interface Box { w: number; h: number }

export function scale(b: Box, k: number): Box {
  return { w: b.w * k, h: b.h * k };
}
