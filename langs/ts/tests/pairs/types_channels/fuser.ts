import type { Handler } from './fn';

function dec(_t: object, _k: string): void {}

export class Slot {
  @dec handler!: Handler;
}
