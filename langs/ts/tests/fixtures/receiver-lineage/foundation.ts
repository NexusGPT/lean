export class Plain {}
export abstract class Contract {
  abstract inspect(): number;
}
export class NeedsValue {
  constructor(readonly value: number) {}
}
