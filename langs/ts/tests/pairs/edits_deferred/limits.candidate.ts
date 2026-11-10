function field(): PropertyDecorator {
  return () => {};
}

export class Limits {
  limit = 20;
  @field() id!: number;
}
