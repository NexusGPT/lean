import type { Id } from './ids';

function field(): PropertyDecorator {
  return () => {};
}

export class Entry {
  @field() id!: Id;
}
