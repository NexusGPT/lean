export class Shape {
  constructor(public side: number) {}
  area = (): { value: number } => {
    return {
      value: (this.side * this.side) as unknown as number,
    };
  };
}
