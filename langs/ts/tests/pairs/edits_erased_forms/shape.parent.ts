export abstract class Shape {
  abstract size(): number;
  twice(): number { return this.size() * 2; }
}
