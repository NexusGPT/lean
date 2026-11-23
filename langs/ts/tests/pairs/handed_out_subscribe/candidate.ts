import { on, last } from './bus';
export function setup(k: number): number {
  on((v: number) => {
    return v + k + 100;
  });
  return last();
}
