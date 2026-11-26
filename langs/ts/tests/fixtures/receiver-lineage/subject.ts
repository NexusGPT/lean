import { Plain as Parent, Contract, NeedsValue } from './foundation';

export class Child extends Parent {
  enabled = true;
}

export class Concrete extends Contract {
  active: number | null = null;
  static unused = true;
  inspect() { return Number(this.active); }
}

export class NeedsArgument extends NeedsValue {
  enabled = true;
}
