export abstract class Shape {
  abstract size(scale?: number): number;
  twice(): number { return this.size() * 2; }
}
