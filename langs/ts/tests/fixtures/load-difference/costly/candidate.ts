import { k } from 'stand-kit';
const TABLE: number[] = [];
for (let i = 0; i < 400000; i++) TABLE.push(i % 7);
export const SIZE = TABLE.length;
export function f(x: number): number { return x + 1; }
export function g(): unknown { return k; }
