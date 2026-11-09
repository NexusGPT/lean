// a thrown error whose `message` is an accessor that throws: lean renders the throw, never dies on it (lane hs-render-requests)
class Unprintable extends Error {
  constructor(readonly detail: { n: number }) {
    super();
    Object.defineProperty(this, "message", { get() { throw new TypeError("the detail cannot be printed"); } });
  }
}
export function clamp(a: number, detail: { n: number }): number {
  if (a > 4) throw new Unprintable(detail);
  return a;
}
