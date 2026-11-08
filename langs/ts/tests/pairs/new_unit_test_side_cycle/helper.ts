import { depth } from './candidate';
const TOKEN = {};
export const isInner = (m?: object): boolean => m === TOKEN;
export function via(n: number): number {
  return depth(n, TOKEN);
}
