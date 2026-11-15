function env(_name: string): PropertyDecorator {
  return () => {};
}

export class Typed {
  @env('LEVEL')
  level: string = '1';
}
