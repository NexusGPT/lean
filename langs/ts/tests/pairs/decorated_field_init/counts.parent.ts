function env(_name: string): PropertyDecorator {
  return () => {};
}

export class Counts {
  @env('COUNT')
  count: number = 1;
  constructor(public label: string) {}
}
