function env(_name: string): PropertyDecorator {
  return () => {};
}

export class Added {
  @env('A')
  a: number = 1;
}
