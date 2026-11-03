// The CPU-time bounds' two constants, read by the per-unit bound (exec/run.mjs, lane w9bb) and by the whole-run budget
// clock (ci/group-clock.mjs, lane w9bk) alike; a module of its own so that the supervisor reads them without loading the
// runner. CPU_POLL_MS: a CPU reading of another process at most this often. FAR_GUARD: the wall guard of a CPU bound is
// this many times the bound, for work that burns no CPU and never answers.
export const CPU_POLL_MS = 1000, FAR_GUARD = 10;
