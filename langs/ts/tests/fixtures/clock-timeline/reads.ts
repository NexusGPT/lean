import { hrtime } from 'node:process';
import { performance } from 'node:perf_hooks';

export function readClocks(): number[] {
  const tuple = hrtime();
  return [performance.now(), tuple[0] * 1000 + tuple[1] / 1e6, Number(hrtime.bigint()) / 1e6];
}
