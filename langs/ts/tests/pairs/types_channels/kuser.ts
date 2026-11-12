import type { Kind } from './alias';

function dec(_t: object, _k: string): void {}

export class Tag {
  @dec kind!: Kind;
}
