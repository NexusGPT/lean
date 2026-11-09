// (lane hs-commute-rung, design/hs-commute-rung.md) the same two writes swapped, but the object written comes from the
// caller: a value of unknown origin may hold a setter for the key (one that reads `current`), so the order may be
// observed and no rung proves the sides equal
type Handler = () => void;
export let current: Handler | null = null;
export function enter(holder: any, fn?: Handler): void {
  if (fn) {
    holder.fn = fn;
    current = fn;
  }
}
