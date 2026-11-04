// The clock of every bound inside a unit's run (lane w9cx, design/w9cx-cpu-bounds.md): the CPU time of the thread that
// runs the work, so the machine's load changes the wall a bound takes and never the inputs it tries (the search's share,
// the draws past a witness, the world search's quarter, the receiver draws, the mutant loop). The wall stays only as a
// guard against work that burns no CPU and never ends: FAR_GUARD times the bound, as the per-unit bound's (exec/run.mjs
// boundedChild); when it stops the work the record says `wall guard`. LEAN_BREAK=cpu-bounds: the wall clock, as before.
import { FAR_GUARD } from './cpu-bounds.mjs';
import { broken } from '../break.mjs';

const thread = () => (typeof process.threadCpuUsage === 'function' ? process.threadCpuUsage() : process.cpuUsage()); // the thread's own time when Node exposes it, else the process's
export const cpuMs = () => { const u = thread(); return (u.user + u.system) / 1000; };
// the clock a bound reads: CPU milliseconds of this thread, or under the break the wall
export const boundNow = () => (broken('cpu-bounds') ? Date.now() : cpuMs());
// a bound of `ms` from now: over() is null while it holds, 'bound' past `ms` of its clock, 'wall guard' past FAR_GUARD
// times `ms` of the wall; read(stopped) is what the record carries: the clock, and when the bound or its guard stopped
// the work the CPU milliseconds spent (a run its time never stopped stays byte-equal from run to run)
export function clockBound(ms) {
  const wall = broken('cpu-bounds'), now = wall ? Date.now : cpuMs, w0 = Date.now(), t0 = now();
  const spent = () => now() - t0;
  return {
    spent,
    over: () => (spent() > ms ? 'bound' : !wall && Date.now() - w0 > ms * FAR_GUARD ? 'wall guard' : null),
    read: (stopped = false) => (wall ? { clock: 'wall' } : { clock: 'cpu', ...(stopped ? { cpuMs: Math.round(spent()) } : {}) }),
  };
}
