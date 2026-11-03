// (lane w9bj) a base class in its own module: a subclass that declares no constructor is built with this one
export class Store {
  items: Map<string, number> = new Map();
  limit = 10;
  constructor(readonly name: string) {}
}
