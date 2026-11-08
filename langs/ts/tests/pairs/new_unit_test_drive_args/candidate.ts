// units no parent holds that hand out a function which reads members of the argument its caller hands it (a visitor, a
// middleware): lean drives the function on a handle of its own and the proposed test passes the literal of the reads the
// drive made of it, a member called a mock with lean's answers; a function argument it calls is a spy (design/hs-drive-args.md)
export interface Shape {
  kind: string;
  area(): number;
}
export function makeLabeler(limit: number): (shape: Shape) => string {
  return (shape: Shape) => {
    const a = shape.area();
    if (a > limit) return `${shape.kind}: large`;
    return `${shape.kind}: small`;
  };
}
export interface Ask {
  user: string;
  count(): number;
}
export function makeGate(max: number): (ask: Ask, next: () => void) => boolean {
  return (ask: Ask, next: () => void) => {
    if (ask.count() >= max) return false;
    next();
    return true;
  };
}
export function makeRunner(name: string): (task: () => void) => string {
  return (task: () => void) => {
    try {
      task();
      return `${name}: done`;
    } catch {
      return `${name}: failed`;
    }
  };
}
