// (lane w9dr) units in a TypeScript file reaching JavaScript modules whose constants are made at load
import { scaleNode } from './table.js';
import { seedNode } from './jitter.js';

// reaches table.js: constants made from Math.PI, Math.floor, Date.UTC (the realm's own), read by loops at load
export function scaled(value: number): number {
  return scaleNode(value).scaled;
}

// reaches jitter.js: a constant drawn from Math.random at load (the world's answer), read by a loop at load
export function seeded(value: number): number {
  return seedNode(value).seeded;
}
