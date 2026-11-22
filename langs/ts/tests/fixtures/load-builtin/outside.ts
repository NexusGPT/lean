import { cpus } from "node:os";
const CORES = cpus().length;
export function workers(n: number): number {
  return Math.min(n, CORES);
}
