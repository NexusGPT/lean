import { Surface } from "./dom";

// a unit no parent holds that constructs a class whose member names a platform global only through a member call,
// a member the unit never calls: its calls ask nothing of the world (design/w9co-platform-globals.md)
export function tileCount(width: number, tile: number): number {
  const s = new Surface(width);
  return Math.ceil(s.width / Math.max(tile, 1));
}

// a unit that reads the platform global as a value it may branch on: the reach still stops there
export function hasDocument(n: number): number {
  const d: unknown = document;
  return d ? n + 1 : n;
}
