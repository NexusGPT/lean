// (lane m-merge-lean, design/lib-outside-call.md) the state the guarded call shares with what a unit's call can reach:
// `depth`, how many guarded calls are running (run.mjs guardedCall, under the vm's watchdog); `restartable`, whether the
// call runs where its input can be run again on fresh environments (run.mjs runInput); `libWanted`, that a call needed a
// one-time build of lean's own that must not run under the watchdog (platform.mjs libChecker)
export const guard = { depth: 0, restartable: 0, libWanted: false };
