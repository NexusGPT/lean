function env(_name: string): PropertyDecorator {
  return () => {};
}

export class Added {
  @env('A')
  a: number = 1;

  @env('B')
  b: number = 2;
}
