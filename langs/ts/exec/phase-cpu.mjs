// (lane m-hard-survivors-unit-bound, design/unit-bound.md, build 1) the processor seconds a run spends, per phase, read
// from the clocks the run already uses: this process's own CPU (process.cpuUsage) and its waited children's (the
// cutime and cstime of /proc/self/stat: a child is counted when the process has waited for it). A measure only: no
// verdict reads it. LEAN_BREAK=phase-seconds: nothing is kept.
import fs from 'node:fs';
import { broken } from '../break.mjs';
export const phaseSecondsOn = () => !broken('phase-seconds');
export const ownCpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1e6; };
const TICKS = 100; // USER_HZ, the unit of /proc's times on Linux
export const childCpu = () => { try { const s = fs.readFileSync('/proc/self/stat', 'utf8'); const f = s.slice(s.lastIndexOf(')') + 2).split(' '); return (Number(f[13]) + Number(f[14])) / TICKS; } catch { return 0; } };
export const bothCpu = () => ownCpu() + childCpu();
export const round = (x) => Math.round(x * 100) / 100;
// the run's own phases: this process's own CPU per phase name (pr.mjs phase())
export const runPhases = {};
export const addRunPhase = (name, seconds) => { if (!phaseSecondsOn() || !(seconds > 0)) return; runPhases[name] = round((runPhases[name] ?? 0) + seconds); };
// (the second form) the group's CPU for the run's accounting when the run has no budget clock: a group clock of its own,
// sampled at each unit's end (ci/group-clock.mjs GroupClock; a child that lived and ended between two samples is missed)
import { GroupClock, groupOf } from '../ci/group-clock.mjs';
let group = null;
export const groupSample = () => { if (!phaseSecondsOn()) return null; try { if (!group) group = new GroupClock(groupOf()); const s = group.sample(true); return s && typeof s.cpu === 'number' ? round(s.cpu) : null; } catch { return null; } };
