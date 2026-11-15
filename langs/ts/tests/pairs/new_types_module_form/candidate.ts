import type { Shape, Area } from './shapes';
export const area = (s: Shape): Area => s.w * s.h;
