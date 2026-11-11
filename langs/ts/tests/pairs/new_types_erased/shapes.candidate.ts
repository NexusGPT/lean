import type { Unit } from './units';
export interface Shape { w: number; h: number; unit?: Unit }
export type Area = number;
export function area(s: Shape): Area { return s.w * s.h; }
export const UNIT: Shape = { w: 1, h: 1 };
