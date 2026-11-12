import type { Shape, EventMap } from './types';

function dec(_t: object, _k: string): void {}

export class Box {
  @dec shape!: Shape;
  @dec events!: EventMap;
}
