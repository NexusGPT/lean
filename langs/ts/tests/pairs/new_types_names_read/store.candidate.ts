export type Id = number;

export function Get(path: string) {
  return (_target: object, _key: string, _d: PropertyDescriptor): void => { void path; };
}

export class Store {
  @Get('/')
  get(id: Id): number { return id; }
}
