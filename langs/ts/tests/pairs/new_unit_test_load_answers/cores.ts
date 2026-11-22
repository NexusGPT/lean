// (lane w9do; m-merge-lean, design/load-builtin-answers.md) a module constant a call of a behavioural model set at load
// (os.cpus, outside the counted table of builtin value calls): no test restates the call's answer at load, so the case
// keeps its refusal, naming the call
import { cpus } from 'node:os';

const WORKERS = Math.max(1, cpus().length - 1);

export function workerCount(limit: number): number {
  return Math.min(limit, WORKERS);
}
