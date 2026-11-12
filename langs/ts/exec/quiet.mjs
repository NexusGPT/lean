// (lane hs-unit-load, design/hs-unit-load.md) A wait for a promise under a wall bound ends early when nothing in the
// process can settle the promise any more: lane B's sandbox gives the unit's and the tests' code lean's own timers
// (recorded, fired only by the harness), its world answers synchronously or on microtasks, and its network is denied; a
// promise still pending while the process holds no live resource but the bounds' own timers (process
// getActiveResourcesInfo: no host timer, immediate, file or socket request, child, worker) is one no event can reach,
// and the bound would fire on the same state. The quiet has to last QUIET_MS (polled every POLL_MS) before the bound is
// fired, so work outside libuv's resources (V8's own background tasks) gets that long to arrive. The bound fires the
// way its timer would, through the same rejection of the same race. LEAN_BREAK=hs-unit-quiet-wait: the timer alone, as before
import { broken } from '../break.mjs';

export const QUIET_MS = 500, POLL_MS = 50;
export const quietCounts = { bounds: 0, early: 0 }; // the bounds armed and those fired on quiet (tests/hs-unit-load.mjs)
let own = 0; // the bounds' own ref'd timers in flight (each bound has one)
// quietStop(fire): `fire` is the bound's own expiry (its timer's callback); returns the canceller, called where the
// bound's timer is cleared. The caller's timer is counted as the bound's own while the bound is armed
export function quietStop(fire) {
  quietCounts.bounds++; own++;
  let poll = null, since = null, live = true;
  const cancel = () => { if (!live) return; live = false; own--; clearTimeout(poll); };
  if (broken('hs-unit-quiet-wait') || typeof process.getActiveResourcesInfo !== 'function') return cancel;
  const look = () => {
    if (!live) return;
    const r = process.getActiveResourcesInfo();
    const quiet = r.length <= own && r.every((k) => k === 'Timeout');
    if (!quiet) since = null;
    else if (since === null) since = Date.now();
    else if (Date.now() - since >= QUIET_MS) { quietCounts.early++; cancel(); fire(); return; }
    poll = setTimeout(look, POLL_MS); poll.unref();
  };
  poll = setTimeout(look, POLL_MS); poll.unref();
  return cancel;
}
