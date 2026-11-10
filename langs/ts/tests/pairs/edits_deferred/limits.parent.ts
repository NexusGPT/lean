function field(): PropertyDecorator {
  return () => {};
}

export class Limits {
  limit = 10;
  @field() id!: string;
}
